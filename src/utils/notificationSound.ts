import { Platform } from "react-native";

/** Short "ding" for new admin notifications (phones only). */
export async function playNotificationSound() {
  if (Platform.OS === "web") return;

  try {
    const { createAudioPlayer } = await import("expo-audio");
    const player = createAudioPlayer(require("../assets/sounds/notification.wav"));
    player.play();
    // Free the player once the sound has finished.
    setTimeout(() => player.remove(), 5000);
  } catch (err) {
    console.warn("Notification sound failed:", err);
  }
}
