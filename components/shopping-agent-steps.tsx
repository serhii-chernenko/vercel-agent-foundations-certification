"use client";

import type { SearchProductsPart, ShoppingToolPart } from "@/components/shopping-tool-parts";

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

function toStep(part: ShoppingToolPart, isWorking: boolean): AgentStep {
  const step = { id: part.toolCallId, isActive: false, isFailed: false };

  if (part.state === "output-error" || part.state === "output-denied") {
    return {
      ...step,
      isFailed: true,
      label:
        part.type === "tool-searchProducts"
          ? "Couldn’t search the catalog"
          : "Couldn’t load the categories",
    };
  }

  if (part.state !== "output-available") {
    if (!isWorking) {
      return { ...step, isFailed: true, label: "Stopped" };
    }

    if (part.type === "tool-searchProducts") {
      return { ...step, isActive: true, label: searchingLabel(part) };
    }

    return { ...step, isActive: true, label: "Checking the categories" };
  }

  if (part.type === "tool-searchProducts") {
    const count = part.output.products.length;

    return {
      ...step,
      label: count === 0 ? "No products found" : `Found ${pluralize(count, "product", "products")}`,
      description: describeSearch(part),
    };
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
