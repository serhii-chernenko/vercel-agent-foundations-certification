import { getRun } from "workflow/api";

interface CancelRouteContext {
  params: Promise<{ id: string }>;
}

export async function POST(_request: Request, { params }: CancelRouteContext) {
  const { id } = await params;

  try {
    await getRun(id).cancel();
  } catch {
    return new Response(null, { status: 404 });
  }

  return new Response(null, { status: 204 });
}
