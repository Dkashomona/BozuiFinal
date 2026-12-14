import { View, Text, StyleSheet, ScrollView, Image, ActivityIndicator } from "react-native";
import { useLocalSearchParams, router } from "expo-router";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { doc, onSnapshot } from "firebase/firestore";
import { db } from "@/src/services/firebase";
import AdminHeader from "@/src/components/admin/AdminHeader";
import { useAuth } from "@/src/store/authStore";
import { requestRefund } from "@/src/services/refundService";
import { CARD_PAYMENTS_ENABLED } from "@/src/config/payments";
import { Button, Card, EmptyState, ScreenHeader, StatusBadge, TextField } from "@/src/components/ui";
import { Line } from "@/src/components/cart/CartSummary";
import { colors, radius, spacing, type, webColumn } from "@/src/theme";
import { formatDate, formatPrice } from "@/src/utils/format";
import { formatAddressLines, isCompleteAddress } from "@/src/utils/address";

export default function OrderDetails() {
  const { t } = useTranslation();
  const params = useLocalSearchParams();
  const orderId = typeof params.id === "string" ? params.id : Array.isArray(params.id) ? params.id[0] : null;
  const { uid, role } = useAuth();
  const isAdmin = role === "admin" || role === "staff";

  const [order, setOrder] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [refund, setRefund] = useState<any | null>(null);
  const [refundReason, setRefundReason] = useState("");
  const [requestingRefund, setRequestingRefund] = useState(false);
  const [refundError, setRefundError] = useState<string | null>(null);

  /* ------------------ ORDER (live, so payment status updates) ------------------ */
  useEffect(() => {
    if (!orderId || !uid) {
      if (!uid) setLoading(false);
      return;
    }
    setLoading(true);
    return onSnapshot(
      doc(db, "orders", orderId),
      (snap) => {
        setOrder(snap.exists() ? snap.data() : null);
        setLoading(false);
      },
      () => {
        setOrder(null);
        setLoading(false);
      }
    );
  }, [orderId, uid]);

  /* ------------------ REFUND REQUEST ------------------ */
  useEffect(() => {
    if (!uid || !orderId || isAdmin) return;
    return onSnapshot(
      doc(db, "refundRequests", `${uid}_${orderId}`),
      (snap) => setRefund(snap.exists() ? { id: snap.id, ...snap.data() } : null),
      () => setRefund(null)
    );
  }, [uid, orderId, isAdmin]);

  const header = isAdmin ? <AdminHeader title={t("order.title")} /> : <ScreenHeader title={t("order.title")} />;

  if (loading) {
    return (
      <View style={styles.page}>
        {header}
        <ActivityIndicator color={colors.primary} style={{ marginTop: spacing.xxl }} />
      </View>
    );
  }

  if (!order) {
    return (
      <View style={styles.page}>
        {header}
        <EmptyState
          icon="receipt-outline"
          title={t("order.notFound")}
          actionLabel={t("success.keepShopping")}
          onAction={() => router.replace("/")}
        />
      </View>
    );
  }

  const canRequestRefund =
    !isAdmin && !!order.paymentIntentId && ["paid", "delivered"].includes(order.status) && !refund;

  async function handleRequestRefund() {
    if (!orderId) return;
    setRequestingRefund(true);
    setRefundError(null);
    try {
      await requestRefund({ orderId, reason: refundReason.trim().slice(0, 1000) });
      setRefundReason("");
    } catch {
      setRefundError(t("common.tryAgain"));
    } finally {
      setRequestingRefund(false);
    }
  }

  return (
    <View style={styles.page}>
      {header}

      <ScrollView contentContainerStyle={styles.content}>
        <Card>
          <View style={styles.topRow}>
            <View style={{ flex: 1 }}>
              <Text style={type.caption}>{t("order.number")}</Text>
              <Text style={type.bodyStrong} selectable>
                {orderId}
              </Text>
              {order.createdAt ? <Text style={type.caption}>{formatDate(order.createdAt, true)}</Text> : null}
            </View>
            <StatusBadge status={order.status} />
          </View>
        </Card>

        <Text style={styles.section}>{t("checkout.items")}</Text>
        <Card style={{ gap: spacing.md }}>
          {order.items?.map((item: any, i: number) => {
            const unit = Number(item.unitPrice ?? item.price) || 0;
            return (
              <View key={i} style={styles.itemRow}>
                {item.image ? <Image source={{ uri: item.image }} style={styles.thumb} /> : <View style={styles.thumb} />}
                <View style={{ flex: 1 }}>
                  <Text style={type.bodyStrong} numberOfLines={2}>
                    {item.name}
                  </Text>
                  <Text style={type.caption}>
                    {t("common.qty", { count: item.qty })} × {formatPrice(unit)}
                    {item.size || item.color ? ` · ${[item.size, item.color].filter(Boolean).join(" · ")}` : ""}
                  </Text>
                </View>
                <Text style={type.bodyStrong}>{formatPrice(item.qty * unit)}</Text>
              </View>
            );
          })}
        </Card>

        <Card style={{ marginTop: spacing.lg }}>
          {typeof order.subtotal === "number" ? <Line label={t("summary.subtotal")} value={formatPrice(order.subtotal)} /> : null}
          {order.discount > 0 ? (
            <Line label={t("summary.discount")} value={`− ${formatPrice(order.discount)}`} color={colors.success} />
          ) : null}
          {typeof order.shipping === "number" ? (
            <Line label={t("summary.shipping")} value={order.shipping === 0 ? t("summary.free") : formatPrice(order.shipping)} />
          ) : null}
          {order.tax > 0 ? <Line label={t("summary.tax")} value={formatPrice(order.tax)} /> : null}
          <View style={styles.divider} />
          <Line label={t("summary.total")} value={formatPrice(order.total)} strong />
          {order.paymentMethod === "cash" ? (
            <Line
              label={t("checkout.cashOnDelivery")}
              value={order.paymentStatus === "paid" ? t("order.cashPaid") : t("order.cashToPay")}
              color={order.paymentStatus === "paid" ? colors.success : colors.warning}
            />
          ) : null}
        </Card>

        {isCompleteAddress(order.address) ? (
          <>
            <Text style={styles.section}>{t("checkout.deliverTo")}</Text>
            <Card>
              {formatAddressLines(order.address).map((l, i) => (
                <Text key={i} style={i === 0 ? type.bodyStrong : type.body}>
                  {l}
                </Text>
              ))}
            </Card>
          </>
        ) : null}

        <View style={{ marginTop: spacing.xl, gap: spacing.md }}>
          {order.status === "pending" && !isAdmin && CARD_PAYMENTS_ENABLED ? (
            <Button
              title={t("order.payNow")}
              icon="lock-closed-outline"
              onPress={() => router.push({ pathname: "/checkout/payment", params: { orderId: orderId! } })}
            />
          ) : null}
          <Button
            title={t("order.track")}
            variant="secondary"
            icon="cube-outline"
            onPress={() => router.push({ pathname: "/order/tracking", params: { orderId: orderId! } })}
          />
        </View>

        {refund ? (
          <View style={styles.refundBox}>
            <Text style={[type.bodyStrong, { color: colors.info }]}>
              {t("order.refundStatus", { status: t(`refundStatus.${refund.status}`, { defaultValue: refund.status }) })}
            </Text>
          </View>
        ) : null}

        {canRequestRefund ? (
          <Card style={{ marginTop: spacing.xl }}>
            <Text style={[type.heading, { marginBottom: spacing.md }]}>{t("order.refundTitle")}</Text>
            <TextField
              value={refundReason}
              onChangeText={setRefundReason}
              placeholder={t("order.refundPlaceholder")}
              multiline
              maxLength={1000}
              style={{ minHeight: 96, textAlignVertical: "top" }}
              error={refundError}
            />
            <Button title={t("order.refundButton")} variant="danger" onPress={handleRequestRefund} loading={requestingRefund} />
          </Card>
        ) : null}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  page: {
    ...webColumn(), flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.lg, paddingBottom: spacing.xxl },
  topRow: { flexDirection: "row", alignItems: "flex-start", gap: spacing.md },
  section: { ...type.label, textTransform: "uppercase", letterSpacing: 0.6, marginTop: spacing.xl, marginBottom: spacing.sm },
  itemRow: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  thumb: { width: 52, height: 52, borderRadius: radius.sm, backgroundColor: colors.background },
  divider: { height: StyleSheet.hairlineWidth, backgroundColor: colors.border, marginVertical: spacing.sm },
  refundBox: { marginTop: spacing.lg, backgroundColor: colors.infoSoft, padding: spacing.md, borderRadius: radius.md },
});
