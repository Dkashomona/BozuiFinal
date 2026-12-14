/*


import { onDocumentWritten } from "firebase-functions/v2/firestore";
import { dispatchAdminNotification } from "../utils/dispatchAdminNotification";

export const onOrderCreated = onDocumentWritten(
  {
    document: "orders/{orderId}",
    region: "us-central1",
  },
  async (event) => {
    const before = event.data?.before?.data();
    const after = event.data?.after?.data();

    if (!after) return;

    // 🔔 Trigger ONLY when order first appears as a real order
    const isNewOrder =
      (!before && after.status === "pending") ||
      (before?.status !== "paid" && after.status === "paid");

    if (!isNewOrder) return;

    await dispatchAdminNotification({
      category: "order_created",
      title: "New order placed",
      message: `Order #${event.params.orderId} — $${after.total}`,
      userId: after.uid,
      orderId: event.params.orderId,
    });
  }
);
*/

import { onDocumentCreated } from "firebase-functions/v2/firestore";
import { dispatchAdminNotification } from "../utils/dispatchAdminNotification";
import { dispatchUserNotification } from "../utils/dispatchUserNotification";

export const onOrderCreated = onDocumentCreated(
  {
    document: "orders/{orderId}",
    region: "us-central1",
  },
  async (event) => {
    const order = event.data?.data();
    if (!order) return;

    const orderId = event.params.orderId;

    /* ===========================
       ADMIN NOTIFICATION
    =========================== */
    await dispatchAdminNotification({
      category: "order_created",
      title: "New order placed",
      message: `Order #${orderId} — $${order.total}`,
      userId: order.uid,
      orderId,
    });

    /* ===========================
       CUSTOMER NOTIFICATION
    =========================== */
    if (order.uid) {
      await dispatchUserNotification({
        userId: order.uid,
        category: "order_created",
        title: "Order placed successfully",
        message: `Your order #${orderId} has been placed.`,
        orderId,
      });
    }
  }
);