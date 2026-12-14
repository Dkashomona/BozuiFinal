/* ==========================================================
   LIGHT / DARK MODE
   The palette is chosen once when the app starts (styles are
   created at load time), from the saved preference or, on
   "auto", from the phone / browser setting. Changing the
   preference reloads the app so every screen picks it up.
========================================================== */
import { Appearance, Platform } from "react-native";
import { reloadAppAsync } from "expo";
import { readThemePref, writeThemePref } from "./prefStore";

export type ThemePref = "auto" | "light" | "dark";

function systemScheme(): "light" | "dark" {
  if (Platform.OS === "web") {
    try {
      return typeof window !== "undefined" && window.matchMedia?.("(prefers-color-scheme: dark)").matches ? "dark" : "light";
    } catch {
      return "light";
    }
  }
  return Appearance.getColorScheme() === "dark" ? "dark" : "light";
}

const saved = readThemePref();
export const themePref: ThemePref = saved === "light" || saved === "dark" ? saved : "auto";
export const isDark = themePref === "dark" || (themePref === "auto" && systemScheme() === "dark");

export async function setThemePref(pref: ThemePref) {
  writeThemePref(pref);
  if (Platform.OS === "web") {
    window.location.reload();
    return;
  }
  try {
    await reloadAppAsync("theme changed");
  } catch {
    /* applied on next launch */
  }
}
