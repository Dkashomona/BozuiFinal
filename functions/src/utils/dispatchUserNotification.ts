import * as admin from "firebase-admin";
import { sendExpoPush } from "./sendExpoPush";

type Payload = {
  userId: string;
  category: string;
  title: string;
  message: string;
  orderId?: string;
};

export async function dispatchUserNotification({
  userId,
  category,
  title,
  message,
  orderId,
}: Payload) {
  const db = admin.firestore();

  try {
    console.log("🔔 Writing USER notification for:", userId);

    await db
      .collection("userNotifications")
      .doc(userId)
      .collection("items")
      .add({
        category,
        title,
        message,
        orderId: orderId ?? null,
        read: false,
        createdAt: admin.firestore.FieldValue.serverTimestamp(),
      });

    console.log("✅ USER notification written successfully");
  } catch (error) {
    console.error("❌ USER notification failed:", error);
  }
}