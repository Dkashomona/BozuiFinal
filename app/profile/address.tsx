import { useState } from "react";
import { ScrollView, StyleSheet, Text, View, KeyboardAvoidingView, Platform } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { useTranslation } from "react-i18next";
import { useAuth, Address } from "@/src/store/authStore";
import { Button, ScreenHeader, TextField } from "@/src/components/ui";
import { colors, spacing, type, webColumn } from "@/src/theme";
import { ADDRESS_LIMITS, PHONE_RE } from "@/src/utils/address";

type Field = keyof typeof ADDRESS_LIMITS;
const REQUIRED: Field[] = ["fullname", "phone", "street", "city", "country"];

export default function AddressScreen() {
  const { t } = useTranslation();
  const params = useLocalSearchParams();
  const { uid, currentUser, updateUserProfile } = useAuth();
  const existing = currentUser?.address && typeof currentUser.address === "object" ? currentUser.address : {};

  const [form, setForm] = useState<Record<Field, string>>({
    fullname: existing.fullname ?? currentUser?.displayName ?? "",
    phone: existing.phone ?? "",
    street: existing.street ?? (typeof currentUser?.address === "string" ? currentUser.address : ""),
    city: existing.city ?? "",
    state: existing.state ?? "",
    zip: existing.zip ?? "",
    country: existing.country ?? "",
  });
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);

  const set = (k: Field) => (v: string) => {
    setForm((f) => ({ ...f, [k]: v.slice(0, ADDRESS_LIMITS[k]) }));
    setSaved(false);
  };

  const save = async () => {
    if (!uid) return router.push("/login");
    const clean = Object.fromEntries(Object.entries(form).map(([k, v]) => [k, v.trim()])) as Record<Field, string>;
    const next: Partial<Record<Field, string>> = {};
    for (const k of REQUIRED) if (!clean[k]) next[k] = t("address.required");
    if (clean.phone && !PHONE_RE.test(clean.phone)) next.phone = t("address.phoneInvalid");
    setErrors(next);
    if (Object.keys(next).length) return;

    setBusy(true);
    try {
      const address: Address = {
        fullname: clean.fullname,
        phone: clean.phone,
        street: clean.street,
        city: clean.city,
        country: clean.country,
        ...(clean.state ? { state: clean.state } : {}),
        ...(clean.zip ? { zip: clean.zip } : {}),
      };
      await updateUserProfile({ address });
      if (params.next === "checkout") router.replace("/checkout");
      else setSaved(true);
    } catch (err) {
      console.error("Save address failed:", err);
      setErrors({ fullname: t("common.tryAgain") });
    } finally {
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView style={styles.page} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <ScreenHeader title={t("address.title")} />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <TextField label={t("address.fullName")} value={form.fullname} onChangeText={set("fullname")} autoComplete="name" error={errors.fullname} />
        <TextField label={t("address.phone")} value={form.phone} onChangeText={set("phone")} keyboardType="phone-pad" autoComplete="tel" error={errors.phone} />
        <TextField label={t("address.street")} value={form.street} onChangeText={set("street")} autoComplete="street-address" error={errors.street} />
        <View style={styles.twoCol}>
          <View style={{ flex: 1 }}>
            <TextField label={t("address.city")} value={form.city} onChangeText={set("city")} error={errors.city} />
          </View>
          <View style={{ flex: 1 }}>
            <TextField label={t("address.zip")} value={form.zip} onChangeText={set("zip")} autoComplete="postal-code" />
          </View>
        </View>
        <TextField label={t("address.state")} value={form.state} onChangeText={set("state")} />
        <TextField label={t("address.country")} value={form.country} onChangeText={set("country")} autoComplete="country" error={errors.country} />

        {saved ? <Text style={[type.body, { color: colors.success, marginBottom: spacing.md }]}>{t("address.saved")}</Text> : null}
        <Button title={t("address.save")} onPress={save} loading={busy} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  page: {
    ...webColumn(), flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.lg, paddingBottom: spacing.xxl },
  twoCol: { flexDirection: "row", gap: spacing.md },
});
