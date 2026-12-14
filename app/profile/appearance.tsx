/* Light / dark mode setting. Changing it reloads the app. */
import { useState } from "react";
import { View, Text, StyleSheet, Pressable } from "react-native";
import { useTranslation } from "react-i18next";
import { Card, ScreenHeader } from "@/src/components/ui";
import { Icon } from "@/src/components/icons/Icon";
import { colors, spacing, type, webColumn, themePref, setThemePref, type ThemePref } from "@/src/theme";

export default function AppearanceScreen() {
  const { t } = useTranslation();
  const [pref, setPref] = useState<ThemePref>(themePref);

  const options: { key: ThemePref; icon: string; label: string; hint?: string }[] = [
    { key: "auto", icon: "phone-portrait-outline", label: t("appearance.auto"), hint: t("appearance.autoHint") },
    { key: "light", icon: "sunny-outline", label: t("appearance.light") },
    { key: "dark", icon: "moon-outline", label: t("appearance.dark") },
  ];

  const choose = (p: ThemePref) => {
    if (p === pref) return;
    setPref(p);
    setThemePref(p);
  };

  return (
    <View style={styles.page}>
      <ScreenHeader title={t("appearance.title")} />
      <View style={{ padding: spacing.lg }}>
        <Card style={{ padding: 0, overflow: "hidden" }}>
          {options.map((o, idx) => {
            const selected = pref === o.key;
            return (
              <Pressable
                key={o.key}
                accessibilityRole="radio"
                accessibilityState={{ selected }}
                onPress={() => choose(o.key)}
                style={({ pressed }) => [styles.row, idx > 0 && styles.border, pressed && { backgroundColor: colors.background }]}
              >
                <View style={styles.icon}>
                  <Icon name={o.icon} size={18} color={colors.primary} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={type.bodyStrong}>{o.label}</Text>
                  {o.hint ? <Text style={type.caption}>{o.hint}</Text> : null}
                </View>
                {selected ? <Icon name="checkmark" size={20} color={colors.primary} /> : null}
              </Pressable>
            );
          })}
        </Card>
        <Text style={[type.caption, { marginTop: spacing.md }]}>{t("appearance.note")}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { ...webColumn(), flex: 1, backgroundColor: colors.background },
  row: { flexDirection: "row", alignItems: "center", gap: spacing.md, padding: spacing.lg },
  border: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  icon: { width: 34, height: 34, borderRadius: 17, backgroundColor: colors.primarySoft, alignItems: "center", justifyContent: "center" },
});
