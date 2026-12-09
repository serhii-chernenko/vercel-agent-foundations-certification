/**
 * This is where the chat API route will live.
 *
 * During the workshop you'll wire this up to the agent in `lib/agent.ts`
 * using `createAgentUIStreamResponse` from the AI SDK. The chat panel in
 * `components/agent-chat.tsx` posts here once you swap its placeholder
 * `useState` for `useChat`.
 *
 * Workshop docs: https://agent-foundations-certification.vercel.app/docs/chat-agent
 */

import type { ShoppingAgentUIMessage } from "@/lib/agent";

import { createModelCallToUIChunkTransform } from "@ai-sdk/workflow";
import { createUIMessageStreamResponse, safeValidateUIMessages } from "ai";
import { start } from "workflow/api";

import { shoppingTools } from "@/lib/tools";
import { shoppingChatFlow } from "@/lib/workflows/chat-flow";

export async function POST(request: Request) {
  const body = await request.json().catch(() => {
    return null;
  });
  const validation = await safeValidateUIMessages<ShoppingAgentUIMessage>({
    messages: body?.messages,
    tools: shoppingTools,
  });

  if (!validation.success) {
    return Response.json({ error: "Invalid chat messages." }, { status: 400 });
  }

  const run = await start(shoppingChatFlow, [validation.data]);

  return createUIMessageStreamResponse({
    stream: run.readable.pipeThrough(createModelCallToUIChunkTransform()),
    headers: { "x-workflow-run-id": run.runId },
  });
}
