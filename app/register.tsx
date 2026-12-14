import { useState } from "react";
import { router, useLocalSearchParams } from "expo-router";
import { useTranslation } from "react-i18next";
import { useAuth } from "@/src/store/authStore";
import { AuthShell, safeRedirect } from "@/src/components/auth/AuthShell";
import { Button, TextField } from "@/src/components/ui";
import { authErrorMessage, EMAIL_RE, MIN_PASSWORD } from "@/src/utils/authErrors";
import { Text } from "react-native";
import { colors, spacing, type } from "@/src/theme";

type Errors = { name?: string; email?: string; password?: string; confirm?: string; form?: string };

export default function Register() {
  const { t } = useTranslation();
  const { register } = useAuth();
  const params = useLocalSearchParams();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [errors, setErrors] = useState<Errors>({});
  const [busy, setBusy] = useState(false);

  const tryRegister = async () => {
    const cleanName = name.trim();
    const cleanEmail = email.trim().toLowerCase();
    const next: Errors = {};
    if (cleanName.length < 2) next.name = t("auth.errors.nameRequired");
    if (!EMAIL_RE.test(cleanEmail)) next.email = t("auth.errors.emailInvalid");
    if (password.length < MIN_PASSWORD) next.password = t("auth.errors.passwordShort");
    else if (confirm !== password) next.confirm = t("auth.errors.passwordMismatch");
    setErrors(next);
    if (Object.keys(next).length) return;

    setBusy(true);
    try {
      await register(cleanEmail, password, cleanName.slice(0, 80));
      router.replace(safeRedirect(params.redirect) as any);
    } catch (err: any) {
      setErrors({ form: authErrorMessage(err, t) });
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell
      title={t("auth.createAccount")}
      subtitle={t("auth.registerSubtitle")}
      footer={
        <Button
          variant="ghost"
          title={t("auth.haveAccount")}
          onPress={() =>
            router.replace({ pathname: "/login", params: params.redirect ? { redirect: String(params.redirect) } : {} })
          }
        />
      }
    >
      <TextField
        label={t("auth.fullName")}
        value={name}
        onChangeText={setName}
        autoComplete="name"
        textContentType="name"
        maxLength={80}
        error={errors.name}
      />
      <TextField
        label={t("auth.email")}
        value={email}
        onChangeText={setEmail}
        autoCapitalize="none"
        autoComplete="email"
        keyboardType="email-address"
        textContentType="emailAddress"
        error={errors.email}
      />
      <TextField
        label={t("auth.password")}
        placeholder={t("auth.passwordHint")}
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        autoComplete="new-password"
        textContentType="newPassword"
        error={errors.password}
      />
      <TextField
        label={t("auth.confirmPassword")}
        value={confirm}
        onChangeText={setConfirm}
        secureTextEntry
        autoComplete="new-password"
        textContentType="newPassword"
        onSubmitEditing={tryRegister}
        error={errors.confirm ?? errors.form}
      />
      <Button title={t("auth.register")} onPress={tryRegister} loading={busy} style={{ marginTop: spacing.sm }} />
      <Text style={[type.caption, { textAlign: "center", marginTop: spacing.md }]}>
        {t("legal.agree")}{" "}
        <Text style={{ color: colors.primaryDark, fontWeight: "700" }} onPress={() => router.push("/privacy")}>
          {t("legal.privacy")}
        </Text>
      </Text>
    </AuthShell>
  );
}
