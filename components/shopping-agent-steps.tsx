"use client";

import type {
  GetProductDetailsPart,
  ReturnOrderPart,
  SearchProductsPart,
  ShoppingToolPart,
} from "@/components/shopping-tool-parts";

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

interface AgentStep {
  id: string;
  label: string;
  description?: string;
  isActive: boolean;
  isFailed: boolean;
}

interface ShoppingAgentStepsProps {
  parts: ShoppingToolPart[];
  pendingLabel: string | null;
  isWorking: boolean;
}

function pluralize(count: number, singular: string, plural: string) {
  return `${count} ${count === 1 ? singular : plural}`;
}

function describeSearch(part: SearchProductsPart) {
  const query = part.input?.query;
  const category = part.input?.category;
  const target = [query && `“${query}”`, category && `in ${category}`].filter(Boolean).join(" ");

  return target || undefined;
}

function searchingLabel(part: SearchProductsPart) {
  const query = part.input?.query;
  const category = part.input?.category;

  if (query && category) {
    return `Searching for “${query}” in ${category}`;
  }

  if (query) {
    return `Searching for “${query}”`;
  }

  if (category) {
    return `Searching ${category}`;
  }

  return "Searching the catalog";
}

function failedLabel(part: ShoppingToolPart) {
  if (part.type === "tool-searchProducts") {
    return "Couldn’t search the catalog";
  }

  if (part.type === "tool-getProductDetails") {
    return "Couldn’t load the product";
  }

  if (part.type === "tool-returnOrder") {
    return "Couldn’t file the return";
  }

  return "Couldn’t load the categories";
}

function runningLabel(part: ShoppingToolPart) {
  if (part.type === "tool-searchProducts") {
    return searchingLabel(part);
  }

  if (part.type === "tool-getProductDetails") {
    return "Checking the product";
  }

  if (part.type === "tool-returnOrder") {
    return "Filing the return";
  }

  return "Checking the categories";
}

function productDetailsLabel(part: GetProductDetailsPart & { state: "output-available" }) {
  if (part.output.status === "not-found") {
    return "Product not found";
  }

  return `Checked ${part.output.product.name}`;
}

function returnOrderLabel(part: ReturnOrderPart & { state: "output-available" }) {
  if (part.output.status === "not-found") {
    return "Order not found";
  }

  if (part.output.status === "in-progress") {
    return `Return already in progress for order #${part.output.orderId}`;
  }

  return `Filed a return for order #${part.output.orderId}`;
}

function toStep(part: ShoppingToolPart, isWorking: boolean): AgentStep {
  const step = { id: part.toolCallId, isActive: false, isFailed: false };

  if (part.state === "output-error" || part.state === "output-denied") {
    return {
      ...step,
      isFailed: true,
      label: failedLabel(part),
    };
  }

  if (part.state !== "output-available") {
    if (!isWorking) {
      return { ...step, isFailed: true, label: "Stopped" };
    }

    return { ...step, isActive: true, label: runningLabel(part) };
  }

  if (part.type === "tool-searchProducts") {
    const count = part.output.products.length;

    return {
      ...step,
      label: count === 0 ? "No products found" : `Found ${pluralize(count, "product", "products")}`,
      description: describeSearch(part),
    };
  }

  if (part.type === "tool-getProductDetails") {
    return { ...step, label: productDetailsLabel(part) };
  }

  if (part.type === "tool-returnOrder") {
    return { ...step, label: returnOrderLabel(part) };
  }

  return {
    ...step,
    label: `Checked ${pluralize(part.output.categories.length, "category", "categories")}`,
  };
}

export function ShoppingAgentSteps({ parts, pendingLabel, isWorking }: ShoppingAgentStepsProps) {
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
          `Checked the store · ${pluralize(parts.length, "step", "steps")}`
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
