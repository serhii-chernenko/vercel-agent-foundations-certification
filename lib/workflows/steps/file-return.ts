import type { Return } from "@/lib/types";
import type { ReturnableOrder } from "@/lib/workflows/steps/look-up-order";

import { getStepMetadata } from "workflow";

import { createReturn } from "@/lib/api";
import { toStepError } from "@/lib/step-errors";

export async function fileReturn(order: ReturnableOrder, reason: string): Promise<Return> {
  "use step";

  const { stepId } = getStepMetadata();

  try {
    return await createReturn({ orderId: order.id, items: order.items, reason }, stepId);
  } catch (error) {
    throw toStepError(error, `The return for order ${order.id} could not be filed.`);
  }
}
