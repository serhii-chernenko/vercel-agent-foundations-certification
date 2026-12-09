/**
 * This is where the admin chat API route will live.
 *
 * During the workshop you'll wire this up to the agent in `lib/agent.ts`
 * using `createAgentUIStreamResponse` from the AI SDK. The chat panel in
 * `components/agent-chat.tsx` posts here once you swap its placeholder
 * `useState` for `useChat`.
 *
 * Workshop docs: https://agent-foundations-certification.vercel.app/docs/admin-chat-agent
 */

import type { AdminAgentUIMessage } from "@/lib/agent";

import { createModelCallToUIChunkTransform } from "@ai-sdk/workflow";
import { createUIMessageStreamResponse, safeValidateUIMessages } from "ai";
import { start } from "workflow/api";

import { isAdminSession } from "@/lib/admin-session";
import { adminTools } from "@/lib/admin-tools";
import { adminChatFlow } from "@/lib/workflows/admin-chat-flow";

export async function POST(request: Request) {
  if (!(await isAdminSession())) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json().catch(() => {
    return null;
  });
  const validation = await safeValidateUIMessages<AdminAgentUIMessage>({
    messages: body?.messages,
    tools: adminTools,
  });

  if (!validation.success) {
    return Response.json({ error: "Invalid chat messages." }, { status: 400 });
  }

  const run = await start(adminChatFlow, [validation.data]);

  return createUIMessageStreamResponse({
    stream: run.readable.pipeThrough(createModelCallToUIChunkTransform()),
    headers: { "x-workflow-run-id": run.runId },
  });
}
