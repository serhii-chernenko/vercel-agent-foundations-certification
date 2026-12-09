// Place your return workflow here!

import { authorizeRefund } from "@/lib/workflows/steps/authorize-refund";
import { fileReturn } from "@/lib/workflows/steps/file-return";
import { lookUpOrder } from "@/lib/workflows/steps/look-up-order";
import { notifyCustomer } from "@/lib/workflows/steps/notify-customer";

export async function returnOrderFlow(orderId: string, reason: string) {
  "use workflow";

  const order = await lookUpOrder(orderId);

  await notifyCustomer(order.id);

  const refund = await authorizeRefund(order.id);
  const filedReturn = await fileReturn(order, reason);

  return { returnId: filedReturn.id, refundId: refund.id };
}
