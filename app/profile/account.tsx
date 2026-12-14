import { useState } from "react";
import { View, Text, StyleSheet, ScrollView, Platform, Alert } from "react-native";
import { httpsCallable } from "firebase/functions";
import { functions } from "@/src/services/firebase";
import { router } from "expo-router";
import { useTranslation } from "react-i18next";
import { useAuth } from "@/src/store/authStore";
import { Button, Card, ScreenHeader, TextField } from "@/src/components/ui";
import { colors, spacing, type, webColumn } from "@/src/theme";

export default function AccountSettings() {
  const { t } = useTranslation();
  const { currentUser, logout, updateUserProfile, resetPassword } = useAuth();
  const [name, setName] = useState<string>(currentUser?.name || currentUser?.displayName || "");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  if (!currentUser) {
    router.replace("/login");
    return null;
  }

  const saveName = async () => {
    const clean = name.trim();
    if (clean.length < 2) return setError(t("auth.errors.nameRequired"));
    setError(null);
    setBusy(true);
    try {
      await updateUserProfile({ name: clean });
      setMessage(t("account.nameSaved"));
    } catch {
      setError(t("common.tryAgain"));
    } finally {
      setBusy(false);
    }
  };

  const changePassword = async () => {
    try {
      await resetPassword(currentUser.email);
    } catch {
      // ignore — same message either way
    }
    setMessage(t("account.passwordEmailSent", { email: currentUser.email }));
  };

  const reallyDelete = async () => {
    setDeleting(true);
    setDeleteError(null);
    try {
      await httpsCallable(functions, "deleteMyAccount")({});
      try {
        await logout();
      } catch {
        /* the account is already gone */
      }
      if (Platform.OS === "web") window.alert(t("account.deleted"));
      else Alert.alert(t("account.deleted"));
      router.replace("/");
    } catch (e: any) {
      setDeleteError(String(e?.code ?? "").includes("failed-precondition") ? t("account.deleteStaff") : t("account.deleteFailed"));
    } finally {
      setDeleting(false);
    }
  };

  const confirmDelete = () => {
    if (Platform.OS === "web") {
      if (window.confirm(t("account.deleteConfirm"))) reallyDelete();
      return;
    }
    Alert.alert(t("account.dangerZone"), t("account.deleteConfirm"), [
      { text: t("common.cancel"), style: "cancel" },
      { text: t("account.deleteButton"), style: "destructive", onPress: reallyDelete },
    ]);
  };

  return (
    <View style={styles.page}>
      <ScreenHeader title={t("account.title")} />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Card>
          <TextField label={t("account.name")} value={name} onChangeText={setName} maxLength={80} error={error} />
          <TextField label={t("account.email")} value={currentUser.email ?? ""} editable={false} />
          <Button title={t("account.saveName")} onPress={saveName} loading={busy} />
        </Card>

        {message ? <Text style={[type.body, styles.msg]}>{message}</Text> : null}

        <Button title={t("account.changePassword")} variant="secondary" icon="lock-closed-outline" onPress={changePassword} style={{ marginTop: spacing.lg }} />
        <Button
          title={t("profile.logout")}
          variant="danger"
          icon="log-out-outline"
          onPress={async () => {
            await logout();
            router.replace("/");
          }}
          style={{ marginTop: spacing.md }}
        />

        <View style={styles.danger}>
          <Text style={[type.heading, { color: colors.danger }]}>{t("account.dangerZone")}</Text>
          <Text style={[type.caption, { marginTop: 4, marginBottom: spacing.md }]}>{t("account.deleteHint")}</Text>
          <Button title={t("account.deleteButton")} variant="danger" icon="trash-outline" onPress={confirmDelete} loading={deleting} />
          {deleteError ? <Text style={[type.body, { color: colors.danger, marginTop: spacing.sm }]}>{deleteError}</Text> : null}
        </View>
        <Text style={[type.caption, styles.privacy]} onPress={() => router.push("/privacy")}>
          {t("profile.privacy")}
        </Text>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  page: {
    ...webColumn(), flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.lg },
  msg: { color: colors.success, marginTop: spacing.md },
  danger: {
    marginTop: spacing.xxl,
    padding: spacing.lg,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.dangerSoft,
    backgroundColor: colors.surface,
  },
  privacy: { textAlign: "center", marginTop: spacing.lg, textDecorationLine: "underline" },
});
