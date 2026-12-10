"use client";

import type { AdminToolPart } from "@/components/admin-agent-steps";

import { CodeBlock } from "@/components/ai-elements/code-block";
import {
  Sandbox,
  SandboxContent,
  SandboxHeader,
  SandboxTabContent,
  SandboxTabs,
  SandboxTabsBar,
  SandboxTabsList,
  SandboxTabsTrigger,
} from "@/components/ai-elements/sandbox";

export type BashToolPart = Extract<AdminToolPart, { type: "tool-bash" }>;

interface AdminCommandOutputProps {
  part: BashToolPart;
  isWorking: boolean;
}

export function isBashToolPart(part: AdminToolPart): part is BashToolPart {
  return part.type === "tool-bash";
}

function toCommandState(part: BashToolPart, isWorking: boolean) {
  if (part.state === "output-available") {
    return part.output.exitCode === 0 ? part.state : "output-error";
  }

  if (part.state === "output-error" || isWorking) {
    return part.state;
  }

  return "output-error";
}

function toCommandOutput(part: BashToolPart, isWorking: boolean) {
  switch (part.state) {
    case "output-available": {
      const { exitCode, stdout, stderr } = part.output;
      const lines = [stdout.trimEnd(), stderr.trimEnd()].filter(Boolean);

      if (exitCode !== 0) {
        lines.push(`Exit code ${exitCode}`);
      }

      return lines.join("\n") || "No output";
    }
    case "output-error":
      return "The calculation couldn’t run.";
    default:
      return isWorking ? "Running…" : "Stopped";
  }
}

export function AdminCommandOutput({ part, isWorking }: AdminCommandOutputProps) {
  return (
    <Sandbox className="mt-2 mb-0" defaultOpen={false}>
      <SandboxHeader title="Command and output" state={toCommandState(part, isWorking)} />
      <SandboxContent>
        <SandboxTabs defaultValue="output">
          <SandboxTabsBar>
            <SandboxTabsList>
              <SandboxTabsTrigger value="output">Output</SandboxTabsTrigger>
              <SandboxTabsTrigger value="command">Command</SandboxTabsTrigger>
            </SandboxTabsList>
          </SandboxTabsBar>
          <SandboxTabContent value="output">
            <CodeBlock code={toCommandOutput(part, isWorking)} language="log" />
          </SandboxTabContent>
          <SandboxTabContent value="command">
            <CodeBlock code={part.input?.command ?? ""} language="bash" />
          </SandboxTabContent>
        </SandboxTabs>
      </SandboxContent>
    </Sandbox>
  );
}
