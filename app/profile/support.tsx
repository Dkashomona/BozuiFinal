import { View, Text, StyleSheet, Linking } from "react-native";
import { router } from "expo-router";
import { useTranslation } from "react-i18next";
import { useAdminWhatsApp } from "@/src/hooks/useAdminWhatsApp";
import { openWhatsApp } from "@/src/utils/openWhatsApp";
import { Card, ListRow, ScreenHeader } from "@/src/components/ui";
import { colors, spacing, type, webColumn } from "@/src/theme";

const SUPPORT_EMAIL = "support@bozuishop.com";

export default function SupportScreen() {
  const { t } = useTranslation();
  const { number } = useAdminWhatsApp();

  return (
    <View style={styles.page}>
      <ScreenHeader title={t("support.title")} />
      <View style={{ padding: spacing.lg }}>
        <Text style={[type.body, { color: colors.inkSoft, marginBottom: spacing.lg }]}>{t("support.subtitle")}</Text>
        <Card style={{ padding: 0, overflow: "hidden" }}>
          {number ? (
            <ListRow
              icon="logo-whatsapp"
              label={t("support.whatsapp")}
              onPress={() => openWhatsApp(number.replace(/[^0-9]/g, ""), t("support.whatsappMessage"))}
            />
          ) : null}
          <ListRow icon="mail-outline" label={t("support.email")} value={SUPPORT_EMAIL} onPress={() => Linking.openURL(`mailto:${SUPPORT_EMAIL}`)} />
          <ListRow icon="help-circle-outline" label={t("support.faq")} onPress={() => router.push("/profile/faq")} />
        </Card>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  page: {
    ...webColumn(), flex: 1, backgroundColor: colors.background },
});
