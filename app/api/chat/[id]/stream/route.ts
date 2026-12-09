/**
 * This is where we'll add a route for resuming a stream for an agent chat.
 *
 * During the workshop you will wire this up in the Workflows chapter.
 *
 * Workshop docs: https://agent-foundations-certification.vercel.app/docs/workflows
 */

import { createModelCallToUIChunkTransform } from "@ai-sdk/workflow";
import { createUIMessageStreamResponse } from "ai";
import { getRun } from "workflow/api";

interface StreamRouteContext {
  params: Promise<{ id: string }>;
}

export async function GET(request: Request, { params }: StreamRouteContext) {
  const { id } = await params;
  const uiStartIndex = Number(new URL(request.url).searchParams.get("startIndex") ?? "0");

  if (!Number.isSafeInteger(uiStartIndex) || uiStartIndex < 0) {
    return Response.json({ error: "startIndex must be a non-negative integer" }, { status: 400 });
  }

  const readable = getRun(id)
    .getReadable({ startIndex: 0 })
    .pipeThrough(createModelCallToUIChunkTransform({ uiStartIndex }));

  return createUIMessageStreamResponse({
    stream: readable,
    headers: { "x-workflow-run-id": id },
  });
}
