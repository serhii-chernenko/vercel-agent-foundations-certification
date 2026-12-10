import { readWorkspaceMemory } from "@/lib/admin-sandbox";

export async function readAdminMemory() {
  "use step";

  return readWorkspaceMemory();
}
