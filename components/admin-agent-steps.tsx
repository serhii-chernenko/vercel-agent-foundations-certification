"use client";

import type { AgentStep } from "@/components/agent-steps";
import type { AdminAgentUIMessage } from "@/lib/agent";

import { AdminCommandOutput, isBashToolPart } from "@/components/admin-command-output";
import { AgentSteps, pluralize } from "@/components/agent-steps";

type AdminMessagePart = AdminAgentUIMessage["parts"][number];

export type AdminToolPart = Extract<AdminMessagePart, { type: `tool-${string}` }>;

type FinishedAdminToolPart = AdminToolPart & { state: "output-available" };

interface AdminAgentStepsProps {
  parts: AdminToolPart[];
  pendingLabel: string | null;
  isWorking: boolean;
}

const TOOL_ACTIVITY: Record<AdminToolPart["type"], { running: string; failed: string }> = {
  "tool-getSupportTickets": {
    running: "Checking support tickets",
    failed: "Couldn’t load support tickets",
  },
  "tool-getReturnsHistory": { running: "Checking returns", failed: "Couldn’t load returns" },
  "tool-getInventoryStock": { running: "Checking inventory", failed: "Couldn’t load inventory" },
  "tool-getSalesAnalytics": { running: "Checking sales", failed: "Couldn’t load sales" },
  "tool-searchProducts": {
    running: "Searching the catalog",
    failed: "Couldn’t search the catalog",
  },
  "tool-getAllCategories": {
    running: "Checking the categories",
    failed: "Couldn’t load the categories",
  },
  "tool-loadStoreData": {
    running: "Loading store data for analysis",
    failed: "Couldn’t load store data for analysis",
  },
  "tool-bash": { running: "Running a calculation", failed: "The calculation couldn’t run" },
  "tool-saveMemory": { running: "Saving a note for later", failed: "Couldn’t save the note" },
};

export function isAdminToolPart(part: AdminMessagePart): part is AdminToolPart {
  return part.type in TOOL_ACTIVITY;
}

function formatRange({ from, to }: { from: string; to: string }) {
  return `${from.slice(0, 10)} – ${to.slice(0, 10)}`;
}

function finishedStep(part: FinishedAdminToolPart): Pick<AgentStep, "label" | "description"> {
  switch (part.type) {
    case "tool-getSupportTickets":
      return {
        label: `Found ${pluralize(part.output.tickets.length, "ticket", "tickets")}`,
        description: formatRange(part.output.meta),
      };
    case "tool-getReturnsHistory":
      return {
        label: `Found ${pluralize(part.output.returns.length, "return", "returns")}`,
        description: formatRange(part.output.meta),
      };
    case "tool-getInventoryStock":
      return {
        label: `Checked stock of ${pluralize(part.output.stock.length, "product", "products")}`,
      };
    case "tool-getSalesAnalytics":
      return {
        label: `Checked sales of ${pluralize(part.output.sales.length, "product", "products")}`,
        description: formatRange(part.output.meta),
      };
    case "tool-searchProducts":
      return { label: `Found ${pluralize(part.output.products.length, "product", "products")}` };
    case "tool-getAllCategories":
      return {
        label: `Checked ${pluralize(part.output.categories.length, "category", "categories")}`,
      };
    case "tool-loadStoreData":
      return {
        label: `Loaded ${pluralize(part.output.rows, "row", "rows")} of ${part.output.dataset} data`,
        description:
          part.output.from && part.output.to
            ? formatRange({ from: part.output.from, to: part.output.to })
            : undefined,
      };
    case "tool-bash":
      return { label: part.input.purpose };
    case "tool-saveMemory":
      return { label: "Saved a note for later", description: part.output.note };
  }
}

function runningLabel(part: AdminToolPart) {
  if (isBashToolPart(part) && part.input?.purpose) {
    return part.input.purpose;
  }

  return TOOL_ACTIVITY[part.type].running;
}

function toStatus(part: AdminToolPart, isWorking: boolean): AgentStep {
  const step = { id: part.toolCallId, isActive: false, isFailed: false };

  if (part.state === "output-error" || part.state === "output-denied") {
    return { ...step, isFailed: true, label: TOOL_ACTIVITY[part.type].failed };
  }

  if (
    part.type === "tool-bash" &&
    part.state === "output-available" &&
    part.output.exitCode !== 0
  ) {
    return {
      ...step,
      isFailed: true,
      label: part.input.purpose,
      description: "The calculation failed",
    };
  }

  if (part.state !== "output-available") {
    if (!isWorking) {
      return { ...step, isFailed: true, label: "Stopped" };
    }

    return { ...step, isActive: true, label: runningLabel(part) };
  }

  return { ...step, ...finishedStep(part) };
}

function toStep(part: AdminToolPart, isWorking: boolean): AgentStep {
  const step = toStatus(part, isWorking);

  if (isBashToolPart(part)) {
    return { ...step, details: <AdminCommandOutput part={part} isWorking={isWorking} /> };
  }

  return step;
}

export function AdminAgentSteps({ parts, pendingLabel, isWorking }: AdminAgentStepsProps) {
  const steps = parts.map((part) => {
    return toStep(part, isWorking);
  });
  const failedCount = steps.filter((step) => {
    return step.isFailed;
  }).length;
  const isOnlySavingNotes =
    parts.length > 0 &&
    parts.every((part) => {
      return part.type === "tool-saveMemory";
    });
  const summary = `${isOnlySavingNotes ? "Saved notes" : "Checked store data"} · ${pluralize(parts.length, "step", "steps")}`;

  return (
    <AgentSteps
      steps={steps}
      pendingLabel={pendingLabel}
      summary={failedCount > 0 ? `${summary} · ${failedCount} failed` : summary}
    />
  );
}
