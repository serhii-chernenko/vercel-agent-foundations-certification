import { getRun } from "workflow/api";

import { isAdminSession } from "@/lib/admin-session";
import { adminChatFlow } from "@/lib/workflows/admin-chat-flow";
import { isRunOfWorkflow } from "@/lib/workflows/runs";

interface CancelRouteContext {
  params: Promise<{ id: string }>;
}

export async function POST(_request: Request, { params }: CancelRouteContext) {
  if (!(await isAdminSession())) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;

  if (!(await isRunOfWorkflow(id, adminChatFlow))) {
    return new Response(null, { status: 404 });
  }

  try {
    await getRun(id).cancel();
  } catch {
    return new Response(null, { status: 409 });
  }

  return new Response(null, { status: 204 });
}
