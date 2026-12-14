import "@/src/i18n"; // must run before any screen renders
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { Slot } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useEffect, useState } from "react";
import { Appearance, Platform } from "react-native";
import { DarkTheme, DefaultTheme, ThemeProvider } from "@react-navigation/native";
import { useFonts } from "expo-font";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useAuth } from "../src/store/authStore";
import { loadLanguagePreference } from "@/src/i18n";
import { colors, isDark, themePref } from "@/src/theme";
import { reloadAppAsync } from "expo";

// Navigation (headers, screen backgrounds) uses the same palette.
const navTheme = {
  ...(isDark ? DarkTheme : DefaultTheme),
  colors: {
    ...(isDark ? DarkTheme : DefaultTheme).colors,
    primary: colors.primary,
    background: colors.background,
    card: colors.surface,
    text: colors.ink,
    border: colors.border,
    notification: colors.primary,
  },
};

export default function RootLayout() {
  const { init } = useAuth();
  const [languageReady, setLanguageReady] = useState(false);
  // On the web the page is pre-rendered in light colours; render only in the
  // browser so a dark-mode visitor never gets mixed styles.
  const [mounted, setMounted] = useState(Platform.OS !== "web");

  useEffect(() => {
    setMounted(true);
    if (Platform.OS === "web" && typeof document !== "undefined") {
      document.documentElement.style.colorScheme = isDark ? "dark" : "light";
      document.body.style.backgroundColor = colors.background;
    }
  }, []);

  // "Auto" follows the phone / browser: reload when it switches mode.
  useEffect(() => {
    if (themePref !== "auto") return;
    if (Platform.OS === "web") {
      const mq = typeof window !== "undefined" ? window.matchMedia?.("(prefers-color-scheme: dark)") : null;
      if (!mq) return;
      const onChange = () => mq.matches !== isDark && window.location.reload();
      mq.addEventListener?.("change", onChange);
      return () => mq.removeEventListener?.("change", onChange);
    }
    const sub = Appearance.addChangeListener(({ colorScheme }) => {
      if ((colorScheme === "dark") !== isDark) reloadAppAsync("system theme changed").catch(() => {});
    });
    return () => sub.remove();
  }, []);

  // ✅ DO NOT rename the key
  const [fontsLoaded] = useFonts(Ionicons.font);

  useEffect(() => {
    init();
  }, [init]);

  // Apply the user's saved language (if they picked one); otherwise the
  // phone's language is already active from src/i18n.
  useEffect(() => {
    loadLanguagePreference().finally(() => setLanguageReady(true));
  }, []);

  if (!fontsLoaded || !languageReady || !mounted) {
    return null;
  }

  return (
    <ThemeProvider value={navTheme}>
      <GestureHandlerRootView style={{ flex: 1, backgroundColor: colors.background }}>
        <StatusBar style={isDark ? "light" : "dark"} />
        <Slot />
      </GestureHandlerRootView>
    </ThemeProvider>
  );
}
