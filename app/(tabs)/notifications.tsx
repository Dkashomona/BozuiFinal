import { useEffect, useState } from "react";
import { View, Text, StyleSheet, ScrollView, Pressable, ActivityIndicator } from "react-native";
import { collection, onSnapshot, orderBy, query, doc, updateDoc, limit } from "firebase/firestore";
import { router } from "expo-router";
import { useTranslation } from "react-i18next";
import { useAuth } from "@/src/store/authStore";
import { db } from "@/src/services/firebase";
import { EmptyState, ScreenHeader } from "@/src/components/ui";
import { Icon } from "@/src/components/icons/Icon";
import { colors, radius, shadow, spacing, type, webColumn } from "@/src/theme";
import { formatDate } from "@/src/utils/format";

type UserNotification = {
  id: string;
  title: string;
  message: string;
  category: string;
  read: boolean;
  createdAt?: any;
  orderId?: string;
};

export default function UserNotifications() {
  const { t } = useTranslation();
  const { uid, loading: authLoading } = useAuth();
  const [notifications, setNotifications] = useState<UserNotification[]>([]);
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");

  useEffect(() => {
    if (!uid) return;
    setState("loading");
    const q = query(collection(db, `userNotifications/${uid}/items`), orderBy("createdAt", "desc"), limit(100));
    return onSnapshot(
      q,
      (snap) => {
        setNotifications(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<UserNotification, "id">) })));
        setState("ready");
      },
      (err) => {
        // Never leave the spinner running forever.
        console.warn("notifications:", err?.message);
        setState("error");
      }
    );
  }, [uid]);

  function open(n: UserNotification) {
    if (uid && !n.read) {
      updateDoc(doc(db, `userNotifications/${uid}/items/${n.id}`), { read: true }).catch(() => {});
    }
    if (n.orderId) router.push(`/order/${n.orderId}` as any);
  }

  let body: React.ReactNode;
  if (authLoading || (uid && state === "loading")) {
    body = (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  } else if (!uid) {
    body = (
      <EmptyState
        icon="notifications-outline"
        title={t("profile.signInTitle")}
        message={t("notificationsTab.signIn")}
        actionLabel={t("common.signIn")}
        onAction={() => router.push({ pathname: "/login", params: { redirect: "notifications" } })}
      />
    );
  } else if (state === "error") {
    body = <EmptyState icon="cloud-offline-outline" title={t("common.error")} message={t("common.tryAgain")} />;
  } else if (notifications.length === 0) {
    body = <EmptyState icon="notifications-outline" title={t("notificationsTab.empty")} />;
  } else {
    body = (
      <ScrollView contentContainerStyle={styles.list}>
        {notifications.map((n) => (
          <Pressable key={n.id} onPress={() => open(n)} style={[styles.card, !n.read && styles.unread]}>
            <View style={[styles.dot, { backgroundColor: n.read ? colors.border : colors.primary }]} />
            <View style={{ flex: 1 }}>
              <Text style={n.read ? type.body : type.bodyStrong}>{n.title}</Text>
              {n.message ? <Text style={[type.body, { color: colors.inkSoft }]}>{n.message}</Text> : null}
              {n.createdAt ? <Text style={type.caption}>{formatDate(n.createdAt, true)}</Text> : null}
            </View>
            {n.orderId ? <Icon name="chevron-forward" size={18} color={colors.muted} /> : null}
          </Pressable>
        ))}
      </ScrollView>
    );
  }

  return (
    <View style={styles.page}>
      <ScreenHeader title={t("tabs.notifications")} showBack={false} />
      {body}
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.background, ...webColumn() },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  list: { padding: spacing.lg, gap: spacing.md },
  card: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    backgroundColor: colors.surface,
    padding: spacing.lg,
    borderRadius: radius.md,
    ...shadow,
  },
  unread: { borderLeftWidth: 3, borderLeftColor: colors.primary },
  dot: { width: 10, height: 10, borderRadius: radius.pill },
});
