import React from "react";
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { colors, radius, spacing, type } from "@/src/theme";

/** Shared frame for login / register / reset screens. */
export function AuthShell({
  title,
  subtitle,
  children,
  footer,
}: {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  const insets = useSafeAreaInsets();
  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: colors.background }}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScrollView
        contentContainerStyle={[
          styles.scroll,
          { paddingTop: insets.top + spacing.xxl, paddingBottom: insets.bottom + spacing.xl },
        ]}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.inner}>
          <View style={styles.logo}>
            <Text style={styles.logoText}>B</Text>
          </View>
          <Text style={styles.brand}>Bozuishop</Text>

          <Text style={[type.display, styles.title]}>{title}</Text>
          {subtitle ? <Text style={[type.body, styles.subtitle]}>{subtitle}</Text> : null}

          <View style={styles.form}>{children}</View>

          {footer ? <View style={styles.footer}>{footer}</View> : null}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

/** Only allow redirects to known in-app routes (prevents open redirects). */
const SAFE_REDIRECTS: Record<string, string> = {
  checkout: "/checkout",
  cart: "/cart",
  profile: "/profile",
  wishlist: "/wishlist",
  notifications: "/notifications",
  admin: "/admin",
};
export function safeRedirect(param: unknown): string {
  const key = Array.isArray(param) ? param[0] : param;
  return (typeof key === "string" && SAFE_REDIRECTS[key]) || "/";
}

const styles = StyleSheet.create({
  scroll: { flexGrow: 1, justifyContent: "center", paddingHorizontal: spacing.xl },
  inner: { width: "100%", maxWidth: 420, alignSelf: "center" },
  logo: {
    width: 56,
    height: 56,
    borderRadius: radius.lg,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  logoText: { color: colors.onPrimary, fontSize: 28, fontWeight: "900" },
  brand: { ...type.label, marginTop: spacing.sm, color: colors.primary, letterSpacing: 0.5 },
  title: { marginTop: spacing.xl },
  subtitle: { color: colors.inkSoft, marginTop: spacing.xs },
  form: { marginTop: spacing.xl },
  footer: { marginTop: spacing.lg, alignItems: "center", gap: spacing.xs },
});
