import { onDocumentCreated } from "firebase-functions/v2/firestore";
import { dispatchAdminNotification } from "../utils/dispatchAdminNotification";
import { dispatchUserNotification } from "../utils/dispatchUserNotification";

export const onRefundRequested = onDocumentCreated(
  {
    document: "refundRequests/{requestId}",
    region: "us-central1",
  },
  async (event) => {
    const refund = event.data?.data();
    if (!refund) return;

    await dispatchAdminNotification({
      category: "refund_requested",
      title: "Refund requested",
      message: `Refund requested for Order #${refund.orderId}`,
      userId: refund.userId,
      orderId: refund.orderId,
    });
   

await dispatchUserNotification({
  userId: refund.userId,
  category: "refund_updated",
  title: "Refund update",
  message: `Your refund is now ${refund.status}`,
  orderId: refund.orderId,
});
  }
);
