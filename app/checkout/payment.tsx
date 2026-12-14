import { View, Text, ActivityIndicator, StyleSheet, Platform, Linking } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { createCheckoutSession } from "../../api/orders";
import { auth, authReady } from "@/src/services/firebase";
import { Button, EmptyState } from "@/src/components/ui";
import { colors, spacing, type } from "@/src/theme";

/** Only ever send the user to Stripe's own checkout pages. */
function isStripeCheckoutUrl(url: string) {
  try {
    const u = new URL(url);
    return u.protocol === "https:" && (u.hostname === "checkout.stripe.com" || u.hostname.endsWith(".stripe.com"));
  } catch {
    return false;
  }
}

export default function PaymentScreen() {
  const { t } = useTranslation();
  const { orderId } = useLocalSearchParams();
  const id = Array.isArray(orderId) ? orderId[0] : orderId;
  const [failed, setFailed] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function startPayment() {
      try {
        await authReady; // wait for auth persistence on web

        if (!auth.currentUser) {
          setFailed(t("checkout.loginRequired"));
          return;
        }

        const session = await createCheckoutSession(id!);
        if (!session?.url || !isStripeCheckoutUrl(session.url)) {
          throw new Error("Invalid checkout URL");
        }

        if (Platform.OS === "web") {
          window.location.href = session.url;
          return;
        }

        await Linking.openURL(session.url);
        // When the user comes back to the app, show the order status screen.
        if (!cancelled) router.replace({ pathname: "/checkout/success", params: { orderId: id! } });
      } catch (err: any) {
        if (cancelled) return;
        console.error("Payment error:", err);
        setFailed(t("checkout.paymentFailedMessage"));
      }
    }

    if (id) startPayment();
    else setFailed(t("checkout.paymentFailedMessage"));

    return () => {
      cancelled = true;
    };
  }, [id, t]);

  if (failed) {
    return (
      <View style={styles.center}>
        <EmptyState icon="close-circle-outline" title={t("checkout.paymentFailed")} message={failed} />
        <Button title={t("checkout.backToCart")} variant="secondary" onPress={() => router.replace("/cart")} />
      </View>
    );
  }

  return (
    <View style={styles.center}>
      <ActivityIndicator size="large" color={colors.primary} />
      <Text style={[type.body, { marginTop: spacing.md, color: colors.inkSoft }]}>{t("checkout.redirecting")}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: spacing.xl,
    backgroundColor: colors.background,
  },
});
