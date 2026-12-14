import * as Notifications from "expo-notifications";
import { Platform } from "react-native";
import { db } from "@/src/services/firebase";
import { doc, setDoc } from "firebase/firestore";

export async function registerAdminPush(uid: string) {
  if (Platform.OS === "web") return;

  const { status } = await Notifications.requestPermissionsAsync();
  if (status !== "granted") return;

  const token = (await Notifications.getExpoPushTokenAsync()).data;

  await setDoc(
    doc(db, "admin_devices", uid),
    { expoPushToken: token },
    { merge: true }
  );
}
