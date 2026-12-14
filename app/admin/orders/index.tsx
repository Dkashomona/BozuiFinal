/* ==========================================================
   ADMIN — ORDERS
   Tabs by status (with counts), search, date range, and a
   clear row per order: customer, items, payment, total.
========================================================== */
import { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, FlatList, Image, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { router, useLocalSearchParams, type Href } from "expo-router";
import { collection, onSnapshot, orderBy, query, limit } from "firebase/firestore";
import { db } from "@/src/services/firebase";
import AdminHeader from "@/src/components/admin/AdminHeader";
import { StatusBadge } from "@/src/components/ui";
import { Icon } from "@/src/components/icons/Icon";
import { colors, radius, spacing, type } from "@/src/theme";
import { formatDate, formatPrice } from "@/src/utils/format";
import { tr } from "@/src/i18n/phrases";

type Tab = "all" | "processing" | "shipped" | "delivered" | "cash" | "pending" | "cancelled";
const DAY = 86400000;
const CLOSED = ["cancelled", "refunded", "expired", "failed"];

const TABS: { key: Tab; label: string; match: (o: any) => boolean }[] = [
  { key: "all", label: "All", match: () => true },
  { key: "processing", label: "To prepare", match: (o) => o.status === "paid" || o.status === "processing" },
  { key: "shipped", label: "Shipped", match: (o) => o.status === "shipped" },
  { key: "delivered", label: "Delivered", match: (o) => o.status === "delivered" },
  {
    key: "cash",
    label: "Unpaid cash",
    match: (o) => o.paymentMethod === "cash" && o.paymentStatus !== "paid" && !CLOSED.includes(o.status),
  },
  { key: "pending", label: "Awaiting payment", match: (o) => o.status === "pending" },
  { key: "cancelled", label: "Cancelled", match: (o) => CLOSED.includes(o.status) },
];

const RANGES: { key: string; label: string; days: number | null }[] = [
  { key: "any", label: "Any date", days: null },
  { key: "1", label: "Today", days: 1 },
  { key: "7", label: "Last 7 days", days: 7 },
  { key: "30", label: "Last 30 days", days: 30 },
];

function ms(v: any) {
  return typeof v?.toMillis === "function" ? v.toMillis() : 0;
}

export default function OrdersScreen() {
  const params = useLocalSearchParams<{ status?: string }>();
  const initial = (TABS.find((t) => t.key === params.status)?.key ?? "all") as Tab;
  const [tab, setTab] = useState<Tab>(initial);
  const [range, setRange] = useState("any");
  const [search, setSearch] = useState("");
  const [orders, setOrders] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const q = query(collection(db, "orders"), orderBy("createdAt", "desc"), limit(1000));
    return onSnapshot(
      q,
      (snap) => {
        setOrders(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
        setLoading(false);
      },
      () => setLoading(false)
    );
  }, []);

  const counts = useMemo(() => {
    const c: Record<string, number> = {};
    TABS.forEach((t) => (c[t.key] = orders.filter(t.match).length));
    return c;
  }, [orders]);

  const filtered = useMemo(() => {
    const t = TABS.find((x) => x.key === tab)!;
    const days = RANGES.find((r) => r.key === range)?.days ?? null;
    const startToday = new Date();
    startToday.setHours(0, 0, 0, 0);
    const since = days === null ? 0 : days === 1 ? startToday.getTime() : Date.now() - days * DAY;
    const q = search.trim().toLowerCase();
    return orders.filter((o) => {
      if (!t.match(o)) return false;
      if (since && ms(o.createdAt) < since) return false;
      if (!q) return true;
      const a = o.address ?? {};
      return [o.id, a.fullname, a.phone, a.city, o.email].some((v) => String(v ?? "").toLowerCase().includes(q));
    });
  }, [orders, tab, range, search]);

  const totalShown = filtered.reduce((s, o) => s + (Number(o.total) || 0), 0);

  return (
    <View style={styles.page}>
      <AdminHeader title={tr("Orders")} />

      <View style={styles.toolbar}>
        <View style={styles.inner}>
          <View style={styles.search}>
            <Icon name="search" size={18} color={colors.muted} />
            <TextInput
              value={search}
              onChangeText={setSearch}
              placeholder={tr("Search by order number, name or phone")}
              placeholderTextColor={colors.muted}
              style={styles.searchInput}
            />
            {search ? (
              <Pressable onPress={() => setSearch("")} hitSlop={8}>
                <Icon name="close-circle" size={18} color={colors.muted} />
              </Pressable>
            ) : null}
          </View>

          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabs}>
            {TABS.map((t) => {
              const active = tab === t.key;
              return (
                <Pressable key={t.key} onPress={() => setTab(t.key)} style={[styles.tab, active && styles.tabActive]}>
                  <Text style={[styles.tabText, active && styles.tabTextActive]}>{tr(t.label)}</Text>
                  <View style={[styles.count, active && styles.countActive]}>
                    <Text style={[styles.countText, active && { color: colors.primary }]}>{counts[t.key] ?? 0}</Text>
                  </View>
                </Pressable>
              );
            })}
          </ScrollView>

          <View style={styles.rangeRow}>
            {RANGES.map((r) => (
              <Pressable key={r.key} onPress={() => setRange(r.key)} style={[styles.range, range === r.key && styles.rangeActive]}>
                <Text style={[styles.rangeText, range === r.key && { color: colors.ink }]}>{tr(r.label)}</Text>
              </Pressable>
            ))}
            <Text style={[type.caption, { marginLeft: "auto" }]}>
              {filtered.length} · {formatPrice(totalShown)}
            </Text>
          </View>
        </View>
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={(o) => o.id}
          contentContainerStyle={[styles.inner, { padding: spacing.lg, paddingBottom: spacing.xxl * 2 }]}
          ItemSeparatorComponent={() => <View style={{ height: spacing.sm }} />}
          ListEmptyComponent={
            <View style={styles.empty}>
              <Icon name="receipt-outline" size={40} color={colors.muted} />
              <Text style={type.body}>{tr("No orders match your filters.")}</Text>
            </View>
          }
          renderItem={({ item: o }) => <OrderRow o={o} />}
        />
      )}
    </View>
  );
}

function OrderRow({ o }: { o: any }) {
  const a = o.address ?? {};
  const items: any[] = Array.isArray(o.items) ? o.items : [];
  const qty = items.reduce((n, i) => n + (Number(i.qty) || 0), 0);
  const thumbs = items.filter((i) => i.image).slice(0, 3);
  const isCash = o.paymentMethod === "cash";
  const cashPaid = isCash && o.paymentStatus === "paid";

  return (
    <Pressable
      onPress={() => router.push(`/admin/orders/${o.id}` as Href)}
      style={({ pressed, hovered }: any) => [styles.row, (pressed || hovered) && styles.rowActive]}
    >
      <View style={styles.thumbs}>
        {thumbs.length ? (
          thumbs.map((i, idx) => (
            <View key={idx} style={[styles.thumbWrap, { marginLeft: idx ? -16 : 0, zIndex: 3 - idx }]}>
              <Image source={{ uri: i.image }} style={styles.thumb} />
            </View>
          ))
        ) : (
          <View style={[styles.thumbWrap, styles.thumbEmpty]}>
            <Icon name="bag-outline" size={18} color={colors.muted} />
          </View>
        )}
      </View>

      <View style={{ flex: 1, gap: 2 }}>
        <View style={styles.rowTop}>
          <Text style={type.bodyStrong} numberOfLines={1}>
            #{o.id.slice(0, 8).toUpperCase()}
          </Text>
          <StatusBadge status={o.status} />
          {o.refundStatus === "requested" ? (
            <View style={[styles.flag, { backgroundColor: colors.dangerSoft }]}>
              <Text style={[styles.flagText, { color: colors.danger }]}>{tr("Refund Requested")}</Text>
            </View>
          ) : null}
        </View>
        <Text style={type.body} numberOfLines={1}>
          {a.fullname ?? "—"}
          {a.city ? <Text style={{ color: colors.muted }}> · {a.city}</Text> : null}
        </Text>
        <Text style={type.caption} numberOfLines={1}>
          {formatDate(o.createdAt, true)} · {qty} {tr("items")}
        </Text>
      </View>

      <View style={{ alignItems: "flex-end", gap: 4 }}>
        <Text style={styles.total}>{formatPrice(o.total ?? 0)}</Text>
        <View style={[styles.flag, { backgroundColor: isCash ? (cashPaid ? colors.successSoft : colors.warningSoft) : colors.infoSoft }]}>
          <Icon
            name={isCash ? "cash-outline" : "card-outline"}
            size={12}
            color={isCash ? (cashPaid ? colors.success : colors.warning) : colors.info}
          />
          <Text style={[styles.flagText, { color: isCash ? (cashPaid ? colors.success : colors.warning) : colors.info }]}>
            {isCash ? (cashPaid ? tr("Cash received") : tr("To collect")) : o.paymentIntentId ? tr("Paid") : tr("Awaiting payment")}
          </Text>
        </View>
      </View>
      <Icon name="chevron-forward" size={18} color={colors.muted} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.background },
  inner: { width: "100%", maxWidth: 1100, alignSelf: "center" },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  toolbar: {
    backgroundColor: colors.surface,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
  },
  search: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    backgroundColor: colors.background,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    height: 44,
  },
  searchInput: {
    flex: 1,
    fontSize: 15,
    color: colors.ink,
    height: "100%",
    ...(Platform.OS === "web" ? ({ outlineStyle: "none" } as any) : null),
  },
  tabs: { gap: spacing.xs, paddingVertical: spacing.md },
  tab: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 12,
    height: 36,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.border,
  },
  tabActive: { backgroundColor: colors.inverse, borderColor: colors.inverse },
  tabText: { fontWeight: "600", color: colors.inkSoft, fontSize: 13 },
  tabTextActive: { color: colors.onInverse },
  count: { minWidth: 22, height: 20, borderRadius: 10, paddingHorizontal: 6, backgroundColor: colors.background, alignItems: "center", justifyContent: "center" },
  countActive: { backgroundColor: colors.onInverse },
  countText: { fontSize: 11, fontWeight: "800", color: colors.inkSoft },
  rangeRow: { flexDirection: "row", alignItems: "center", gap: spacing.xs, paddingBottom: spacing.md, flexWrap: "wrap" },
  range: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: radius.sm },
  rangeActive: { backgroundColor: colors.primarySoft },
  rangeText: { fontSize: 13, fontWeight: "600", color: colors.muted },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    padding: spacing.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  rowActive: Platform.select({ web: { boxShadow: "0 6px 18px rgba(22,24,29,0.07)" } as any, default: { opacity: 0.85 } }),
  rowTop: { flexDirection: "row", alignItems: "center", gap: spacing.sm, flexWrap: "wrap" },
  thumbs: { flexDirection: "row", width: 76 },
  thumbWrap: { width: 44, height: 44, borderRadius: 10, borderWidth: 2, borderColor: colors.surface, overflow: "hidden", backgroundColor: colors.background },
  thumbEmpty: { alignItems: "center", justifyContent: "center" },
  thumb: { width: "100%", height: "100%" },
  total: { fontSize: 16, fontWeight: "800", color: colors.ink },
  flag: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 8, paddingVertical: 3, borderRadius: radius.pill },
  flagText: { fontSize: 11, fontWeight: "700" },
  empty: { alignItems: "center", gap: spacing.sm, paddingVertical: spacing.xxl * 2 },
});
