import type { RefundPreauthorization } from "@/lib/types";

import { getStepMetadata } from "workflow";

import { preauthorizeRefund } from "@/lib/api";
import { toStepError } from "@/lib/step-errors";

export async function authorizeRefund(orderId: string): Promise<RefundPreauthorization> {
  "use step";

  const { stepId } = getStepMetadata();

  try {
    return await preauthorizeRefund(orderId, stepId);
  } catch (error) {
    throw toStepError(error, `The refund for order ${orderId} could not be pre-authorized.`);
  }
}
