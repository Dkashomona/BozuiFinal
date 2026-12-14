import { useEffect, useState } from "react";
import { View, Text, StyleSheet, ActivityIndicator } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { useTranslation } from "react-i18next";
import { doc, onSnapshot } from "firebase/firestore";
import { db } from "../../src/services/firebase";
import { useCartStore } from "../../src/store/cartStore";
import { useAuth } from "@/src/store/authStore";
import { Button } from "@/src/components/ui";
import { Icon } from "@/src/components/icons/Icon";
import { colors, radius, spacing, type } from "@/src/theme";
import { formatPrice } from "@/src/utils/format";

/**
 * Shown after Stripe. The order is ONLY marked as paid by the Stripe
 * webhook on the server — this screen just watches the order status.
 */
export default function SuccessScreen() {
  const { t } = useTranslation();
  const params = useLocalSearchParams();
  const orderId = String((Array.isArray(params.orderId) ? params.orderId[0] : params.orderId) ?? "");
  const { uid } = useAuth();
  const clearCart = useCartStore((s) => s.clearCart);
  const [status, setStatus] = useState<"loading" | "paid" | "pending" | "missing">("loading");
  const [cash, setCash] = useState<{ total: number } | null>(null);

  useEffect(() => {
    if (!orderId || !uid) {
      if (!orderId) setStatus("missing");
      return;
    }
    return onSnapshot(
      doc(db, "orders", orderId),
      (snap) => {
        if (!snap.exists()) return setStatus("missing");
        const s = snap.data().status;
        if (snap.data().paymentMethod === "cash" && s !== "cancelled") {
          // Cash on delivery: nothing to pay now, the order is confirmed.
          setCash({ total: Number(snap.data().total) || 0 });
          setStatus("paid");
          clearCart();
          return;
        }
        if (s === "paid" || s === "processing" || s === "shipped" || s === "delivered") {
          setStatus("paid");
          clearCart();
        } else {
          setStatus("pending");
        }
      },
      () => setStatus("missing")
    );
  }, [orderId, uid, clearCart]);

  const paid = status === "paid";

  return (
    <View style={styles.page}>
      {status === "loading" ? (
        <>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={[type.body, styles.msg]}>{t("success.checking")}</Text>
        </>
      ) : (
        <>
          <View style={[styles.icon, { backgroundColor: paid ? colors.successSoft : colors.warningSoft }]}>
            <Icon
              name={paid ? "checkmark-circle" : status === "missing" ? "close-circle-outline" : "time-outline"}
              size={40}
              color={paid ? colors.success : colors.warning}
            />
          </View>
          <Text style={[type.title, { textAlign: "center" }]}>
            {cash ? t("success.cashTitle") : paid ? t("success.paidTitle") : status === "missing" ? t("success.missing") : t("success.pendingTitle")}
          </Text>
          {status !== "missing" ? (
            <Text style={[type.body, styles.msg]}>{cash
                ? t("success.cashMessage", { total: formatPrice(cash.total) })
                : paid
                  ? t("success.paidMessage")
                  : t("success.pendingMessage")}</Text>
          ) : null}

          <View style={styles.actions}>
            {status !== "missing" ? (
              <Button title={t("success.viewOrder")} onPress={() => router.replace(`/order/${orderId}`)} />
            ) : null}
            <Button title={t("success.keepShopping")} variant="secondary" onPress={() => router.replace("/")} />
          </View>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  page: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: spacing.xl,
    backgroundColor: colors.background,
  },
  icon: {
    width: 80,
    height: 80,
    borderRadius: radius.pill,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: spacing.lg,
  },
  msg: { color: colors.inkSoft, textAlign: "center", marginTop: spacing.sm, maxWidth: 360 },
  actions: { alignSelf: "stretch", maxWidth: 420, width: "100%", marginTop: spacing.xl, gap: spacing.md },
});
