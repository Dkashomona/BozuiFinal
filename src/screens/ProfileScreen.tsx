import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Image,
  Pressable,
} from "react-native";
import { router } from "expo-router";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  collection,
  query,
  where,
  getDocs,
  orderBy,
  limit,
} from "firebase/firestore";
import { useAuth } from "@/src/store/authStore";
import { db } from "@/src/services/firebase";
import { SUPPORTED_LANGUAGES, AppLanguage } from "@/src/i18n";
import {
  Card,
  EmptyState,
  ListRow,
  ScreenHeader,
  StatusBadge,
} from "@/src/components/ui";
import { Icon } from "@/src/components/icons/Icon";
import { colors, radius, spacing, type, webColumn, isDark, themePref } from "@/src/theme";
import { formatDate, formatPrice } from "@/src/utils/format";

/** Profile dashboard. Rendered by the Profile tab and by /profile. */
export default function ProfileScreen({
  standalone = false,
}: {
  standalone?: boolean;
}) {
  const { t, i18n } = useTranslation();
  const insets = useSafeAreaInsets();
  const { currentUser, logout, role } = useAuth();
  const [orders, setOrders] = useState<any[]>([]);

  useEffect(() => {
    if (!currentUser?.uid) return;
    const q = query(
      collection(db, "orders"),
      where("uid", "==", currentUser.uid),
      orderBy("createdAt", "desc"),
      limit(3)
    );
    getDocs(q)
      .then((snap) =>
        setOrders(snap.docs.map((d) => ({ id: d.id, ...d.data() })))
      )
      .catch(async () => {
        // Composite index missing → load without ordering.
        const snap = await getDocs(
          query(collection(db, "orders"), where("uid", "==", currentUser.uid))
        );
        setOrders(
          snap.docs.map((d) => ({ id: d.id, ...d.data() })).slice(0, 3)
        );
      });
  }, [currentUser?.uid]);

  const handleLogout = async () => {
    await logout();
    router.replace("/");
  };

  const languageLabel =
    SUPPORTED_LANGUAGES[i18n.language as AppLanguage]?.nativeLabel ??
    i18n.language;

  if (!currentUser) {
    return (
      <View style={[styles.page, { paddingTop: insets.top + spacing.xl }]}>
        <EmptyState
          icon="person-outline"
          title={t("profile.signInTitle")}
          message={t("profile.signInMessage")}
          actionLabel={t("common.signIn")}
          onAction={() =>
            router.push({ pathname: "/login", params: { redirect: "profile" } })
          }
        />
        <Card style={{ padding: 0, overflow: "hidden", marginTop: spacing.lg }}>
          <ListRow
            icon="language-outline"
            label={t("profile.language")}
            value={languageLabel}
            onPress={() => router.push("/profile/language")}
          />
          <ListRow
            icon={isDark ? "moon-outline" : "sunny-outline"}
            label={t("profile.appearance")}
            value={t(`appearance.${themePref}`)}
            onPress={() => router.push("/profile/appearance")}
          />
          <ListRow
            icon="help-circle-outline"
            label={t("profile.support")}
            onPress={() => router.push("/profile/support")}
          />
          <ListRow
            icon="shield-checkmark-outline"
            label={t("profile.privacy")}
            onPress={() => router.push("/privacy")}
          />
        </Card>
      </View>
    );
  }

  const name = currentUser.displayName || currentUser.email?.split("@")[0];

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      {standalone ? <ScreenHeader title={t("profile.title")} /> : null}
      <ScrollView
        style={styles.page}
        contentContainerStyle={{
          paddingTop: (standalone ? 0 : insets.top) + spacing.lg,
          paddingBottom: spacing.xxl,
        }}
      >
        {/* HEADER */}
        <View style={styles.header}>
          {currentUser.photoURL ? (
            <Image
              source={{ uri: currentUser.photoURL }}
              style={styles.avatar}
            />
          ) : (
            <View style={[styles.avatar, styles.avatarFallback]}>
              <Text style={styles.avatarText}>
                {(name || "?").charAt(0).toUpperCase()}
              </Text>
            </View>
          )}
          <View style={{ flex: 1 }}>
            <Text style={type.caption}>{t("profile.hello")}</Text>
            <Text style={type.title} numberOfLines={1}>
              {name}
            </Text>
            <Text style={type.caption} numberOfLines={1}>
              {currentUser.email}
            </Text>
          </View>
        </View>

        {(role === "admin" || role === "staff") && (
          <Pressable
            style={styles.adminBanner}
            onPress={() => router.push("/admin")}
          >
            <Icon name="grid-outline" size={18} color={colors.onInverse} />
            <Text style={styles.adminText}>{t("home.adminPanel")}</Text>
            <Icon name="chevron-forward" size={18} color={colors.onInverse} />
          </Pressable>
        )}

        {/* RECENT ORDERS */}
        <View style={styles.sectionRow}>
          <Text style={styles.section}>{t("profile.recentOrders")}</Text>
          {orders.length > 0 ? (
            <Pressable onPress={() => router.push("/profile/orders")}>
              <Text style={styles.link}>{t("common.seeAll")}</Text>
            </Pressable>
          ) : null}
        </View>
        {orders.length === 0 ? (
          <Card>
            <Text style={type.caption}>{t("profile.noOrders")}</Text>
          </Card>
        ) : (
          <Card style={{ padding: 0, overflow: "hidden" }}>
            {orders.map((o, idx) => (
              <Pressable
                key={o.id}
                style={({ pressed }) => [
                  styles.orderRow,
                  idx > 0 && styles.rowBorder,
                  pressed && { backgroundColor: colors.background },
                ]}
                onPress={() => router.push(`/order/${o.id}`)}
              >
                {o.items?.[0]?.image ? (
                  <Image
                    source={{ uri: o.items[0].image }}
                    style={styles.orderImg}
                  />
                ) : (
                  <View
                    style={[
                      styles.orderImg,
                      { backgroundColor: colors.background },
                    ]}
                  />
                )}
                <View style={{ flex: 1, gap: 4 }}>
                  <Text style={type.bodyStrong}>
                    {t("profile.orderNumber", {
                      id: o.id.slice(0, 8).toUpperCase(),
                    })}
                  </Text>
                  <Text style={type.caption}>{formatDate(o.createdAt)}</Text>
                  <StatusBadge status={o.status} />
                </View>
                <Text style={type.bodyStrong}>{formatPrice(o.total)}</Text>
              </Pressable>
            ))}
          </Card>
        )}

        {/* SHOPPING */}
        <Text style={styles.section}>{t("profile.sections.shopping")}</Text>
        <Card style={styles.group}>
          <ListRow
            icon="cube-outline"
            label={t("profile.orders")}
            onPress={() => router.push("/profile/orders")}
          />
          <ListRow
            icon="location-outline"
            label={t("profile.addresses")}
            onPress={() => router.push("/profile/address")}
          />
          <ListRow
            icon="heart-outline"
            label={t("profile.wishlist")}
            onPress={() => router.push("/wishlist")}
          />
          <ListRow
            icon="notifications-outline"
            label={t("profile.notifications")}
            onPress={() => router.push("/notifications")}
          />
        </Card>

        {/* ACCOUNT */}
        <Text style={styles.section}>{t("profile.sections.account")}</Text>
        <Card style={styles.group}>
          <ListRow
            icon="person-outline"
            label={t("profile.account")}
            onPress={() => router.push("/profile/account")}
          />
          <ListRow
            icon="language-outline"
            label={t("profile.language")}
            value={languageLabel}
            onPress={() => router.push("/profile/language")}
          />
          <ListRow
            icon={isDark ? "moon-outline" : "sunny-outline"}
            label={t("profile.appearance")}
            value={t(`appearance.${themePref}`)}
            onPress={() => router.push("/profile/appearance")}
          />
        </Card>

        {/* HELP */}
        <Text style={styles.section}>{t("profile.sections.help")}</Text>
        <Card style={styles.group}>
          <ListRow
            icon="help-circle-outline"
            label={t("profile.support")}
            onPress={() => router.push("/profile/support")}
          />
          <ListRow
            icon="shield-checkmark-outline"
            label={t("profile.privacy")}
            onPress={() => router.push("/privacy")}
          />
          <ListRow
            icon="log-out-outline"
            label={t("profile.logout")}
            onPress={handleLogout}
            danger
          />
        </Card>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  page: {
    ...webColumn(),
    flex: 1,
    backgroundColor: colors.background,
    paddingHorizontal: spacing.lg,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.lg,
    marginBottom: spacing.lg,
  },
  avatar: { width: 64, height: 64, borderRadius: radius.pill },
  avatarFallback: {
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: { color: colors.onPrimary, fontSize: 26, fontWeight: "800" },
  adminBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    backgroundColor: colors.inverse,
    padding: spacing.md,
    borderRadius: radius.md,
    marginBottom: spacing.sm,
  },
  adminText: { color: colors.onInverse, fontWeight: "700", flex: 1 },
  sectionRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-end",
  },
  section: {
    ...type.label,
    textTransform: "uppercase",
    letterSpacing: 0.6,
    marginTop: spacing.xl,
    marginBottom: spacing.sm,
  },
  link: { color: colors.primary, fontWeight: "700", marginBottom: spacing.sm },
  group: { padding: 0, overflow: "hidden" },
  orderRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    padding: spacing.md,
  },
  rowBorder: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  orderImg: { width: 52, height: 52, borderRadius: radius.sm },
});
