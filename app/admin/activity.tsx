/* ==========================================================
   ADMIN — ACTIVITY LOG
   Who did what, and when. Entries are written by Cloud Functions
   (functions/src/audit.ts) and can only be read by admins.
========================================================== */
import { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Platform, Pressable, ScrollView, SectionList, StyleSheet, Text, TextInput, View } from "react-native";
import { router, type Href } from "expo-router";
import { collection, limit, onSnapshot, orderBy, query } from "firebase/firestore";
import { db } from "@/src/services/firebase";
import { Icon } from "@/src/components/icons/Icon";
import { colors, radius, spacing, type } from "@/src/theme";
import i18n from "@/src/i18n";
import { tr } from "@/src/i18n/phrases";

type Area = "all" | "orders" | "catalogue" | "users" | "marketing" | "money" | "settings";

type Entity = { en: string; fr: string; fem?: boolean; area: Exclude<Area, "all">; icon: string; route?: (id: string) => string };

const ENTITIES: Record<string, Entity> = {
  orders: { en: "order", fr: "commande", fem: true, area: "orders", icon: "receipt-outline", route: (id) => `/admin/orders/${id}` },
  refundRequests: { en: "refund request", fr: "demande de remboursement", fem: true, area: "money", icon: "return-down-back-outline", route: () => "/admin/refunds" },
  payments: { en: "payment", fr: "paiement", area: "money", icon: "card-outline" },
  payouts: { en: "payout", fr: "virement", area: "money", icon: "wallet-outline", route: () => "/admin/payouts" },
  products: { en: "product", fr: "produit", area: "catalogue", icon: "shirt-outline", route: (id) => `/admin/products/edit/${id}` },
  categories: { en: "category", fr: "catégorie", fem: true, area: "catalogue", icon: "grid-outline", route: (id) => `/admin/categories/edit/${id}` },
  subcategories: { en: "subcategory", fr: "sous-catégorie", fem: true, area: "catalogue", icon: "albums-outline", route: () => "/admin/subcategories" },
  reviews: { en: "review", fr: "avis", area: "marketing", icon: "star-outline", route: () => "/admin/reviews" },
  campaigns: { en: "campaign", fr: "campagne", fem: true, area: "marketing", icon: "megaphone-outline", route: (id) => `/admin/campaigns/edit/${id}` },
  users: { en: "account", fr: "compte", area: "users", icon: "person-outline", route: (id) => `/admin/customers/${id}` },
  shippingZones: { en: "shipping zone", fr: "zone de livraison", fem: true, area: "settings", icon: "map-outline", route: () => "/admin/shipping-zones" },
  shipping_zones: { en: "shipping zone", fr: "zone de livraison", fem: true, area: "settings", icon: "map-outline", route: () => "/admin/shipping-zones" },
  taxRules: { en: "tax rule", fr: "règle de taxe", fem: true, area: "settings", icon: "calculator-outline" },
  settings: { en: "setting", fr: "paramètre", area: "settings", icon: "settings-outline" },
  adminSettings: { en: "setting", fr: "paramètre", area: "settings", icon: "settings-outline" },
  admin_settings: { en: "setting", fr: "paramètre", area: "settings", icon: "settings-outline" },
};

const AREAS: { key: Area; label: string }[] = [
  { key: "all", label: "All" },
  { key: "orders", label: "Orders" },
  { key: "catalogue", label: "Catalogue" },
  { key: "users", label: "Users" },
  { key: "marketing", label: "Marketing" },
  { key: "money", label: "Money" },
  { key: "settings", label: "Settings" },
];

const ACTION_STYLE: Record<string, { color: string; bg: string }> = {
  create: { color: colors.success, bg: colors.successSoft },
  link: { color: colors.success, bg: colors.successSoft },
  update: { color: colors.info, bg: colors.infoSoft },
  stock: { color: colors.warning, bg: colors.warningSoft },
  delete: { color: colors.danger, bg: colors.dangerSoft },
  block: { color: colors.danger, bg: colors.dangerSoft },
  unblock: { color: colors.success, bg: colors.successSoft },
  refund: { color: colors.danger, bg: colors.dangerSoft },
  payout: { color: "#16A085", bg: "#E5F6F2" },
};

const FIELD_LABELS: Record<string, string> = {
  name: "Name",
  title: "Title",
  price: "Price",
  stock: "Stock",
  status: "Status",
  paymentStatus: "Payment",
  paymentMethod: "Payment method",
  trackingNumber: "Tracking number",
  role: "Role",
  disabled: "Blocked",
  email: "Email",
  phone: "Phone",
  description: "Description",
  images: "Images",
  categoryId: "Category",
  subcategoryId: "Subcategory",
  active: "Active",
  isActive: "Active",
  discountPercent: "Discount",
  amount: "Amount",
  address: "Address",
  cashCollectedAt: "Cash received",
};

const VALUE_LABELS: Record<string, string> = {
  processing: "To prepare",
  paid: "Paid",
  unpaid: "Unpaid",
  shipped: "Shipped",
  delivered: "Delivered",
  cancelled: "Cancelled",
  refunded: "Refunded",
  pending: "Pending",
  approved: "Approved",
  rejected: "Rejected",
  customer: "Customer",
  staff: "Staff",
  admin: "Admin",
  cash: "Cash",
  true: "Yes",
  false: "No",
};

function fr() {
  return (i18n.language || "en").startsWith("fr");
}

/** "a modifié la commande" / "updated the order" */
function sentence(action: string, e: Entity | undefined) {
  const thing = e ? (fr() ? e.fr : e.en) : fr() ? "élément" : "item";
  if (fr()) {
    const art = e?.fem ? "la" : /^[aeiouéh]/i.test(thing) ? "l'" : "le";
    const the = art === "l'" ? `l'${thing}` : `${art} ${thing}`;
    switch (action) {
      case "create":
        return `a créé ${the}`;
      case "delete":
        return `a supprimé ${the}`;
      case "link":
        return `a ajouté ${the} à la liste`;
      case "stock":
        return "a ajusté le stock";
      case "block":
        return "a bloqué le compte";
      case "unblock":
        return "a débloqué le compte";
      case "refund":
        return "a remboursé";
      case "payout":
        return "a lancé un virement";
      case "install sample catalog":
        return "a chargé le catalogue d'exemple";
      case "remove sample catalog":
        return "a retiré le catalogue d'exemple";
      default:
        return `a modifié ${the}`;
    }
  }
  switch (action) {
    case "create":
      return `created the ${thing}`;
    case "delete":
      return `deleted the ${thing}`;
    case "link":
      return `added the ${thing} to the list`;
    case "stock":
      return "adjusted stock";
    case "block":
      return "blocked the account";
    case "unblock":
      return "unblocked the account";
    case "refund":
      return "issued a refund";
    case "payout":
      return "sent a payout";
    case "install sample catalog":
      return "loaded the sample catalog";
    case "remove sample catalog":
      return "removed the sample catalog";
    default:
      return `updated the ${thing}`;
  }
}

function showValue(field: string, v: any): string {
  if (v === null || v === undefined || v === "") return "—";
  const key = String(v);
  if (VALUE_LABELS[key]) return tr(VALUE_LABELS[key]);
  if (typeof v === "string" && /^\d{4}-\d{2}-\d{2}T/.test(v)) return formatTime(new Date(v), true);
  if (/^\[\d+\]$/.test(key)) return `${key.slice(1, -1)} ${tr("items")}`;
  if ((field === "price" || field === "amount") && typeof v === "number") return `${v.toFixed(2)} $`;
  if (field === "discountPercent" && typeof v === "number") return `${v}%`;
  return key;
}

function toDate(v: any): Date | null {
  if (!v) return null;
  if (typeof v?.toDate === "function") return v.toDate();
  const d = new Date(v);
  return isNaN(d.getTime()) ? null : d;
}

function formatTime(d: Date, withDay = false) {
  try {
    return new Intl.DateTimeFormat(i18n.language, withDay ? { dateStyle: "medium", timeStyle: "short" } : { timeStyle: "short" }).format(d);
  } catch {
    return d.toLocaleString();
  }
}

function dayTitle(d: Date) {
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  const diff = Math.round((start.getTime() - new Date(d).setHours(0, 0, 0, 0)) / 86400000);
  if (diff === 0) return tr("Today");
  if (diff === 1) return tr("Yesterday");
  try {
    return new Intl.DateTimeFormat(i18n.language, { weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(d);
  } catch {
    return d.toDateString();
  }
}

function initials(name?: string) {
  const parts = String(name || "?").trim().split(/\s+/);
  return ((parts[0]?.[0] ?? "?") + (parts[1]?.[0] ?? "")).toUpperCase();
}

export default function ActivityLog() {
  const [logs, setLogs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [area, setArea] = useState<Area>("all");
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const [max, setMax] = useState(200);

  useEffect(() => {
    setLoading(true);
    return onSnapshot(
      query(collection(db, "auditLogs"), orderBy("at", "desc"), limit(max)),
      (snap) => {
        setLogs(snap.docs.map((d) => ({ ...d.data(), id: d.id })));
        setLoading(false);
        setError(false);
      },
      () => {
        setLoading(false);
        setError(true);
      }
    );
  }, [max]);

  const sections = useMemo(() => {
    const q = search.trim().toLowerCase();
    const filtered = logs.filter((l) => {
      const e = ENTITIES[l.collection];
      if (area !== "all" && e?.area !== area) return false;
      if (!q) return true;
      return [l.actor?.name, l.actor?.email, l.label, l.docId, e?.en, e?.fr].some((v) => String(v ?? "").toLowerCase().includes(q));
    });
    const groups: { title: string; data: any[] }[] = [];
    filtered.forEach((l) => {
      const d = toDate(l.at) ?? new Date();
      const title = dayTitle(d);
      if (groups[groups.length - 1]?.title !== title) groups.push({ title, data: [] });
      groups[groups.length - 1].data.push(l);
    });
    return groups;
  }, [logs, area, search]);

  return (
    <View style={styles.page}>
      <View style={styles.toolbar}>
        <View style={styles.column}>
          <View style={styles.searchBox}>
            <Icon name="search" size={18} color={colors.muted} />
            <TextInput
              value={search}
              onChangeText={setSearch}
              placeholder={tr("Search by person, item or order number")}
              placeholderTextColor={colors.muted}
              style={styles.searchInput}
            />
            {search ? (
              <Pressable onPress={() => setSearch("")} hitSlop={8}>
                <Icon name="close-circle" size={18} color={colors.muted} />
              </Pressable>
            ) : null}
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.sm, marginTop: spacing.md }}>
            {AREAS.map((a) => {
              const active = area === a.key;
              return (
                <Pressable key={a.key} onPress={() => setArea(a.key)} style={[styles.tab, active && styles.tabActive]}>
                  <Text style={[styles.tabText, active && { color: colors.onInverse }]}>{tr(a.label)}</Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>
      </View>

      {loading ? (
        <ActivityIndicator color={colors.primary} style={{ marginTop: spacing.xxl }} />
      ) : (
        <SectionList
          sections={sections}
          keyExtractor={(l) => l.id}
          stickySectionHeadersEnabled={false}
          contentContainerStyle={[styles.column, { padding: spacing.lg, paddingBottom: spacing.xxl }]}
          renderSectionHeader={({ section }) => <Text style={styles.day}>{section.title}</Text>}
          ListEmptyComponent={
            <View style={styles.empty}>
              <Icon name={error ? "lock-closed-outline" : "shield-checkmark-outline"} size={40} color={colors.muted} />
              <Text style={[type.heading, { marginTop: spacing.md, textAlign: "center" }]}>
                {error ? tr("Only admins can see the activity log.") : tr("No activity yet")}
              </Text>
              {!error ? (
                <Text style={[type.caption, { marginTop: 4, textAlign: "center", maxWidth: 360 }]}>
                  {tr("Every change made in the shop will appear here: who did it, what changed and when.")}
                </Text>
              ) : null}
            </View>
          }
          ListFooterComponent={
            logs.length >= max ? (
              <Pressable onPress={() => setMax((m) => m + 200)} style={styles.more}>
                <Text style={styles.moreText}>{tr("Show older activity")}</Text>
              </Pressable>
            ) : undefined
          }
          renderItem={({ item: l, index, section }) => {
            const e = ENTITIES[l.collection];
            const st = ACTION_STYLE[l.action] ?? ACTION_STYLE.update;
            const d = toDate(l.at);
            const changes: any[] = l.changes ?? [];
            const expanded = !!open[l.id];
            const shown = expanded ? changes : changes.slice(0, 3);
            const isSystem = !l.actor?.uid;
            const route = e?.route && l.action !== "delete" ? e.route(l.docId) : null;
            return (
              <View style={[styles.row, index === 0 && styles.rowFirst, index === section.data.length - 1 && styles.rowLast]}>
                <View style={[styles.avatar, isSystem && { backgroundColor: colors.background }]}>
                  {isSystem ? (
                    <Icon name="hardware-chip-outline" size={18} color={colors.inkSoft} />
                  ) : (
                    <Text style={styles.avatarText}>{initials(l.actor?.name)}</Text>
                  )}
                </View>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={type.body}>
                    <Text style={{ fontWeight: "700" }}>{isSystem ? tr("System") : l.actor?.name || "—"}</Text>
                    {l.actor?.role && l.actor.role !== "customer" ? <Text style={styles.roleTag}>{`  ${tr(VALUE_LABELS[l.actor.role] ?? l.actor.role)}`}</Text> : null}
                    <Text>{` ${sentence(l.action, e)} `}</Text>
                    {l.label ? (
                      <Text
                        style={route ? styles.link : { fontWeight: "600" }}
                        onPress={route ? () => router.push(route as Href) : undefined}
                      >
                        «{l.label}»
                      </Text>
                    ) : null}
                  </Text>

                  {shown.length ? (
                    <View style={styles.changes}>
                      {shown.map((c: any, i: number) => (
                        <View key={c.field + i} style={styles.change}>
                          <Text style={styles.field}>{tr(FIELD_LABELS[c.field] ?? c.field)}</Text>
                          {l.action === "create" || c.from === null ? null : (
                            <>
                              <Text style={styles.from} numberOfLines={expanded ? undefined : 1}>
                                {showValue(c.field, c.from)}
                              </Text>
                              <Icon name="arrow-forward" size={12} color={colors.muted} />
                            </>
                          )}
                          <Text style={styles.to} numberOfLines={expanded ? undefined : 1}>
                            {showValue(c.field, c.to)}
                          </Text>
                        </View>
                      ))}
                      {changes.length > 3 ? (
                        <Pressable onPress={() => setOpen((o) => ({ ...o, [l.id]: !expanded }))}>
                          <Text style={styles.toggle}>{expanded ? tr("Show less") : `+${changes.length - 3} ${tr("more changes")}`}</Text>
                        </Pressable>
                      ) : null}
                    </View>
                  ) : null}

                  <View style={styles.meta}>
                    <View style={[styles.action, { backgroundColor: st.bg }]}>
                      <Icon name={e?.icon ?? "ellipse-outline"} size={12} color={st.color} />
                      <Text style={[styles.actionText, { color: st.color }]}>{e ? (fr() ? e.fr : e.en) : l.collection}</Text>
                    </View>
                    <Text style={type.caption}>{d ? formatTime(d) : ""}</Text>
                    {l.actor?.email && !isSystem ? (
                      <Text style={[type.caption, { flexShrink: 1 }]} numberOfLines={1}>
                        · {l.actor.email}
                      </Text>
                    ) : null}
                  </View>
                </View>
              </View>
            );
          }}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.background },
  column: { width: "100%", maxWidth: 900, alignSelf: "center" },
  toolbar: {
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  searchBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    backgroundColor: colors.background,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    height: 44,
  },
  searchInput: { flex: 1, fontSize: 15, color: colors.ink, ...(Platform.OS === "web" ? ({ outlineStyle: "none" } as any) : null) },
  tab: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  tabActive: { backgroundColor: colors.inverse, borderColor: colors.inverse },
  tabText: { fontSize: 14, fontWeight: "600", color: colors.inkSoft },
  day: { ...type.label, textTransform: "capitalize", marginTop: spacing.lg, marginBottom: spacing.sm },
  row: {
    flexDirection: "row",
    gap: spacing.md,
    padding: spacing.lg,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderTopWidth: 0,
    borderColor: colors.border,
  },
  rowFirst: { borderTopWidth: 1, borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg },
  rowLast: { borderBottomLeftRadius: radius.lg, borderBottomRightRadius: radius.lg },
  avatar: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: colors.primarySoft,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: { color: colors.primaryDark, fontWeight: "800", fontSize: 13 },
  roleTag: { fontSize: 11, fontWeight: "700", color: colors.primaryDark },
  link: { color: colors.primaryDark, fontWeight: "600" },
  changes: {
    marginTop: spacing.sm,
    backgroundColor: colors.background,
    borderRadius: radius.md,
    padding: spacing.sm,
    gap: 6,
  },
  change: { flexDirection: "row", alignItems: "center", gap: 6, flexWrap: "wrap" },
  field: { fontSize: 12, fontWeight: "700", color: colors.inkSoft, minWidth: 80 },
  from: { fontSize: 13, color: colors.muted, textDecorationLine: "line-through", flexShrink: 1 },
  to: { fontSize: 13, color: colors.ink, fontWeight: "600", flexShrink: 1 },
  toggle: { fontSize: 12, fontWeight: "700", color: colors.primaryDark, marginTop: 2 },
  meta: { flexDirection: "row", alignItems: "center", gap: spacing.sm, marginTop: spacing.sm },
  action: { flexDirection: "row", alignItems: "center", gap: 4, borderRadius: radius.pill, paddingHorizontal: 8, paddingVertical: 2 },
  actionText: { fontSize: 11, fontWeight: "700", textTransform: "capitalize" },
  empty: { alignItems: "center", paddingVertical: spacing.xxl * 2, paddingHorizontal: spacing.lg },
  more: { alignSelf: "center", marginTop: spacing.lg, paddingHorizontal: spacing.lg, paddingVertical: spacing.sm, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface },
  moreText: { fontWeight: "700", color: colors.inkSoft },
});
