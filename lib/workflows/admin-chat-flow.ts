// Place your admin chat workflow and DurableAgent here!

import type { ModelCallStreamPart } from "@ai-sdk/workflow";

import type { AdminAgentUIMessage } from "@/lib/agent";

import { convertToModelMessages } from "ai";
import { getWritable } from "workflow";

import { adminAgent } from "@/lib/agent";
import { readAdminMemory } from "@/lib/workflows/steps/read-admin-memory";

export async function adminChatFlow(messages: AdminAgentUIMessage[]) {
  "use workflow";

  const memory = await readAdminMemory().catch(() => {
    return null;
  });

  await adminAgent.stream({
    messages: await convertToModelMessages(messages, { ignoreIncompleteToolCalls: true }),
    writable: getWritable<ModelCallStreamPart>(),
    runtimeContext: { memory },
  });
}
