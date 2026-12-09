import { createModelCallToUIChunkTransform } from "@ai-sdk/workflow";
import { createUIMessageStreamResponse } from "ai";
import { getRun } from "workflow/api";

import { isAdminSession } from "@/lib/admin-session";
import { adminChatFlow } from "@/lib/workflows/admin-chat-flow";
import { isRunOfWorkflow } from "@/lib/workflows/runs";

interface StreamRouteContext {
  params: Promise<{ id: string }>;
}

export async function GET(request: Request, { params }: StreamRouteContext) {
  if (!(await isAdminSession())) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  const uiStartIndex = Number(new URL(request.url).searchParams.get("startIndex") ?? "0");

  if (!Number.isSafeInteger(uiStartIndex) || uiStartIndex < 0) {
    return Response.json({ error: "startIndex must be a non-negative integer" }, { status: 400 });
  }

  if (!(await isRunOfWorkflow(id, adminChatFlow))) {
    return new Response(null, { status: 404 });
  }

  const readable = getRun(id)
    .getReadable({ startIndex: 0 })
    .pipeThrough(createModelCallToUIChunkTransform({ uiStartIndex }));

  return createUIMessageStreamResponse({
    stream: readable,
    headers: { "x-workflow-run-id": id },
  });
}
