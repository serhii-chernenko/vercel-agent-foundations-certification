// Place your chat workflow and DurableAgent here!

import type { ModelCallStreamPart } from "@ai-sdk/workflow";

import type { ShoppingAgentUIMessage } from "@/lib/agent";

import { convertToModelMessages } from "ai";
import { getWritable } from "workflow";

import { shoppingAgent } from "@/lib/agent";

export async function shoppingChatFlow(messages: ShoppingAgentUIMessage[]) {
  "use workflow";

  await shoppingAgent.stream({
    messages: await convertToModelMessages(messages, { ignoreIncompleteToolCalls: true }),
    writable: getWritable<ModelCallStreamPart>(),
  });
}
