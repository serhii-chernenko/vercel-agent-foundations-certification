import { getRun } from "workflow/api";

export async function isRunOfWorkflow(runId: string, workflow: object) {
  if (!("workflowId" in workflow)) {
    return false;
  }

  try {
    return (await getRun(runId).workflowName) === workflow.workflowId;
  } catch {
    return false;
  }
}
