import * as admin from "firebase-admin";
import { sendExpoPush } from "./sendExpoPush";

type DispatchPayload = {
  category: string;
  title: string;
  message: string;
  userId?: string;
  orderId?: string;
};

export async function dispatchAdminNotification({
  category,
  title,
  message,
  userId,
  orderId,
}: DispatchPayload) {
  const db = admin.firestore();

  // Load settings document (may or may not exist)
  const settingsSnap = await db
    .doc("adminSettings/notifications")
    .get();

  const categorySettings =
    settingsSnap.exists
      ? settingsSnap.data()?.[category]
      : null;

  // ✅ SAFE DEFAULTS (no silent failure)
  const enabled = categorySettings?.enabled ?? true;
  const ui = categorySettings?.ui ?? true;
  const push = categorySettings?.push ?? false;
  const slack = categorySettings?.slack ?? false;

  // 🔕 Notification disabled explicitly
  if (!enabled) return;

  // 🖥 UI notification (Firestore)
  if (ui) {
    await db.collection("adminNotifications").add({
      type: "admin",
      category,
      title,
      message,
      userId: userId ?? null,
      orderId: orderId ?? null,
      read: false,
      createdAt: admin.firestore.FieldValue.serverTimestamp(), // 🔑 REQUIRED
    });
  }

  // 🔔 Push notification (optional)
  if (push) {
    await sendExpoPush(title, message, userId ?? "admin");
  }

  // 💬 Slack (future)
  if (slack) {
    // sendSlackNotification(...)
  }

  // 🔊 Sound handled client-side
}
