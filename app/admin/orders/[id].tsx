// app/admin/orders/[id].tsx
// Admin order detail: status, next step, payment, items, customer, tracking.
import { useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useTranslation } from "react-i18next";
import { doc, onSnapshot, updateDoc } from "firebase/firestore";
import { db } from "@/src/services/firebase";
import AdminHeader from "@/src/components/admin/AdminHeader";
import { Button, Card, StatusBadge } from "@/src/components/ui";
import { Icon } from "@/src/components/icons/Icon";
import { colors, radius, spacing, type, webColumn } from "@/src/theme";
import { formatDate, formatPrice } from "@/src/utils/format";
import { formatAddressLines } from "@/src/utils/address";
import { tr } from "@/src/i18n/phrases";

const STEPS = ["placed", "processing", "shipped", "delivered"] as const;

/** Alert.alert has no buttons on the web, so confirm with the browser there. */
function confirmAction(title: string, message: string, confirmLabel: string, onConfirm: () => void) {
  if (Platform.OS === "web") {
    if (window.confirm(`${title}\n\n${message}`)) onConfirm();
    return;
  }
  Alert.alert(title, message, [
    { text: tr("No"), style: "cancel" },
    { text: confirmLabel, style: "destructive", onPress: onConfirm },
  ]);
}

export default function OrderDetail() {
  const { t } = useTranslation();
  const { id } = useLocalSearchParams();
  const orderId = String(Array.isArray(id) ? id[0] : id);

  const [order, setOrder] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [tracking, setTracking] = useState("");
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => {
    if (!orderId) return;
    return onSnapshot(
      doc(db, "orders", orderId),
      (snap) => {
        if (snap.exists()) {
          const data = { id: snap.id, ...snap.data() } as any;
          setOrder(data);
          setTracking((cur) => cur || data.trackingNumber || "");
        }
        setLoading(false);
      },
      () => setLoading(false)
    );
  }, [orderId]);

  const shortId = orderId.slice(0, 8).toUpperCase();

  if (loading || !order) {
    return (
      <View style={styles.page}>
        <AdminHeader title={tr("Order details")} />
        <View style={styles.center}>
          {loading ? <ActivityIndicator size="large" color={colors.primary} /> : <Text style={type.body}>{tr("Order not found")}</Text>}
        </View>
      </View>
    );
  }

  const status: string = order.status ?? "pending";
  const isCash = order.paymentMethod === "cash";
  const cashCollected = isCash && order.paymentStatus === "paid";
  const isRefundRequested = order.refundStatus === "requested";
  const closed = ["cancelled", "refunded", "expired", "failed"].includes(status);
  // Card orders can be worked on once Stripe confirmed payment; cash orders straight away.
  const workable = ["paid", "processing", "shipped", "delivered"].includes(status) && !closed;
  const stepIndex = status === "delivered" ? 3 : status === "shipped" ? 2 : status === "processing" ? 1 : 0;

  async function run(key: string, fn: () => Promise<any>) {
    setBusy(key);
    try {
      await fn();
    } catch (e: any) {
      const msg = e?.message ?? tr("Could not save.");
      Platform.OS === "web" ? window.alert(msg) : Alert.alert(tr("Error"), msg);
    } finally {
      setBusy(null);
    }
  }

  const setStatus = (next: string) => run(next, () => updateDoc(doc(db, "orders", orderId), { status: next }));

  const saveTracking = () =>
    run("tracking", () =>
      updateDoc(doc(db, "orders", orderId), {
        trackingNumber: tracking.trim(),
        ...(status === "paid" || status === "processing" ? { status: "shipped" } : {}),
      })
    );

  const markCash = () =>
    run("cash", () =>
      updateDoc(doc(db, "orders", orderId), {
        paymentStatus: "paid",
        cashCollectedAt: new Date(),
        status: "delivered",
      })
    );

  const cancelOrder = () =>
    confirmAction(
      tr("Cancel Order"),
      tr("Cancel this cash order? Put the items back in stock from Inventory."),
      tr("Cancel Order"),
      () => run("cancel", () => updateDoc(doc(db, "orders", orderId), { status: "cancelled", cancelledAt: new Date() }))
    );

  const approveRefund = () =>
    confirmAction(tr("Approve Refund"), tr("This will process a Stripe refund. Continue?"), tr("Approve"), () =>
      run("refund", () =>
        updateDoc(doc(db, "refundRequests", order.refundRequestId), { status: "approved", approvedAt: new Date() })
      )
    );

  const rejectRefund = () =>
    run("reject", () =>
      updateDoc(doc(db, "refundRequests", order.refundRequestId), { status: "rejected", rejectedAt: new Date() })
    );

  // The one obvious next action for this order.
  let next: { label: string; icon: string; onPress: () => void; key: string } | null = null;
  if (workable && !isRefundRequested) {
    if (status === "paid") next = { key: "processing", label: tr("Start preparing"), icon: "construct-outline", onPress: () => setStatus("processing") };
    else if (status === "processing") next = { key: "shipped", label: tr("Mark as shipped"), icon: "car-outline", onPress: () => setStatus("shipped") };
    else if (status === "shipped") {
      next = isCash && !cashCollected
        ? { key: "cash", label: tr("Delivered and cash received"), icon: "cash-outline", onPress: markCash }
        : { key: "delivered", label: tr("Mark as delivered"), icon: "checkmark-done-outline", onPress: () => setStatus("delivered") };
    } else if (status === "delivered" && isCash && !cashCollected) {
      next = { key: "cash", label: tr("Cash received"), icon: "cash-outline", onPress: markCash };
    }
  }

  const address = order.address ?? {};
  const phone: string | undefined = address.phone;
  const items: any[] = Array.isArray(order.items) ? order.items : [];

  return (
    <View style={styles.page}>
      <AdminHeader title={`${tr("Order")} #${shortId}`} />

      <ScrollView contentContainerStyle={styles.content}>
        {/* SUMMARY */}
        <Card>
          <View style={styles.rowBetween}>
            <View style={{ flex: 1 }}>
              <Text style={type.caption}>{formatDate(order.createdAt, true)}</Text>
              <Text style={[type.display, { marginTop: 2 }]}>{formatPrice(order.total ?? 0)}</Text>
            </View>
            <StatusBadge status={status} />
          </View>

          <View style={[styles.payment, { backgroundColor: isCash ? (cashCollected ? colors.successSoft : colors.warningSoft) : colors.infoSoft }]}>
            <Icon
              name={isCash ? "cash-outline" : "card-outline"}
              size={18}
              color={isCash ? (cashCollected ? colors.success : colors.warning) : colors.info}
            />
            <Text style={[type.bodyStrong, { color: isCash ? (cashCollected ? colors.success : colors.warning) : colors.info, flex: 1 }]}>
              {isCash
                ? `${tr("Cash on delivery")} · ${cashCollected ? tr("Cash received") : `${tr("To collect")} ${formatPrice(order.total ?? 0)}`}`
                : order.paymentIntentId
                  ? tr("Paid by card (Stripe)")
                  : tr("Awaiting card payment")}
            </Text>
          </View>
        </Card>

        {/* PROGRESS */}
        {!closed && (
          <Card style={{ marginTop: spacing.lg }}>
            <View style={styles.steps}>
              {STEPS.map((s, i) => {
                const done = i <= stepIndex;
                return (
                  <View key={s} style={styles.step}>
                    <View style={styles.stepTrack}>
                      <View style={[styles.stepLine, { opacity: i === 0 ? 0 : 1, backgroundColor: i <= stepIndex ? colors.primary : colors.border }]} />
                      <View style={[styles.stepDot, done && styles.stepDotDone]}>
                        {done ? <Icon name="checkmark" size={14} color={colors.onPrimary} /> : null}
                      </View>
                      <View
                        style={[
                          styles.stepLine,
                          { opacity: i === STEPS.length - 1 ? 0 : 1, backgroundColor: i < stepIndex ? colors.primary : colors.border },
                        ]}
                      />
                    </View>
                    <Text style={[type.caption, styles.stepLabel, done && { color: colors.ink, fontWeight: "600" }]}>
                      {s === "placed" ? tr("Placed") : t(`orderStatus.${s}`)}
                    </Text>
                  </View>
                );
              })}
            </View>

            {next ? (
              <Button
                title={next.label}
                icon={next.icon}
                onPress={next.onPress}
                loading={busy === next.key}
                style={{ marginTop: spacing.lg }}
              />
            ) : null}

            {workable && status !== "delivered" && (
              <View style={styles.secondaryActions}>
                {status === "processing" || status === "paid" ? null : (
                  <Pressable onPress={() => setStatus("processing")} hitSlop={6}>
                    <Text style={styles.link}>{tr("Back to preparing")}</Text>
                  </Pressable>
                )}
                {isCash && !cashCollected ? (
                  <Pressable onPress={cancelOrder} hitSlop={6}>
                    <Text style={[styles.link, { color: colors.danger }]}>{tr("Cancel Order")}</Text>
                  </Pressable>
                ) : null}
              </View>
            )}
          </Card>
        )}

        {/* REFUND REQUEST */}
        {isRefundRequested && (
          <Card style={{ marginTop: spacing.lg, borderColor: colors.warning, borderWidth: 1 }}>
            <Text style={type.heading}>{tr("Refund Requested")}</Text>
            {order.refundReason ? <Text style={[type.body, { marginTop: spacing.xs }]}>{order.refundReason}</Text> : null}
            <View style={styles.buttonRow}>
              <Button title={tr("Approve Refund")} onPress={approveRefund} loading={busy === "refund"} style={{ flex: 1 }} />
              <Button title={tr("Reject")} variant="danger" onPress={rejectRefund} loading={busy === "reject"} style={{ flex: 1 }} />
            </View>
          </Card>
        )}

        <View style={styles.columns}>
          {/* ITEMS */}
          <View style={styles.column}>
            <Text style={styles.section}>
              {tr("Items")} · {items.reduce((n, i) => n + (Number(i.qty) || 0), 0)}
            </Text>
            <Card style={{ gap: spacing.md }}>
              {items.map((item, idx) => (
                <View key={`${item.id}-${idx}`} style={styles.itemRow}>
                  {item.image ? <Image source={{ uri: item.image }} style={styles.thumb} /> : <View style={styles.thumb} />}
                  <View style={{ flex: 1 }}>
                    <Text style={type.bodyStrong} numberOfLines={2}>
                      {item.name}
                    </Text>
                    <Text style={type.caption}>
                      {[item.color, item.size].filter(Boolean).join(" · ")}
                      {item.color || item.size ? " · " : ""}
                      {item.qty} × {formatPrice(Number(item.price) || 0)}
                    </Text>
                  </View>
                  <Text style={type.bodyStrong}>{formatPrice((Number(item.price) || 0) * (Number(item.qty) || 0))}</Text>
                </View>
              ))}
              <View style={styles.divider} />
              <Totals order={order} />
            </Card>
          </View>

          {/* CUSTOMER + TRACKING */}
          <View style={styles.column}>
            <Text style={styles.section}>{tr("Delivery")}</Text>
            <Card>
              {formatAddressLines(address).map((line, i) => (
                <Text key={i} style={i === 0 ? type.bodyStrong : type.body}>
                  {line}
                </Text>
              ))}
              {phone ? (
                <View style={styles.buttonRow}>
                  <Button
                    title={tr("Call")}
                    icon="call-outline"
                    variant="secondary"
                    style={{ flex: 1 }}
                    onPress={() => Linking.openURL(`tel:${phone.replace(/[^\d+]/g, "")}`)}
                  />
                  <Button
                    title="WhatsApp"
                    icon="logo-whatsapp"
                    variant="secondary"
                    style={{ flex: 1 }}
                    onPress={() => Linking.openURL(`https://wa.me/${phone.replace(/\D/g, "")}`)}
                  />
                </View>
              ) : null}
            </Card>

            {workable && (
              <>
                <Text style={styles.section}>{tr("Tracking Number")}</Text>
                <Card>
                  <TextInput
                    placeholder={tr("Enter tracking number...")}
                    placeholderTextColor={colors.muted}
                    value={tracking}
                    onChangeText={setTracking}
                    style={styles.input}
                  />
                  <Button
                    title={tr("Save Tracking")}
                    variant="secondary"
                    icon="save-outline"
                    onPress={saveTracking}
                    loading={busy === "tracking"}
                    disabled={!tracking.trim() || tracking.trim() === (order.trackingNumber ?? "")}
                    style={{ marginTop: spacing.md }}
                  />
                </Card>
              </>
            )}

            <Text style={[type.caption, { marginTop: spacing.lg }]}>
              {tr("Order ID")}: {orderId}
            </Text>
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

function Totals({ order }: { order: any }) {
  const { t } = useTranslation();
  const row = (label: string, value: string, strong = false, color?: string) => (
    <View style={styles.rowBetween} key={label}>
      <Text style={[strong ? type.bodyStrong : type.body, { color: color ?? (strong ? colors.ink : colors.inkSoft) }]}>{label}</Text>
      <Text style={[strong ? type.bodyStrong : type.body, color ? { color } : null]}>{value}</Text>
    </View>
  );
  return (
    <View style={{ gap: 4 }}>
      {typeof order.subtotal === "number" && row(t("summary.subtotal"), formatPrice(order.subtotal))}
      {order.discount > 0 && row(t("summary.discount"), `− ${formatPrice(order.discount)}`, false, colors.success)}
      {typeof order.shipping === "number" &&
        row(t("summary.shipping"), order.shipping === 0 ? t("summary.free") : formatPrice(order.shipping))}
      {order.tax > 0 && row(t("summary.tax"), formatPrice(order.tax))}
      {row(t("summary.total"), formatPrice(order.total ?? 0), true)}
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.background },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  content: { padding: spacing.lg, paddingBottom: spacing.xxl, ...webColumn(1100) },
  rowBetween: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: spacing.md },
  payment: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    marginTop: spacing.lg,
    padding: spacing.md,
    borderRadius: radius.sm,
  },
  steps: { flexDirection: "row" },
  step: { flex: 1, alignItems: "center" },
  stepTrack: { flexDirection: "row", alignItems: "center", alignSelf: "stretch" },
  stepLine: { flex: 1, height: 3, borderRadius: 2 },
  stepDot: {
    width: 26,
    height: 26,
    borderRadius: radius.pill,
    borderWidth: 2,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    alignItems: "center",
    justifyContent: "center",
  },
  stepDotDone: { backgroundColor: colors.primary, borderColor: colors.primary },
  stepLabel: { marginTop: spacing.sm, textAlign: "center" },
  secondaryActions: { flexDirection: "row", justifyContent: "center", gap: spacing.xl, marginTop: spacing.md },
  link: { color: colors.primary, fontWeight: "700" },
  buttonRow: { flexDirection: "row", gap: spacing.md, marginTop: spacing.md },
  columns: { flexDirection: "row", flexWrap: "wrap", gap: spacing.lg },
  column: { flexGrow: 1, flexBasis: 340 },
  section: { ...type.label, textTransform: "uppercase", letterSpacing: 0.6, marginTop: spacing.xl, marginBottom: spacing.sm },
  itemRow: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  thumb: { width: 52, height: 52, borderRadius: radius.sm, backgroundColor: colors.background },
  divider: { height: StyleSheet.hairlineWidth, backgroundColor: colors.border },
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    fontSize: 15,
    color: colors.ink,
    backgroundColor: colors.surface,
  },
});
