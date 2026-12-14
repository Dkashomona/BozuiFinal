import fetch from "node-fetch";
import * as admin from "firebase-admin";

export async function sendExpoPush(title: string, body: string, userId: string) {
  const snap = await admin.firestore().collection("admin_devices").get();
  if (snap.empty) return;

  const messages = snap.docs.map((d) => ({
    to: d.data().expoPushToken,
    title,
    body,
    sound: "default",
  }));

  await fetch("https://exp.host/--/api/v2/push/send", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(messages),
  });
}
