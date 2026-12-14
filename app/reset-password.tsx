import { useState } from "react";
import { Text } from "react-native";
import { router } from "expo-router";
import { useTranslation } from "react-i18next";
import { useAuth } from "@/src/store/authStore";
import { AuthShell } from "@/src/components/auth/AuthShell";
import { Button, TextField } from "@/src/components/ui";
import { EMAIL_RE } from "@/src/utils/authErrors";
import { colors, spacing, type } from "@/src/theme";

export default function ResetPassword() {
  const { t } = useTranslation();
  const { resetPassword } = useAuth();
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    const cleanEmail = email.trim().toLowerCase();
    if (!EMAIL_RE.test(cleanEmail)) return setError(t("auth.errors.emailInvalid"));
    setError(null);
    setBusy(true);
    try {
      await resetPassword(cleanEmail);
    } catch {
      // Same message whether or not the account exists (prevents account discovery).
    } finally {
      setBusy(false);
      setSent(true);
    }
  };

  return (
    <AuthShell
      title={t("auth.resetTitle")}
      subtitle={t("auth.resetSubtitle")}
      footer={<Button variant="ghost" title={t("auth.login")} onPress={() => router.replace("/login")} />}
    >
      <TextField
        label={t("auth.email")}
        value={email}
        onChangeText={setEmail}
        autoCapitalize="none"
        autoComplete="email"
        keyboardType="email-address"
        onSubmitEditing={submit}
        error={error}
      />
      {sent ? (
        <Text style={[type.body, { color: colors.success, marginBottom: spacing.md }]}>{t("auth.resetSent")}</Text>
      ) : null}
      <Button title={t("auth.sendResetLink")} onPress={submit} loading={busy} />
    </AuthShell>
  );
}
