import type {
  GetBackOfficeReturnsParams,
  GetBackOfficeSalesParams,
  GetBackOfficeStockParams,
  GetBackOfficeSupportTicketsParams,
} from "@/lib/api";
import type { Return, StockEntry, SupportTicket } from "@/lib/types";

import { tool } from "ai";
import { FatalError } from "workflow";
import { z } from "zod";

import {
  appendWorkspaceMemory,
  runWorkspaceCommand,
  writeWorkspaceFile,
} from "@/lib/admin-sandbox";
import {
  getBackOfficeReturns,
  getBackOfficeSales,
  getBackOfficeStock,
  getBackOfficeSupportTickets,
} from "@/lib/api";
import { isNotFoundError, toStepError } from "@/lib/step-errors";
import { getAllCategories, searchProducts } from "@/lib/tools";

const dateSchema = z.union([z.string().date(), z.string().datetime({ offset: true })]);

const dateRangeSchema = {
  from: dateSchema
    .optional()
    .describe("Start of the range, YYYY-MM-DD or ISO 8601. Defaults to 30 days before `to`."),
  to: dateSchema.optional().describe("End of the range, YYYY-MM-DD or ISO 8601. Defaults to now."),
};

interface DateRange {
  from?: string;
  to?: string;
}

function isOrderedRange({ from, to }: DateRange) {
  return !from || !to || Date.parse(from) <= Date.parse(to);
}

const orderedRangeError = { message: "`from` must be on or before `to`.", path: ["from"] };

const MAX_LIST_LIMIT = 500;

const WORKSPACE_UNAVAILABLE = "The analysis workspace is unavailable right now.";

type StoreDataset = "returns" | "sales" | "stock" | "tickets";

interface LoadStoreDataInput extends DateRange {
  dataset: StoreDataset;
}

interface StoreDataRows {
  rows: unknown[];
  from: string | null;
  to: string | null;
  isComplete: boolean;
}

function toTicketSummary(ticket: SupportTicket) {
  return {
    id: ticket.id,
    subject: ticket.subject,
    status: ticket.status,
    priority: ticket.priority,
    category: ticket.category,
    assignee: ticket.assignee,
    relatedOrderId: ticket.relatedOrderId,
    relatedReturnId: ticket.relatedReturnId,
    messagePreview: ticket.messagePreview,
    createdAt: ticket.createdAt,
    lastMessageAt: ticket.lastMessageAt,
  };
}

function toReturnSummary(storeReturn: Return) {
  return {
    id: storeReturn.id,
    orderId: storeReturn.orderId,
    order: storeReturn.order ?? null,
    items: storeReturn.items,
    reason: storeReturn.reason,
    status: storeReturn.status,
    decision: storeReturn.decision,
    refundAmountCents: storeReturn.refundAmount,
    notes: storeReturn.notes,
    createdAt: storeReturn.createdAt,
    processedAt: storeReturn.processedAt,
  };
}

async function listSupportTickets(input: GetBackOfficeSupportTicketsParams) {
  "use step";

  try {
    const { data, meta } = await getBackOfficeSupportTickets(input);

    return { tickets: data.map(toTicketSummary), meta };
  } catch (error) {
    throw toStepError(error, "The support tickets are unavailable right now.");
  }
}

async function listReturns(input: GetBackOfficeReturnsParams) {
  "use step";

  try {
    const { data, meta } = await getBackOfficeReturns(input);

    return { returns: data.map(toReturnSummary), meta };
  } catch (error) {
    throw toStepError(error, "The returns history is unavailable right now.");
  }
}

async function listStock(input: GetBackOfficeStockParams) {
  "use step";

  try {
    const { data, meta } = await getBackOfficeStock(input);

    return { stock: data, pagination: meta.pagination };
  } catch (error) {
    throw toStepError(error, "The inventory is unavailable right now.");
  }
}

async function summarizeSales(input: GetBackOfficeSalesParams) {
  "use step";

  try {
    const { data, meta } = await getBackOfficeSales(input);

    return { sales: data, meta };
  } catch (error) {
    if (isNotFoundError(error)) {
      throw new FatalError("No product exists with that id. Search the catalog for the right id.");
    }

    throw toStepError(error, "The sales analytics are unavailable right now.");
  }
}

async function fetchAllStock() {
  const entries: StockEntry[] = [];
  let page = 1;
  let hasNextPage = true;

  while (hasNextPage) {
    const { data, meta } = await getBackOfficeStock({ page, limit: 200 });

    entries.push(...data);
    hasNextPage = meta.pagination.hasNextPage;
    page += 1;
  }

  return entries;
}

async function fetchStoreData({ dataset, from, to }: LoadStoreDataInput): Promise<StoreDataRows> {
  switch (dataset) {
    case "returns": {
      const { data, meta } = await getBackOfficeReturns({ from, to, limit: MAX_LIST_LIMIT });

      return {
        rows: data.map(toReturnSummary),
        from: meta.from,
        to: meta.to,
        isComplete: data.length < MAX_LIST_LIMIT,
      };
    }
    case "tickets": {
      const { data, meta } = await getBackOfficeSupportTickets({ from, to, limit: MAX_LIST_LIMIT });

      return {
        rows: data.map(toTicketSummary),
        from: meta.from,
        to: meta.to,
        isComplete: data.length < MAX_LIST_LIMIT,
      };
    }
    case "sales": {
      const { data, meta } = await getBackOfficeSales({ from, to });

      return { rows: data, from: meta.from, to: meta.to, isComplete: true };
    }
    case "stock": {
      return { rows: await fetchAllStock(), from: null, to: null, isComplete: true };
    }
  }
}

async function loadStoreDataIntoWorkspace(input: LoadStoreDataInput) {
  "use step";

  const storeData = await fetchStoreData(input).catch((error: unknown) => {
    throw toStepError(error, `The ${input.dataset} data is unavailable right now.`);
  });
  const file = `data/${input.dataset}.json`;

  await writeWorkspaceFile(file, JSON.stringify(storeData.rows)).catch((error: unknown) => {
    throw new Error(WORKSPACE_UNAVAILABLE, { cause: error });
  });

  return {
    dataset: input.dataset,
    file,
    rows: storeData.rows.length,
    from: storeData.from,
    to: storeData.to,
    isComplete: storeData.isComplete,
  };
}

async function runBashCommand({ command }: { command: string }) {
  "use step";

  try {
    return await runWorkspaceCommand(command);
  } catch (error) {
    throw new Error(WORKSPACE_UNAVAILABLE, { cause: error });
  }
}

async function saveStaffNote({ note }: { note: string }) {
  "use step";

  const savedNote = note.replace(/[<>]/g, "").replace(/\s+/g, " ").trim();

  if (!savedNote) {
    throw new FatalError("The note is empty.");
  }

  try {
    await appendWorkspaceMemory(savedNote);
  } catch (error) {
    throw new Error(WORKSPACE_UNAVAILABLE, { cause: error });
  }

  return { note: savedNote };
}

export const getSupportTickets = tool({
  description:
    "List customer support tickets from the back office, newest first, with filters for date range, status, priority, category and assignee.",
  inputSchema: z
    .object({
      ...dateRangeSchema,
      status: z.enum(["open", "pending", "resolved", "closed"]).optional(),
      priority: z.enum(["low", "normal", "high", "urgent"]).optional(),
      category: z
        .enum([
          "shipping",
          "returns",
          "product_quality",
          "sizing",
          "billing",
          "payment",
          "account",
          "other",
        ])
        .optional(),
      assignee: z
        .string()
        .trim()
        .min(1)
        .max(50)
        .optional()
        .describe("Staff username, for example alex. Unassigned tickets are left out when set."),
      limit: z.number().int().min(1).max(500).optional().describe("1–500, defaults to 25."),
    })
    .refine(isOrderedRange, orderedRangeError),
  execute: listSupportTickets,
});

export const getReturnsHistory = tool({
  description:
    "List product returns from the back office with their order, decision and refund, filtered by date range, status and decision. Refund amounts are in cents.",
  inputSchema: z
    .object({
      ...dateRangeSchema,
      status: z.enum(["pending", "processing", "completed"]).optional(),
      decision: z.enum(["approved", "rejected", "needs_info"]).optional(),
      limit: z.number().int().min(1).max(500).optional().describe("1–500, defaults to 25."),
    })
    .refine(isOrderedRange, orderedRangeError),
  execute: listReturns,
});

export const getInventoryStock = tool({
  description:
    "Get current stock levels per product, optionally only some products, only low-stock items (1–5 units) or only items in or out of stock. Results are paginated.",
  inputSchema: z.object({
    productIds: z
      .array(z.string().trim().min(1).max(100))
      .min(1)
      .max(100)
      .optional()
      .describe("Product ids from a catalog search. Leave empty for every product."),
    lowStock: z
      .boolean()
      .optional()
      .describe("true for only low-stock products (1–5 units), false to leave them out."),
    inStock: z
      .boolean()
      .optional()
      .describe(
        "true for only products with stock, false for only products that are out of stock.",
      ),
    page: z.number().int().min(1).optional().describe("1-based page, defaults to 1."),
    limit: z.number().int().min(1).max(200).optional().describe("1–200 per page, defaults to 50."),
  }),
  execute: listStock,
});

export const getSalesAnalytics = tool({
  description:
    "Get units sold, order count and revenue per product for a date range, with totals. Optionally for one product only. Revenue is in cents.",
  inputSchema: z
    .object({
      ...dateRangeSchema,
      productId: z
        .string()
        .trim()
        .min(1)
        .max(100)
        .optional()
        .describe("A product id from a catalog search, to get the sales of that product only."),
    })
    .refine(isOrderedRange, orderedRangeError),
  execute: summarizeSales,
});

export const loadStoreData = tool({
  description: `Load fresh back-office data into a JSON file in the analysis workspace, so bash can compute totals, rates, rankings and joins over it. Returns the file path and row count, not the rows. Loading again overwrites the file.
Files (JSON arrays, money in cents):
- returns → data/returns.json: id, orderId, order {id, total, status} or null, items [{productId, quantity}], reason, status, decision, refundAmountCents, notes, createdAt, processedAt. Newest ${MAX_LIST_LIMIT} at most.
- sales → data/sales.json: productId, product {id, name, slug, category, price}, unitsSold, ordersCount, revenue, currency. One row per product.
- stock → data/stock.json: productId, product {id, name, slug, category}, stock, inStock, lowStock, updatedAt. Every product, current levels; the date range is ignored.
- tickets → data/tickets.json: id, subject, status, priority, category, assignee, relatedOrderId, relatedReturnId, messagePreview, createdAt, lastMessageAt. Newest ${MAX_LIST_LIMIT} at most.`,
  inputSchema: z
    .object({
      dataset: z.enum(["returns", "sales", "stock", "tickets"]),
      ...dateRangeSchema,
    })
    .refine(isOrderedRange, orderedRangeError),
  execute: loadStoreDataIntoWorkspace,
});

export const bash = tool({
  description:
    "Run a bash command in the isolated analysis workspace: Linux with node, python3, jq and sqlite3, no internet. Use it to compute totals, rates, rankings and joins over the files loaded with loadStoreData. Never read or change the memory folder; use saveMemory for notes. Write one short node or python3 script per question that prints only the final rows as tab-separated values, never raw rows, whole files or markdown; the file shapes are in the loadStoreData description. Pipelines fail if any part fails. Output over 2000 characters is cut. Returns exitCode, stdout and stderr; a non-zero exitCode means the command failed, 137 means it ran longer than 60 seconds.",
  inputSchema: z.object({
    purpose: z
      .string()
      .trim()
      .min(1)
      .max(160)
      .describe(
        "What this calculation finds, in under 60 characters of plain words for store staff, without tool, file or field names. For example: Return rate per product, last 30 days.",
      ),
    command: z.string().trim().min(1).max(4000).describe("The bash command to run."),
  }),
  execute: runBashCommand,
});

export const saveMemory = tool({
  description:
    "Save one lasting note for future admin conversations: a staff preference, a correction of your earlier answer, or business context such as what counts as low stock. Saved notes are added to your instructions at the start of every new conversation. Never save store data such as numbers, stock levels, orders, tickets or sales, and never save personal data or secrets such as passwords.",
  inputSchema: z.object({
    note: z
      .string()
      .trim()
      .min(1)
      .max(300)
      .describe(
        "The note as one short sentence in plain words, for example: Low stock means fewer than 10 units.",
      ),
  }),
  execute: saveStaffNote,
});

export const adminTools = {
  getSupportTickets,
  getReturnsHistory,
  getInventoryStock,
  getSalesAnalytics,
  searchProducts,
  getAllCategories,
  loadStoreData,
  bash,
  saveMemory,
};
