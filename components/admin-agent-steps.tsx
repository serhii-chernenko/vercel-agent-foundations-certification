"use client";

import type { AdminAgentUIMessage } from "@/lib/agent";

import { CircleAlert, CircleCheck, ListChecks } from "lucide-react";
import { useStickToBottomContext } from "use-stick-to-bottom";

import {
  ChainOfThought,
  ChainOfThoughtContent,
  ChainOfThoughtHeader,
  ChainOfThoughtStep,
} from "@/components/ai-elements/chain-of-thought";
import { Shimmer } from "@/components/ai-elements/shimmer";
import { Spinner } from "@/components/ui/spinner";

type AdminMessagePart = AdminAgentUIMessage["parts"][number];

export type AdminToolPart = Extract<AdminMessagePart, { type: `tool-${string}` }>;

type FinishedAdminToolPart = AdminToolPart & { state: "output-available" };

interface AdminStep {
  id: string;
  label: string;
  description?: string;
  isActive: boolean;
  isFailed: boolean;
}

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
};

export function isAdminToolPart(part: AdminMessagePart): part is AdminToolPart {
  return part.type in TOOL_ACTIVITY;
}

function pluralize(count: number, singular: string, plural: string) {
  return `${count} ${count === 1 ? singular : plural}`;
}

function formatRange({ from, to }: { from: string; to: string }) {
  return `${from.slice(0, 10)} – ${to.slice(0, 10)}`;
}

function finishedStep(part: FinishedAdminToolPart): Pick<AdminStep, "label" | "description"> {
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
  }
}

function toStep(part: AdminToolPart, isWorking: boolean): AdminStep {
  const step = { id: part.toolCallId, isActive: false, isFailed: false };

  if (part.state === "output-error" || part.state === "output-denied") {
    return { ...step, isFailed: true, label: TOOL_ACTIVITY[part.type].failed };
  }

  if (part.state !== "output-available") {
    if (!isWorking) {
      return { ...step, isFailed: true, label: "Stopped" };
    }

    return { ...step, isActive: true, label: TOOL_ACTIVITY[part.type].running };
  }

  return { ...step, ...finishedStep(part) };
}

export function AdminAgentSteps({ parts, pendingLabel, isWorking }: AdminAgentStepsProps) {
  const { stopScroll } = useStickToBottomContext();
  const steps = parts.map((part) => {
    return toStep(part, isWorking);
  });
  const hasActiveStep = steps.some((step) => {
    return step.isActive;
  });

  if (pendingLabel && !hasActiveStep) {
    steps.push({ id: "pending", label: pendingLabel, isActive: true, isFailed: false });
  }

  const activeStep = steps.find((step) => {
    return step.isActive;
  });

  return (
    <ChainOfThought className="not-last:mb-2" onOpenChange={stopScroll}>
      <ChainOfThoughtHeader icon={activeStep ? null : ListChecks}>
        {activeStep ? (
          <Shimmer>{`${activeStep.label}…`}</Shimmer>
        ) : (
          `Checked store data · ${pluralize(parts.length, "step", "steps")}`
        )}
      </ChainOfThoughtHeader>
      <ChainOfThoughtContent>
        {steps.map((step) => {
          const icon = step.isActive ? Spinner : step.isFailed ? CircleAlert : CircleCheck;

          return (
            <ChainOfThoughtStep
              key={step.id}
              icon={icon}
              label={step.label}
              description={step.description}
              status={step.isActive ? "active" : "complete"}
            />
          );
        })}
      </ChainOfThoughtContent>
    </ChainOfThought>
  );
}
