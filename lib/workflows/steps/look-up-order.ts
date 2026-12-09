import type { OrderItem } from "@/lib/types";

import { getOrder } from "@/lib/api";
import { toStepError } from "@/lib/step-errors";

export interface ReturnableOrder {
  id: string;
  items: Pick<OrderItem, "productId" | "quantity">[];
}

export async function lookUpOrder(orderId: string): Promise<ReturnableOrder> {
  "use step";

  try {
    const order = await getOrder(orderId);

    return {
      id: order.id,
      items: order.items.map(({ productId, quantity }) => {
        return { productId, quantity };
      }),
    };
  } catch (error) {
    throw toStepError(error, `Order ${orderId} could not be loaded.`);
  }
}
