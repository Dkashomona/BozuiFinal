import { Platform, Text } from "react-native";
import React from "react";

/* --------------------------------------------------
   ICON NAMES
   Any Ionicons name works on native. The ones listed
   here also have a web fallback (emoji, no font needed).
-------------------------------------------------- */
const WEB_ICONS = {
  home: "🏠",
  "home-outline": "🏠",
  cart: "🛒",
  "cart-outline": "🛒",
  heart: "❤️",
  "heart-outline": "🤍",
  person: "👤",
  "person-outline": "👤",
  location: "📍",
  "location-outline": "📍",
  search: "🔍",
  "options-outline": "≡",
  "swap-vertical-outline": "⇅",
  "chevron-back": "‹",
  "chevron-forward": "›",
  notifications: "🔔",
  "notifications-outline": "🔔",
  "sparkles-outline": "✨",
  "receipt-outline": "🧾",
  "cube-outline": "📦",
  "language-outline": "🌐",
  "help-circle-outline": "❓",
  "log-out-outline": "⎋",
  "lock-closed-outline": "🔒",
  "mail-outline": "✉️",
  "logo-whatsapp": "💬",
  "trash-outline": "🗑",
  "shield-checkmark-outline": "🛡",
  "card-outline": "💳",
  "create-outline": "✏️",
  "settings-outline": "⚙️",
  "bag-handle-outline": "🛍",
  "checkmark-circle": "✅",
  checkmark: "✓",
  "time-outline": "⏱",
  "close-circle-outline": "✖",
  "grid-outline": "▦",
} as const;

export type IconName = keyof typeof WEB_ICONS;

type Props = {
  name: IconName | (string & {});
  size?: number;
  color?: string;
};

/* --------------------------------------------------
   LOAD IONICONS (NATIVE ONLY)
-------------------------------------------------- */
// The Ionicons font is loaded in app/_layout.tsx (useFonts), so the real
// icons work on the web too. Set USE_EMOJI_ON_WEB to true to go back to emoji.
const USE_EMOJI_ON_WEB = false;
const Ionicons: any = require("@expo/vector-icons/Ionicons").default;

/* --------------------------------------------------
   ICON COMPONENT
-------------------------------------------------- */
export function Icon({ name, size = 20, color = "#000" }: Props) {
  // 🌐 WEB — emoji fallback (no fonts, no crashes)
  if (Platform.OS === "web" && USE_EMOJI_ON_WEB) {
    return (
      <Text
        style={{
          fontSize: size,
          color,
          lineHeight: size + 2,
          textAlign: "center",
        }}
      >
        {(WEB_ICONS as Record<string, string>)[name] ?? "•"}
      </Text>
    );
  }

  // 📱 NATIVE — Ionicons
  return <Ionicons name={name} size={size} color={color} />;
}
