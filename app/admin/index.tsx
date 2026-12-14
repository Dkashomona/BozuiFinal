/* ==========================================================
   ADMIN DASHBOARD
   Key numbers, today's to-do list, recent orders and every
   admin tool grouped by topic.
========================================================== */
import { useEffect, useMemo, useState } from "react";
import { Platform, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import { router, type Href } from "expo-router";
import { collection, getDocs, limit, onSnapshot, orderBy, query, where } from "firebase/firestore";
import { db } from "@/src/services/firebase";
import { useAuth } from "@/src/store/authStore";
import AdminHeader from "@/src/components/admin/AdminHeader";
import AdminNotificationBell from "@/src/components/admin/AdminNotificationBell";
import { StatusBadge } from "@/src/components/ui";
import { Icon } from "@/src/components/icons/Icon";
import { colors, radius, spacing, type } from "@/src/theme";
import { formatDate, formatPrice } from "@/src/utils/format";
import { tr } from "@/src/i18n/phrases";

type Role = "admin" | "staff";
type Tool = { title: string; icon: string; route: Href; tint: string; roles?: Role[]; badge?: number };

const LOW_STOCK = 3;
const DAY = 86400000;
const CLOSED = ["cancelled", "refunded", "expired", "failed"];

function ms(v: any) {
  return typeof v?.toMillis === "function" ? v.toMillis() : 0;
}

export default function AdminDashboard() {
  const { width } = useWindowDimensions();
  const authRole = useAuth((s) => s.role);
  const user = useAuth((s) => s.currentUser);
  const role: Role = authRole === "admin" ? "admin" : "staff";

  const [orders, setOrders] = useState<any[]>([]);
  const [stock, setStock] = useState({ out: 0, low: 0 });
  const [refunds, setRefunds] = useState(0);
  const [unread, setUnread] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const q = query(collection(db, "orders"), orderBy("createdAt", "desc"), limit(500));
    const unsub = onSnapshot(
      q,
      (snap) => {
        setOrders(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
        setLoading(false);
      },
      () => setLoading(false)
    );
    const unsubRefunds = onSnapshot(
      query(collection(db, "refundRequests"), where("status", "==", "pending")),
      (s) => setRefunds(s.size),
      () => {}
    );
    const unsubNotif = onSnapshot(
      query(collection(db, "adminNotifications"), where("read", "==", false)),
      (s) => setUnread(s.size),
      () => {}
    );
    getDocs(collection(db, "products"))
      .then((s) => {
        let out = 0;
        let low = 0;
        s.docs.forEach((d) => {
          const n = d.data().stock;
          if (typeof n !== "number") return;
          if (n <= 0) out++;
          else if (n <= LOW_STOCK) low++;
        });
        setStock({ out, low });
      })
      .catch(() => {});
    return () => {
      unsub();
      unsubRefunds();
      unsubNotif();
    };
  }, []);

  const stats = useMemo(() => {
    const now = Date.now();
    const startOfDay = new Date();
    startOfDay.setHours(0, 0, 0, 0);
    const live = orders.filter((o) => !CLOSED.includes(o.status) && o.status !== "pending");
    const today = orders.filter((o) => ms(o.createdAt) >= startOfDay.getTime() && !CLOSED.includes(o.status));
    const month = live.filter((o) => now - ms(o.createdAt) <= 30 * DAY);
    const toPrepare = orders.filter((o) => o.status === "paid" || o.status === "processing");
    const toDeliver = orders.filter((o) => o.status === "shipped");
    const cashDue = orders.filter(
      (o) => o.paymentMethod === "cash" && o.paymentStatus !== "paid" && !CLOSED.includes(o.status)
    );
    return {
      today: today.length,
      todaySales: today.reduce((s, o) => s + (Number(o.total) || 0), 0),
      monthSales: month.reduce((s, o) => s + (Number(o.total) || 0), 0),
      monthOrders: month.length,
      toPrepare: toPrepare.length,
      toDeliver: toDeliver.length,
      cashDue: cashDue.reduce((s, o) => s + (Number(o.total) || 0), 0),
      cashDueCount: cashDue.length,
    };
  }, [orders]);

  const kpiCols = width >= 1000 ? 4 : 2;
  const toolCols = width >= 1200 ? 6 : width >= 900 ? 5 : width >= 600 ? 4 : 3;

  const todo = [
    { show: stats.toPrepare > 0, icon: "construct-outline", tint: colors.info, label: tr("orders to prepare"), n: stats.toPrepare, route: "/admin/orders?status=processing" },
    { show: stats.toDeliver > 0, icon: "car-outline", tint: "#8E44AD", label: tr("orders out for delivery"), n: stats.toDeliver, route: "/admin/orders?status=shipped" },
    { show: refunds > 0, icon: "return-down-back-outline", tint: colors.danger, label: tr("refund requests to review"), n: refunds, route: "/admin/refunds" },
    { show: stock.out > 0, icon: "alert-circle-outline", tint: colors.danger, label: tr("products out of stock"), n: stock.out, route: "/admin/inventory" },
    { show: stock.low > 0, icon: "trending-down-outline", tint: colors.warning, label: tr("products running low"), n: stock.low, route: "/admin/inventory" },
    { show: unread > 0, icon: "notifications-outline", tint: colors.primary, label: tr("unread notifications"), n: unread, route: "/admin/notifications" },
  ].filter((x) => x.show);

  const groups: { title: string; tools: Tool[] }[] = [
    {
      title: tr("Sales"),
      tools: [
        { title: tr("Orders"), icon: "receipt-outline", route: "/admin/orders", tint: colors.primary, badge: stats.toPrepare },
        { title: tr("Refund Requests"), icon: "return-down-back-outline", route: "/admin/refunds", tint: colors.danger, roles: ["admin"], badge: refunds },
        { title: tr("Users"), icon: "people-outline", route: "/admin/customers", tint: colors.info },
        { title: tr("Analytics"), icon: "stats-chart-outline", route: "/admin/analytics", tint: colors.success, roles: ["admin"] },
        { title: tr("Payouts"), icon: "wallet-outline", route: "/admin/payouts", tint: "#16A085", roles: ["admin"] },
      ],
    },
    {
      title: tr("Catalogue"),
      tools: [
        { title: tr("Products"), icon: "shirt-outline", route: "/admin/products", tint: colors.primary },
        { title: tr("Add Product"), icon: "add-circle-outline", route: "/admin/products/add-product", tint: colors.success, roles: ["admin"] },
        { title: tr("Categories"), icon: "grid-outline", route: "/admin/categories", tint: colors.info },
        { title: tr("Subcategories"), icon: "albums-outline", route: "/admin/subcategories", tint: "#8E44AD" },
        { title: tr("Inventory"), icon: "cube-outline", route: "/admin/inventory", tint: colors.warning, badge: stock.out },
        { title: tr("Stock history"), icon: "time-outline", route: "/admin/inventory/logs", tint: colors.inkSoft },
      ],
    },
    {
      title: tr("Marketing"),
      tools: [
        { title: tr("Campaigns"), icon: "megaphone-outline", route: "/admin/campaigns", tint: colors.danger, roles: ["admin"] },
        { title: tr("New campaign"), icon: "sparkles-outline", route: "/admin/campaigns/add-campaign", tint: colors.primary, roles: ["admin"] },
        { title: tr("Send Notification"), icon: "paper-plane-outline", route: "/admin/notifications/send", tint: colors.info, roles: ["admin"] },
        { title: tr("Review Moderation"), icon: "star-outline", route: "/admin/reviews", tint: "#F5A623" },
      ],
    },
    {
      title: tr("Settings"),
      tools: [
        { title: tr("Cart & Shipping Settings"), icon: "bag-outline", route: "/admin/cart/cart-settings", tint: colors.primary, roles: ["admin"] },
        { title: tr("Shipping Zones"), icon: "map-outline", route: "/admin/shipping-zones", tint: colors.success, roles: ["admin"] },
        { title: tr("WhatsApp Settings"), icon: "logo-whatsapp", route: "/admin/settings/WhatsAppSettings", tint: "#25D366", roles: ["admin"] },
        { title: tr("Notifications"), icon: "notifications-outline", route: "/admin/notifications", tint: colors.info, badge: unread },
        { title: tr("Activity log"), icon: "shield-checkmark-outline", route: "/admin/activity", tint: colors.ink, roles: ["admin"] },
        { title: tr("Sample catalog"), icon: "albums-outline", route: "/admin/sample-catalog", tint: colors.primary, roles: ["admin"] },
      ],
    },
  ];

  const recent = orders.slice(0, 6);
  const name = user?.displayName || user?.name;
  const today = new Intl.DateTimeFormat(undefined, { weekday: "long", day: "numeric", month: "long" }).format(new Date());

  const headerRight = (
    <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm }}>
      <Pressable
        onPress={() => router.push("/")}
        style={({ pressed, hovered }: any) => [styles.shopBtn, (pressed || hovered) && { backgroundColor: "rgba(255,255,255,0.3)" }]}
        accessibilityRole="link"
      >
        <Icon name="storefront-outline" size={18} color={colors.onPrimary} />
        {width >= 600 ? <Text style={styles.shopBtnText}>{tr("View shop")}</Text> : null}
      </Pressable>
      <AdminNotificationBell />
    </View>
  );

  return (
    <View style={styles.page}>
      <AdminHeader title={tr("Admin Dashboard")} isDashboard right={headerRight} />

      <ScrollView contentContainerStyle={styles.content}>
        {/* GREETING */}
        <View style={{ marginBottom: spacing.lg }}>
          <Text style={type.display}>{name ? `${tr("Hello")}, ${name}` : tr("Hello")}</Text>
          <Text style={[type.caption, { textTransform: "capitalize", marginTop: 2 }]}>{today}</Text>
        </View>

        {/* KPIs */}
        <View style={styles.kpis}>
          <Kpi cols={kpiCols} icon="today-outline" tint={colors.primary} label={tr("Orders today")} value={String(stats.today)} sub={formatPrice(stats.todaySales)} />
          <Kpi cols={kpiCols} icon="trending-up-outline" tint={colors.success} label={tr("Sales (30 days)")} value={formatPrice(stats.monthSales)} sub={`${stats.monthOrders} ${tr("orders")}`} />
          <Kpi cols={kpiCols} icon="construct-outline" tint={colors.info} label={tr("To prepare")} value={String(stats.toPrepare)} sub={`${stats.toDeliver} ${tr("out for delivery")}`} onPress={() => router.push("/admin/orders?status=processing" as Href)} />
          <Kpi cols={kpiCols} icon="cash-outline" tint={colors.warning} label={tr("Cash to collect")} value={formatPrice(stats.cashDue)} sub={`${stats.cashDueCount} ${tr("orders")}`} onPress={() => router.push("/admin/orders?status=cash" as Href)} />
        </View>

        <View style={styles.twoCol}>
          {/* TO-DO */}
          <View style={styles.col}>
            <Text style={styles.section}>{tr("To do")}</Text>
            <View style={styles.panel}>
              {loading ? (
                <Text style={type.caption}>{tr("Loading…")}</Text>
              ) : todo.length === 0 ? (
                <View style={styles.allGood}>
                  <Icon name="checkmark-circle" size={22} color={colors.success} />
                  <Text style={type.bodyStrong}>{tr("All caught up")}</Text>
                </View>
              ) : (
                todo.map((x, i) => (
                  <Pressable key={x.label} onPress={() => router.push(x.route as Href)} style={({ hovered }: any) => [styles.todoRow, i > 0 && styles.divider, hovered && styles.rowHover]}>
                    <View style={[styles.todoIcon, { backgroundColor: x.tint + "1A" }]}>
                      <Icon name={x.icon} size={18} color={x.tint} />
                    </View>
                    <Text style={[type.body, { flex: 1 }]}>
                      <Text style={type.bodyStrong}>{x.n}</Text> {x.label}
                    </Text>
                    <Icon name="chevron-forward" size={16} color={colors.muted} />
                  </Pressable>
                ))
              )}
            </View>
          </View>

          {/* RECENT ORDERS */}
          <View style={styles.col}>
            <View style={styles.sectionRow}>
              <Text style={[styles.section, { marginBottom: 0 }]}>{tr("Recent Orders")}</Text>
              <Pressable onPress={() => router.push("/admin/orders")} hitSlop={8}>
                <Text style={styles.link}>{tr("View All Orders")}</Text>
              </Pressable>
            </View>
            <View style={styles.panel}>
              {recent.length === 0 ? (
                <Text style={type.caption}>{loading ? tr("Loading…") : tr("No orders yet")}</Text>
              ) : (
                recent.map((o, i) => (
                  <Pressable
                    key={o.id}
                    onPress={() => router.push(`/admin/orders/${o.id}` as Href)}
                    style={({ hovered }: any) => [styles.orderRow, i > 0 && styles.divider, hovered && styles.rowHover]}
                  >
                    <View style={{ flex: 1 }}>
                      <Text style={type.bodyStrong} numberOfLines={1}>
                        #{o.id.slice(0, 8).toUpperCase()} · {o.address?.fullname ?? "—"}
                      </Text>
                      <Text style={type.caption} numberOfLines={1}>
                        {formatDate(o.createdAt, true)}
                        {o.paymentMethod === "cash" ? ` · ${tr("Cash on delivery")}` : ""}
                      </Text>
                    </View>
                    <View style={{ alignItems: "flex-end", gap: 4 }}>
                      <Text style={type.bodyStrong}>{formatPrice(o.total ?? 0)}</Text>
                      <StatusBadge status={o.status} />
                    </View>
                  </Pressable>
                ))
              )}
            </View>
          </View>
        </View>

        {/* TOOLS */}
        {groups.map((g) => {
          const tools = g.tools.filter((t) => !t.roles || t.roles.includes(role));
          if (!tools.length) return null;
          return (
            <View key={g.title}>
              <Text style={styles.section}>{g.title}</Text>
              <View style={styles.tools}>
                {tools.map((t) => (
                  <Pressable
                    key={t.title}
                    onPress={() => router.push(t.route)}
                    style={({ pressed, hovered }: any) => [
                      styles.tool,
                      { width: `${100 / toolCols}%` as any },
                      (pressed || hovered) && styles.toolActive,
                    ]}
                  >
                    <View style={styles.toolInner}>
                      <View style={[styles.toolIcon, { backgroundColor: t.tint + "1A" }]}>
                        <Icon name={t.icon} size={24} color={t.tint} />
                        {t.badge ? (
                          <View style={styles.toolBadge}>
                            <Text style={styles.toolBadgeText}>{t.badge > 99 ? "99+" : t.badge}</Text>
                          </View>
                        ) : null}
                      </View>
                      <Text style={styles.toolTitle} numberOfLines={2}>
                        {t.title}
                      </Text>
                    </View>
                  </Pressable>
                ))}
              </View>
            </View>
          );
        })}
      </ScrollView>
    </View>
  );
}

function Kpi({
  cols,
  icon,
  tint,
  label,
  value,
  sub,
  onPress,
}: {
  cols: number;
  icon: string;
  tint: string;
  label: string;
  value: string;
  sub?: string;
  onPress?: () => void;
}) {
  return (
    <View style={{ width: `${100 / cols}%` as any, padding: 6 }}>
      <Pressable onPress={onPress} disabled={!onPress} style={({ hovered }: any) => [styles.kpi, hovered && onPress && styles.toolActive]}>
        <View style={[styles.kpiIcon, { backgroundColor: tint + "1A" }]}>
          <Icon name={icon} size={18} color={tint} />
        </View>
        <Text style={type.caption} numberOfLines={1}>
          {label}
        </Text>
        <Text style={styles.kpiValue} numberOfLines={1} adjustsFontSizeToFit>
          {value}
        </Text>
        {sub ? (
          <Text style={type.caption} numberOfLines={1}>
            {sub}
          </Text>
        ) : null}
      </Pressable>
    </View>
  );
}

const card = {
  backgroundColor: colors.surface,
  borderRadius: radius.lg,
  borderWidth: StyleSheet.hairlineWidth,
  borderColor: colors.border,
} as const;

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.lg, paddingBottom: spacing.xxl * 2, width: "100%", maxWidth: 1280, alignSelf: "center" },
  shopBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    height: 36,
    paddingHorizontal: 12,
    borderRadius: 18,
    backgroundColor: "rgba(255,255,255,0.18)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.35)",
  },
  shopBtnText: { color: colors.onPrimary, fontWeight: "700", fontSize: 13 },

  kpis: { flexDirection: "row", flexWrap: "wrap", marginHorizontal: -6 },
  kpi: { ...card, padding: spacing.lg, gap: 4 },
  kpiIcon: { width: 34, height: 34, borderRadius: 10, alignItems: "center", justifyContent: "center", marginBottom: spacing.sm },
  kpiValue: { fontSize: 24, fontWeight: "800", color: colors.ink, letterSpacing: -0.3 },

  twoCol: { flexDirection: "row", flexWrap: "wrap", gap: spacing.lg },
  col: { flexGrow: 1, flexBasis: 360 },
  section: { ...type.heading, marginTop: spacing.xl, marginBottom: spacing.md },
  sectionRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: spacing.xl, marginBottom: spacing.md },
  link: { color: colors.primary, fontWeight: "700" },
  panel: { ...card, paddingHorizontal: spacing.lg, paddingVertical: spacing.xs },
  allGood: { flexDirection: "row", alignItems: "center", gap: spacing.sm, paddingVertical: spacing.lg },
  todoRow: { flexDirection: "row", alignItems: "center", gap: spacing.md, paddingVertical: spacing.md },
  todoIcon: { width: 34, height: 34, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  orderRow: { flexDirection: "row", alignItems: "center", gap: spacing.md, paddingVertical: spacing.md },
  divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  rowHover: { opacity: 0.75 },

  tools: { flexDirection: "row", flexWrap: "wrap", marginHorizontal: -6 },
  tool: { padding: 6 },
  toolInner: { ...card, alignItems: "center", paddingVertical: spacing.lg, paddingHorizontal: spacing.sm, gap: spacing.sm, minHeight: 116, justifyContent: "center" },
  toolActive: Platform.select({
    web: { transform: [{ translateY: -2 }], boxShadow: "0 8px 22px rgba(22,24,29,0.08)" } as any,
    default: { opacity: 0.85 },
  }),
  toolIcon: { width: 48, height: 48, borderRadius: 14, alignItems: "center", justifyContent: "center" },
  toolBadge: {
    position: "absolute",
    top: -6,
    right: -8,
    minWidth: 20,
    height: 20,
    paddingHorizontal: 5,
    borderRadius: 10,
    backgroundColor: colors.danger,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
    borderColor: colors.surface,
  },
  toolBadgeText: { color: "#fff", fontSize: 10, fontWeight: "800" },
  toolTitle: { fontSize: 13, fontWeight: "700", color: colors.ink, textAlign: "center" },
});
