/* ==========================================================
   ADMIN — SAMPLE CATALOG
   One tap clears the old test data and loads a clean sample
   shop (5 categories, 12 products, 1 promotion) for App Store
   review. Work happens in the `adminSampleCatalog` function.
========================================================== */
import { useState } from "react";
import { Alert, Platform, ScrollView, StyleSheet, Text, View } from "react-native";
import { httpsCallable } from "firebase/functions";
import { functions } from "@/src/services/firebase";
import { Button } from "@/src/components/ui";
import { Icon } from "@/src/components/icons/Icon";
import { colors, radius, spacing, type } from "@/src/theme";
import { tr } from "@/src/i18n/phrases";

function confirm(title: string, body: string): Promise<boolean> {
  if (Platform.OS === "web") return Promise.resolve(window.confirm(`${title}\n\n${body}`));
  return new Promise((res) =>
    Alert.alert(title, body, [
      { text: tr("Cancel"), style: "cancel", onPress: () => res(false) },
      { text: tr("Continue"), style: "destructive", onPress: () => res(true) },
    ])
  );
}

export default function SampleCatalog() {
  const [busy, setBusy] = useState<"install" | "remove" | null>(null);
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);

  async function run(action: "install" | "remove") {
    const ok =
      action === "install"
        ? await confirm(
            tr("Load the sample catalog?"),
            tr("This deletes the old test products, categories and promotions, then adds 5 categories, 12 products and a promotion banner. It takes about a minute.")
          )
        : await confirm(tr("Remove the sample catalog?"), tr("This deletes the sample products, categories and promotion. Your own products are kept."));
    if (!ok) return;
    setBusy(action);
    setResult(null);
    try {
      const fn = httpsCallable(functions, "adminSampleCatalog", { timeout: 300000 });
      const res: any = await fn({ action });
      setResult({
        ok: true,
        text:
          action === "install"
            ? tr("Done. The shop now shows 12 sample products. Open the home screen to see them.")
            : `${tr("Removed")}: ${res.data?.removed ?? 0}`,
      });
    } catch (e: any) {
      setResult({ ok: false, text: e?.message || tr("Something went wrong") });
    } finally {
      setBusy(null);
    }
  }

  return (
    <ScrollView style={styles.page} contentContainerStyle={styles.content}>
      <View style={styles.card}>
        <View style={styles.iconWrap}>
          <Icon name="albums-outline" size={26} color={colors.primary} />
        </View>
        <Text style={type.heading}>{tr("Sample catalog")}</Text>
        <Text style={[type.body, styles.muted]}>
          {tr("Fills the shop with clean sample products and photos so the app looks complete, for example for App Store review. Replace them with your real products whenever you are ready.")}
        </Text>

        <View style={styles.list}>
          {[
            tr("Deletes the old test products, categories and promotions"),
            tr("Adds 5 categories: Femme, Homme, Chaussures, Sacs & accessoires, Beauté"),
            tr("Adds 12 products with photos, sizes, prices and stock"),
            tr("Adds a \"Nouvelle collection\" banner with 10% off 3 products"),
          ].map((line) => (
            <View key={line} style={styles.row}>
              <Icon name="checkmark-circle" size={18} color={colors.success} />
              <Text style={[type.body, { flex: 1 }]}>{line}</Text>
            </View>
          ))}
        </View>

        <Button title={tr("Load sample catalog")} icon="download-outline" loading={busy === "install"} disabled={!!busy} onPress={() => run("install")} />
        <Button title={tr("Remove sample catalog")} variant="danger" loading={busy === "remove"} disabled={!!busy} onPress={() => run("remove")} />

        {result ? (
          <View style={[styles.result, { backgroundColor: result.ok ? colors.successSoft : colors.dangerSoft }]}>
            <Text style={[type.body, { color: result.ok ? colors.success : colors.danger, fontWeight: "700" }]}>{result.text}</Text>
          </View>
        ) : null}

        <Text style={type.caption}>{tr("Photos: Unsplash (free licence).")}</Text>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.background },
  content: { width: "100%", maxWidth: 640, alignSelf: "center", padding: spacing.lg },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
    gap: spacing.md,
  },
  iconWrap: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: colors.primarySoft,
    alignItems: "center",
    justifyContent: "center",
  },
  muted: { color: colors.inkSoft },
  list: { gap: spacing.sm, marginVertical: spacing.sm },
  row: { flexDirection: "row", gap: spacing.sm, alignItems: "flex-start" },
  result: { padding: spacing.md, borderRadius: radius.md },
});
