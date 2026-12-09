import { getRun } from "workflow/api";

import { shoppingChatFlow } from "@/lib/workflows/chat-flow";
import { isRunOfWorkflow } from "@/lib/workflows/runs";

interface CancelRouteContext {
  params: Promise<{ id: string }>;
}

export async function POST(_request: Request, { params }: CancelRouteContext) {
  const { id } = await params;

  if (!(await isRunOfWorkflow(id, shoppingChatFlow))) {
    return new Response(null, { status: 404 });
  }

  try {
    await getRun(id).cancel();
  } catch {
    return new Response(null, { status: 404 });
  }

  return new Response(null, { status: 204 });
}
