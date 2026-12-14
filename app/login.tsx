import { useState } from "react";
import { router, useLocalSearchParams } from "expo-router";
import { useTranslation } from "react-i18next";
import { useAuth } from "@/src/store/authStore";
import { AuthShell, safeRedirect } from "@/src/components/auth/AuthShell";
import { Button, TextField } from "@/src/components/ui";
import { authErrorMessage, EMAIL_RE } from "@/src/utils/authErrors";
import { spacing } from "@/src/theme";

export default function Login() {
  const { t } = useTranslation();
  const { login } = useAuth();
  const params = useLocalSearchParams();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const tryLogin = async () => {
    const cleanEmail = email.trim().toLowerCase();
    if (!EMAIL_RE.test(cleanEmail)) return setError(t("auth.errors.emailInvalid"));
    if (!password) return setError(t("auth.errors.invalidCredentials"));

    setError(null);
    setBusy(true);
    try {
      await login(cleanEmail, password);
      router.replace(safeRedirect(params.redirect) as any);
    } catch (err: any) {
      setError(authErrorMessage(err, t));
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell
      title={t("auth.welcomeBack")}
      subtitle={t("auth.loginSubtitle")}
      footer={
        <>
          <Button variant="ghost" title={t("auth.forgotPassword")} onPress={() => router.push("/reset-password")} />
          <Button
            variant="ghost"
            title={t("auth.noAccount")}
            onPress={() =>
              router.push({ pathname: "/register", params: params.redirect ? { redirect: String(params.redirect) } : {} })
            }
          />
          <Button variant="ghost" title={t("auth.continueAsGuest")} onPress={() => router.replace("/")} style={{ opacity: 0.8 }} />
        </>
      }
    >
      <TextField
        label={t("auth.email")}
        value={email}
        onChangeText={setEmail}
        autoCapitalize="none"
        autoComplete="email"
        keyboardType="email-address"
        textContentType="emailAddress"
        returnKeyType="next"
      />
      <TextField
        label={t("auth.password")}
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        autoComplete="password"
        textContentType="password"
        returnKeyType="go"
        onSubmitEditing={tryLogin}
        error={error}
      />
      <Button title={t("auth.login")} onPress={tryLogin} loading={busy} style={{ marginTop: spacing.sm }} />
    </AuthShell>
  );
}

