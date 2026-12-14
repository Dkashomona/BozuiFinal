import { Stack, router } from "expo-router";
import { ActivityIndicator, View, Text } from "react-native";
import { useTranslation } from "react-i18next";
import { useAuth } from "@/src/store/authStore";
import { Button, EmptyState } from "@/src/components/ui";
import { colors, spacing, type } from "@/src/theme";

import AdminHeader from "@/src/components/admin/AdminHeader";
import { tr } from "@/src/i18n/phrases";

/** Admin screens that already render <AdminHeader /> themselves. */
const OWN_HEADER = new Set([
  "index",
  "orders/index",
  "orders/[id]",
  "products/index",
  "products/add-product",
  "products/edit/[id]",
  "categories/add-category",
  "subcategories/add-subcategory",
  "campaigns/index",
  "campaigns/add-campaign",
  "notifications/index",
  "notifications/notifications",
  "settings/WhatsAppSettings",
  "reviews",
]);

/** Header titles (English keys, translated with tr()). */
const SCREEN_TITLES: Record<string, string> = {
  "categories/index": "Categories List",
  "categories/edit/[id]": "Edit Category",
  "subcategories/index": "Subcategories List",
  "subcategories/edit/[id]": "Edit Subcategory",
  "campaigns/edit/[id]": "Edit Campaign",
  "cart/cart-settings": "Cart Settings",
  "inventory/index": "Inventory",
  "inventory/adjustments": "Apply Adjustment",
  "inventory/logs": "Stock Adjustment Logs",
  "customers/index": "Users",
  "activity": "Activity log",
  "sample-catalog": "Sample catalog",
  "customers/[id]": "Customer Details",
  "analytics/index": "Analytics",
  "analytics/sales": "Sales Analytics",
  "analytics/products": "Top Products",
  "analytics/customers": "Customer Analytics",
  "shipping-zones/index": "Shipping Zones",
  "shipping-zones/add-zone": "Add Shipping Zone",
  "shipping-zones/edit/[id]": "Edit Shipping Zone",
  "payouts/index": "Payouts Dashboard",
  "payouts/manual": "Manual Payout",
  "payouts/history": "Payout History",
  "notifications/send": "Send Notification",
  "notifications/settings": "Notification Settings",
  "notifications/AdminNotifications": "Notifications",
  refunds: "Refund Requests",
  backfill: "Backfill Orders (Admin)",
};

/**
 * Every /admin screen goes through this guard.
 * NOTE: this only hides the UI. The real protection is in
 * firestore.rules and the Cloud Functions, which check the role
 * on the server for every read/write.
 */
export default function AdminLayout() {
  const { t } = useTranslation();
  const { uid, role, loading } = useAuth();

  if (loading) {
    return (
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.background }}>
        <ActivityIndicator color={colors.primary} />
        <Text style={[type.caption, { marginTop: spacing.sm }]}>{t("admin.checking")}</Text>
      </View>
    );
  }

  if (!uid || (role !== "admin" && role !== "staff")) {
    return (
      <View style={{ flex: 1, justifyContent: "center", padding: spacing.xl, backgroundColor: colors.background }}>
        <EmptyState icon="lock-closed-outline" title={t("admin.deniedTitle")} message={t("admin.deniedMessage")} />
        {!uid ? (
          <Button
            title={t("common.signIn")}
            onPress={() => router.push({ pathname: "/login", params: { redirect: "admin" } })}
            style={{ marginBottom: spacing.md }}
          />
        ) : null}
        <Button title={t("admin.goHome")} variant="secondary" onPress={() => router.replace("/")} />
      </View>
    );
  }

  return (
    <Stack
      screenOptions={({ route }) => ({
        // Screens that draw their own AdminHeader keep it; every other admin
        // screen gets the same header (with a back button) from here.
        headerShown: !OWN_HEADER.has(route.name),
        header: () => <AdminHeader title={tr(SCREEN_TITLES[route.name] ?? "Admin Dashboard")} />,
      })}
    />
  );
}
