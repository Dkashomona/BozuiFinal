import { onDocumentWritten } from "firebase-functions/v2/firestore";
import { dispatchAdminNotification } from "../utils/dispatchAdminNotification";
import { dispatchUserNotification } from "../utils/dispatchUserNotification";


/*
export const onOrderStatusChanged = onDocumentWritten(
  {
    document: "orders/{orderId}",
    region: "us-central1",
  },
  async (event) => {
    const before = event.data?.before?.data();
    const after = event.data?.after?.data();

    if (!before || !after) return;
    if (before.status === after.status) return;

    await dispatchAdminNotification({
      category: "order_status_changed",
      title: "Order status updated",
      message: `Order #${event.params.orderId}: ${before.status} → ${after.status}`,
      userId: after.uid,
      orderId: event.params.orderId,
    });

    

await dispatchUserNotification({
  userId: after.uid,
  category: "order_status_changed",
  title: "Order update",
  message: `Your order is now ${after.status}`,
  orderId: event.params.orderId,
});
  }
);
*/

export const onOrderStatusChanged = onDocumentWritten(
  {
    document: "orders/{orderId}",
    region: "us-central1",
  },
  async (event) => {
    console.log("🔥 FUNCTION EXECUTED");

    const before = event.data?.before?.data();
    const after = event.data?.after?.data();

    console.log("BEFORE:", before);
    console.log("AFTER:", after);

    if (!before || !after) {
      console.log("Missing before/after");
      return;
    }

    if (before.status === after.status) {
      console.log("Status unchanged");
      return;
    }

    console.log("Status changed:", before.status, "→", after.status);
    console.log("UID:", after.uid);

    try {
      await dispatchUserNotification({
        userId: after.uid,
        category: "order_status_changed",
        title: "Order update",
        message: `Your order is now ${after.status}`,
        orderId: event.params.orderId,
      });

      console.log("✅ Notification successfully written");
    } catch (err) {
      console.error("❌ Notification failed:", err);
    }
  }
);