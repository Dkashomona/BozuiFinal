import { View, Text, StyleSheet, ScrollView, Image, Pressable } from "react-native";
import { useEffect, useState } from "react";
import { router } from "expo-router";
import { useTranslation } from "react-i18next";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAuth } from "@/src/store/authStore";
import { useCartStore } from "@/src/store/cartStore";
import { createOrder, quoteOrder, OrderQuote } from "@/api/orders";
import { Button, Card, EmptyState, ScreenHeader } from "@/src/components/ui";
import { Line } from "@/src/components/cart/CartSummary";
import { Icon } from "@/src/components/icons/Icon";
import { colors, radius, spacing, type, webColumn } from "@/src/theme";
import { formatPrice } from "@/src/utils/format";
import { formatAddressLines, isCompleteAddress } from "@/src/utils/address";
import { CARD_PAYMENTS_ENABLED } from "@/src/config/payments";

/**
 * One review screen: address → items → server-confirmed total → pay.
 */
export default function CheckoutScreen() {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const { currentUser, uid, loading: authLoading } = useAuth();
  const items = useCartStore((s) => s.items);
  const [placing, setPlacing] = useState(false);
  const [quote, setQuote] = useState<OrderQuote | null>(null);
  const [error, setError] = useState<string | null>(null);

  const address = currentUser?.address;
  const hasAddress = isCompleteAddress(address);

  // Ask the server for the exact total (discounts, tax, shipping).
  useEffect(() => {
    if (!uid || !hasAddress || items.length === 0) return;
    let cancelled = false;
    setQuote(null);
    quoteOrder(items, address)
      .then((q) => !cancelled && setQuote(q))
      .catch((err) => {
        // Older deployments may not have quoteOrder yet — fall back to the estimate.
        console.warn("quoteOrder unavailable:", err?.message);
      });
    return () => {
      cancelled = true;
    };
  }, [uid, hasAddress, items, address]);

  if (authLoading) return <View style={styles.page} />;

  if (!uid) {
    return (
      <View style={styles.page}>
        <ScreenHeader title={t("checkout.title")} />
        <EmptyState
          icon="lock-closed-outline"
          title={t("checkout.signInTitle")}
          message={t("checkout.signInMessage")}
          actionLabel={t("common.signIn")}
          onAction={() => router.push({ pathname: "/login", params: { redirect: "checkout" } })}
        />
      </View>
    );
  }

  if (items.length === 0) {
    return (
      <View style={styles.page}>
        <ScreenHeader title={t("checkout.title")} />
        <EmptyState
          icon="bag-handle-outline"
          title={t("checkout.emptyCart")}
          actionLabel={t("cart.startShopping")}
          onAction={() => router.replace("/")}
        />
      </View>
    );
  }

  const estimateSubtotal = items.reduce((s, i) => s + i.price * i.qty, 0);

  async function placeOrder() {
    if (placing || !hasAddress) return;
    setPlacing(true);
    setError(null);
    try {
      const method = CARD_PAYMENTS_ENABLED ? "card" : "cash";
      const res = await createOrder(items, address, method);
      if (!res?.orderId) throw new Error("no orderId");
      if (method === "card") {
        router.push({ pathname: "/checkout/payment", params: { orderId: res.orderId } });
      } else {
        router.replace({ pathname: "/checkout/success", params: { orderId: res.orderId } });
      }
    } catch (err: any) {
      console.error("Order creation failed:", err);
      // Server messages for stock problems are safe to show; others are generic.
      const msg = err?.code === "functions/failed-precondition" && err?.message ? err.message : t("common.tryAgain");
      setError(`${t("checkout.orderFailed")} ${msg}`);
    } finally {
      setPlacing(false);
    }
  }

  return (
    <View style={styles.page}>
      <ScreenHeader title={t("checkout.title")} />

      <ScrollView contentContainerStyle={styles.content}>
        {/* ADDRESS */}
        <Text style={styles.section}>{t("checkout.deliverTo")}</Text>
        {hasAddress ? (
          <Card style={styles.addressCard}>
            <Icon name="location-outline" size={20} color={colors.primary} />
            <View style={{ flex: 1 }}>
              {formatAddressLines(address).map((line, i) => (
                <Text key={i} style={i === 0 ? type.bodyStrong : type.body}>
                  {line}
                </Text>
              ))}
            </View>
            <Pressable
              accessibilityRole="button"
              hitSlop={8}
              onPress={() => router.push({ pathname: "/profile/address", params: { next: "checkout" } })}
            >
              <Text style={styles.link}>{t("checkout.changeAddress")}</Text>
            </Pressable>
          </Card>
        ) : (
          <Card>
            <Text style={[type.body, { marginBottom: spacing.md }]}>{t("checkout.addressRequired")}</Text>
            <Button
              title={t("checkout.addAddress")}
              variant="secondary"
              icon="location-outline"
              onPress={() => router.push({ pathname: "/profile/address", params: { next: "checkout" } })}
            />
          </Card>
        )}

        {/* ITEMS */}
        <Text style={styles.section}>
          {t("checkout.items")} · {t("common.items", { count: items.reduce((n, i) => n + i.qty, 0) })}
        </Text>
        <Card style={{ gap: spacing.md }}>
          {items.map((item) => (
            <View key={`${item.id}-${item.size ?? ""}-${item.color ?? ""}`} style={styles.itemRow}>
              {item.image ? <Image source={{ uri: item.image }} style={styles.thumb} /> : <View style={styles.thumb} />}
              <View style={{ flex: 1 }}>
                <Text style={type.bodyStrong} numberOfLines={1}>
                  {item.name}
                </Text>
                <Text style={type.caption}>{t("common.qty", { count: item.qty })}</Text>
              </View>
              <Text style={type.bodyStrong}>{formatPrice(item.price * item.qty)}</Text>
            </View>
          ))}
        </Card>

        {/* TOTALS */}
        <Card style={{ marginTop: spacing.lg }}>
          {quote ? (
            <>
              <Line label={t("summary.subtotal")} value={formatPrice(quote.subtotal)} />
              {quote.discount > 0 && (
                <Line label={t("summary.discount")} value={`− ${formatPrice(quote.discount)}`} color={colors.success} />
              )}
              <Line
                label={t("summary.shipping")}
                value={quote.shipping === 0 ? t("summary.free") : formatPrice(quote.shipping)}
              />
              {quote.tax > 0 && <Line label={t("summary.tax")} value={formatPrice(quote.tax)} />}
              <View style={styles.divider} />
              <Line label={t("summary.total")} value={formatPrice(quote.total)} strong />
            </>
          ) : (
            <>
              <Line label={t("summary.subtotal")} value={formatPrice(estimateSubtotal)} />
              <Text style={[type.caption, { marginTop: spacing.xs }]}>{t("summary.estimateNote")}</Text>
            </>
          )}
        </Card>

        {/* PAYMENT METHOD */}
        {!CARD_PAYMENTS_ENABLED && (
          <>
            <Text style={styles.section}>{t("checkout.paymentMethod")}</Text>
            <Card style={styles.addressCard}>
              <Icon name="cash-outline" size={22} color={colors.success} />
              <View style={{ flex: 1 }}>
                <Text style={type.bodyStrong}>{t("checkout.cashOnDelivery")}</Text>
                <Text style={type.caption}>{t("checkout.cashOnDeliveryHint")}</Text>
              </View>
              <Icon name="checkmark-circle" size={22} color={colors.primary} />
            </Card>
          </>
        )}

        {error ? <Text style={styles.error}>{error}</Text> : null}
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: insets.bottom + spacing.md }]}>
        <Button
          title={(() => {
            const label = CARD_PAYMENTS_ENABLED ? t("checkout.pay") : t("checkout.placeOrder");
            return quote ? `${label} · ${formatPrice(quote.total)}` : label;
          })()}
          icon={CARD_PAYMENTS_ENABLED ? "lock-closed-outline" : "bag-check-outline"}
          onPress={placeOrder}
          loading={placing}
          disabled={!hasAddress}
        />
        <View style={styles.secureRow}>
          <Icon name="shield-checkmark-outline" size={14} color={colors.muted} />
          <Text style={[type.caption, { flex: 1 }]}>
            {CARD_PAYMENTS_ENABLED ? t("checkout.securePayment") : t("checkout.cashNote")}
          </Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  page: {
    ...webColumn(), flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.lg, paddingBottom: spacing.xxl },
  section: { ...type.label, textTransform: "uppercase", letterSpacing: 0.6, marginTop: spacing.lg, marginBottom: spacing.sm },
  addressCard: { flexDirection: "row", gap: spacing.md, alignItems: "flex-start" },
  link: { color: colors.primary, fontWeight: "700" },
  itemRow: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  thumb: { width: 48, height: 48, borderRadius: radius.sm, backgroundColor: colors.background },
  divider: { height: StyleSheet.hairlineWidth, backgroundColor: colors.border, marginVertical: spacing.sm },
  error: { ...type.body, color: colors.danger, marginTop: spacing.md },
  footer: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    backgroundColor: colors.surface,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  secureRow: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: spacing.sm },
});
