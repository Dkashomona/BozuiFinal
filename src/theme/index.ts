/* ==========================================================
   BOZUISHOP DESIGN TOKENS
   One place for colours, spacing, radius and type, so every
   screen looks like the same product. Use these instead of
   hard-coded hex values in new code.
========================================================== */
import { Platform } from "react-native";

import { isDark } from "./scheme";

export { isDark, themePref, setThemePref, type ThemePref } from "./scheme";

const LIGHT = {
  // Brand
  primary: "#E67E22",
  primaryDark: "#C8641A",
  primarySoft: "#FDF1E6",
  onPrimary: "#FFFFFF",

  // Neutrals
  ink: "#16181D", // main text
  inkSoft: "#4A4F59", // secondary text
  muted: "#8A8F98", // hints, captions
  border: "#E6E8EC",
  surface: "#FFFFFF", // cards
  background: "#F6F7F9", // screens
  overlay: "rgba(22,24,29,0.45)",
  /** strong fill for selected chips/tabs, and the text on it */
  inverse: "#16181D",
  onInverse: "#FFFFFF",

  // Status
  success: "#1E9E5A",
  successSoft: "#E7F6EE",
  warning: "#B7791F",
  warningSoft: "#FFF6E0",
  danger: "#D64545",
  dangerSoft: "#FDECEC",
  info: "#2F6FDE",
  infoSoft: "#EAF1FD",
};

const DARK: typeof LIGHT = {
  primary: "#F08A2E",
  primaryDark: "#F6A55C", // used for accent text, so lighter in dark mode
  primarySoft: "#3A2615",
  onPrimary: "#FFFFFF",

  ink: "#F2F3F5",
  inkSoft: "#BCC1CA",
  muted: "#8B919B",
  border: "#2A2E36",
  surface: "#17191E",
  background: "#0E0F12",
  overlay: "rgba(0,0,0,0.6)",
  inverse: "#F2F3F5",
  onInverse: "#0E0F12",

  success: "#3CC57E",
  successSoft: "#0F2E1E",
  warning: "#E3A63E",
  warningSoft: "#33270E",
  danger: "#F06A6A",
  dangerSoft: "#3A1717",
  info: "#6B9BF2",
  infoSoft: "#15233F",
};

export const colors = isDark ? DARK : LIGHT;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
} as const;

export const radius = {
  sm: 8,
  md: 12,
  lg: 16,
  pill: 999,
} as const;

export const type = {
  display: { fontSize: 28, fontWeight: "800" as const, color: colors.ink, letterSpacing: -0.3 },
  title: { fontSize: 22, fontWeight: "700" as const, color: colors.ink },
  heading: { fontSize: 17, fontWeight: "700" as const, color: colors.ink },
  body: { fontSize: 15, fontWeight: "400" as const, color: colors.ink, lineHeight: 21 },
  bodyStrong: { fontSize: 15, fontWeight: "600" as const, color: colors.ink },
  caption: { fontSize: 13, fontWeight: "400" as const, color: colors.muted },
  label: { fontSize: 13, fontWeight: "600" as const, color: colors.inkSoft },
} as const;

export const shadow = Platform.select({
  web: { boxShadow: isDark ? "0 4px 16px rgba(0,0,0,0.4)" : "0 4px 16px rgba(22,24,29,0.06)" } as any,
  default: {
    shadowColor: "#000",
    shadowOpacity: isDark ? 0.3 : 0.06,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 3 },
    elevation: 2,
  },
});

/** Map an order status to badge colours. */
export function statusColors(status?: string) {
  switch ((status || "").toLowerCase()) {
    case "paid":
    case "delivered":
    case "refunded":
      return { bg: colors.successSoft, fg: colors.success };
    case "shipped":
    case "processing":
      return { bg: colors.infoSoft, fg: colors.info };
    case "cancelled":
    case "failed":
      return { bg: colors.dangerSoft, fg: colors.danger };
    default:
      return { bg: colors.warningSoft, fg: colors.warning };
  }
}

/**
 * On the web (desktop browsers) keep screens in a centred column instead of
 * stretching across the whole window. No effect on phones.
 */
export function webColumn(maxWidth = 760) {
  return Platform.OS === "web"
    ? ({ width: "100%", maxWidth, alignSelf: "center" } as const)
    : ({} as const);
}

export const theme = { colors, spacing, radius, type, shadow, webColumn };
export default theme;
