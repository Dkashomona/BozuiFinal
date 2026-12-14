import { useEffect, useState } from "react";
import { View, Text, StyleSheet, Pressable } from "react-native";
import { useTranslation } from "react-i18next";
import {
  SUPPORTED_LANGUAGES,
  AppLanguage,
  LanguagePreference,
  getDeviceLanguage,
  getLanguagePreference,
  setLanguagePreference,
} from "@/src/i18n";
import { Card, ScreenHeader } from "@/src/components/ui";
import { Icon } from "@/src/components/icons/Icon";
import { colors, spacing, type, webColumn } from "@/src/theme";

export default function LanguageScreen() {
  const { t } = useTranslation();
  const [pref, setPref] = useState<LanguagePreference>("system");

  useEffect(() => {
    getLanguagePreference().then(setPref);
  }, []);

  const choose = async (p: LanguagePreference) => {
    setPref(p);
    await setLanguagePreference(p);
  };

  const device = SUPPORTED_LANGUAGES[getDeviceLanguage()].nativeLabel;
  const options: { key: LanguagePreference; label: string; hint?: string }[] = [
    { key: "system", label: t("language.system"), hint: t("language.systemHint", { language: device }) },
    ...(Object.keys(SUPPORTED_LANGUAGES) as AppLanguage[]).map((code) => ({
      key: code,
      label: SUPPORTED_LANGUAGES[code].nativeLabel,
    })),
  ];

  return (
    <View style={styles.page}>
      <ScreenHeader title={t("language.title")} />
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
                <View style={{ flex: 1 }}>
                  <Text style={type.bodyStrong}>{o.label}</Text>
                  {o.hint ? <Text style={type.caption}>{o.hint}</Text> : null}
                </View>
                {selected ? <Icon name="checkmark" size={20} color={colors.primary} /> : null}
              </Pressable>
            );
          })}
        </Card>
        <Text style={[type.caption, { marginTop: spacing.md }]}>{t("language.note")}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  page: {
    ...webColumn(), flex: 1, backgroundColor: colors.background },
  row: { flexDirection: "row", alignItems: "center", padding: spacing.lg, backgroundColor: colors.surface },
  border: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
});
