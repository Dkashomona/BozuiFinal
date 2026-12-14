import { View, Text, StyleSheet } from "react-native";
import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { applyItemDiscount, applyCartDiscount } from "../../utils/discountEngine";
import { FREE_SHIPPING_THRESHOLD, SHIPPING_FEE } from "../../store/cartStore";
import { colors, spacing, type } from "@/src/theme";
import { formatPrice } from "@/src/utils/format";

/**
 * Cart estimate. The server recalculates prices, discounts, tax and
 * shipping when the order is created — that total is the one charged.
 */
export default function CartSummary({ items, campaigns, userData }: any) {
  const { t } = useTranslation();

  const { subtotal, discount, total } = useMemo(() => {
    let subtotal = 0;
    let discountedSubtotal = 0;

    for (const item of items) {
      const result = applyItemDiscount({ item, qty: item.qty, campaigns, userData });
      subtotal += item.price * item.qty;
      discountedSubtotal += result.price * item.qty;
    }

    const finalTotal = applyCartDiscount({ subtotal: discountedSubtotal, campaigns, userData });
    return { subtotal, discount: Math.max(0, subtotal - finalTotal), total: finalTotal };
  }, [items, campaigns, userData]);

  const shipping = subtotal >= FREE_SHIPPING_THRESHOLD ? 0 : SHIPPING_FEE;
  const remaining = FREE_SHIPPING_THRESHOLD - subtotal;

  return (
    <View>
      <Line label={t("summary.subtotal")} value={formatPrice(subtotal)} />
      {discount > 0 && (
        <Line label={t("summary.discount")} value={`− ${formatPrice(discount)}`} color={colors.success} />
      )}
      <Line
        label={t("summary.shipping")}
        value={shipping === 0 ? t("summary.free") : formatPrice(shipping)}
        color={shipping === 0 ? colors.success : undefined}
      />
      <View style={styles.divider} />
      <Line label={t("summary.total")} value={formatPrice(total + shipping)} strong />

      {remaining > 0 ? (
        <Text style={[type.caption, styles.note]}>
          {t("summary.freeShippingOver", { amount: formatPrice(FREE_SHIPPING_THRESHOLD) })}
        </Text>
      ) : null}
      <Text style={[type.caption, styles.note]}>{t("summary.estimateNote")}</Text>
    </View>
  );
}

export function Line({
  label,
  value,
  strong,
  color,
}: {
  label: string;
  value: string;
  strong?: boolean;
  color?: string;
}) {
  return (
    <View style={styles.line}>
      <Text style={strong ? type.heading : [type.body, { color: colors.inkSoft }]}>{label}</Text>
      <Text style={[strong ? type.heading : type.bodyStrong, color ? { color } : null]}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  line: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 5 },
  divider: { height: StyleSheet.hairlineWidth, backgroundColor: colors.border, marginVertical: spacing.sm },
  note: { marginTop: spacing.xs },
});
