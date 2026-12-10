"use client";

import type { ReactNode } from "react";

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

export interface AgentStep {
  id: string;
  label: string;
  description?: string;
  details?: ReactNode;
  isActive: boolean;
  isFailed: boolean;
}

interface AgentStepsProps {
  steps: AgentStep[];
  pendingLabel: string | null;
  summary: string;
}

export function pluralize(count: number, singular: string, plural: string) {
  return `${count} ${count === 1 ? singular : plural}`;
}

export function AgentSteps({ steps, pendingLabel, summary }: AgentStepsProps) {
  const { stopScroll } = useStickToBottomContext();
  const hasActiveStep = steps.some((step) => {
    return step.isActive;
  });
  const visibleSteps =
    pendingLabel && !hasActiveStep
      ? [...steps, { id: "pending", label: pendingLabel, isActive: true, isFailed: false }]
      : steps;
  const activeStep = visibleSteps.find((step) => {
    return step.isActive;
  });

  return (
    <ChainOfThought className="not-last:mb-2" onOpenChange={stopScroll}>
      <ChainOfThoughtHeader className="w-fit" icon={activeStep ? null : ListChecks}>
        {activeStep ? <Shimmer>{`${activeStep.label}…`}</Shimmer> : summary}
      </ChainOfThoughtHeader>
      <ChainOfThoughtContent>
        {visibleSteps.map((step) => {
          const icon = step.isActive ? Spinner : step.isFailed ? CircleAlert : CircleCheck;

          return (
            <ChainOfThoughtStep
              key={step.id}
              icon={icon}
              label={step.label}
              description={step.description}
              status={step.isActive ? "active" : "complete"}
            >
              {step.details}
            </ChainOfThoughtStep>
          );
        })}
      </ChainOfThoughtContent>
    </ChainOfThought>
  );
}
