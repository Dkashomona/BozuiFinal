// src/components/admin/AdminHeader.tsx
// Orange header used across the admin area: back button, title, notifications.
import { View, Text, Pressable, StyleSheet, Platform } from "react-native";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Icon } from "@/src/components/icons/Icon";
import { colors, spacing } from "@/src/theme";
import AdminNotificationBell from "./AdminNotificationBell";

type Props = {
  title: string;
  isDashboard?: boolean;
  right?: React.ReactNode;
};

export function goBackOrAdmin() {
  if (router.canGoBack()) router.back();
  else router.replace("/admin");
}

export default function AdminHeader({ title, isDashboard, right }: Props) {
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.header, { paddingTop: Math.max(insets.top, spacing.md) + spacing.sm }]}>
      {isDashboard ? null : (
      <View style={styles.side}>
        {(
          <Pressable onPress={goBackOrAdmin} style={styles.iconBtn} hitSlop={8} accessibilityRole="button" accessibilityLabel="Back">
            <Icon name="chevron-back" size={24} color={colors.onPrimary} />
          </Pressable>
        )}
      </View>
      )}

      <Text style={[styles.title, isDashboard && { textAlign: "left" }]} numberOfLines={1}>
        {title}
      </Text>

      <View style={[styles.side, { alignItems: "flex-end" }, isDashboard && { flexBasis: "auto" }]}>{right ?? <AdminNotificationBell />}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    backgroundColor: colors.primary,
    paddingBottom: spacing.md,
    paddingHorizontal: spacing.md,
    flexDirection: "row",
    alignItems: "center",
    ...(Platform.OS === "web" ? ({ position: "sticky", top: 0 } as any) : null),
    zIndex: 100,
  },
  side: { minWidth: 56, flexBasis: 96, flexShrink: 1, justifyContent: "center" },
  iconBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255,255,255,0.18)",
  },
  title: { flex: 1, color: colors.onPrimary, fontSize: 18, fontWeight: "700", textAlign: "center" },
});
