import { notifyReturnInProcess } from "@/lib/api";
import { toStepError } from "@/lib/step-errors";

export async function notifyCustomer(orderId: string): Promise<void> {
  "use step";

  try {
    await notifyReturnInProcess(orderId);
  } catch (error) {
    throw toStepError(error, `The customer of order ${orderId} could not be notified.`);
  }
}
