import { View, Text, StyleSheet, ScrollView } from "react-native";
import { useTranslation } from "react-i18next";
import { Card, ScreenHeader } from "@/src/components/ui";
import { colors, spacing, type, webColumn } from "@/src/theme";

const QUESTIONS = [1, 2, 3, 4] as const;

export default function FAQScreen() {
  const { t } = useTranslation();
  return (
    <View style={styles.page}>
      <ScreenHeader title={t("faq.title")} />
      <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: spacing.md }}>
        {QUESTIONS.map((n) => (
          <Card key={n}>
            <Text style={type.heading}>{t(`faq.q${n}`)}</Text>
            <Text style={[type.body, { color: colors.inkSoft, marginTop: spacing.xs }]}>{t(`faq.a${n}`)}</Text>
          </Card>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  page: {
    ...webColumn(), flex: 1, backgroundColor: colors.background },
});
