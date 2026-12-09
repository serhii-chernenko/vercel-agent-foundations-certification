import type {
  GetBackOfficeReturnsParams,
  GetBackOfficeSalesParams,
  GetBackOfficeStockParams,
  GetBackOfficeSupportTicketsParams,
} from "@/lib/api";
import type { Return, SupportTicket } from "@/lib/types";

import { tool } from "ai";
import { FatalError } from "workflow";
import { z } from "zod";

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

export const adminTools = {
  getSupportTickets,
  getReturnsHistory,
  getInventoryStock,
  getSalesAnalytics,
  searchProducts,
  getAllCategories,
};
