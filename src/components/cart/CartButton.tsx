import React from "react";
import { View, Text, Pressable, StyleSheet } from "react-native";
import { useTranslation } from "react-i18next";
import { useCartStore, MAX_QTY } from "../../store/cartStore";
import { Icon } from "@/src/components/icons/Icon";
import { colors, radius, spacing } from "@/src/theme";
import { formatPrice } from "@/src/utils/format";

type Props = {
  product: any;
  showPriceDetails?: boolean;
};

/** "Add to cart" button that turns into a − qty + stepper once the item is in the cart. */
export default function CartButton({ product, showPriceDetails = false }: Props) {
  const { t } = useTranslation();
  const cartItems = useCartStore((s) => s.items);
  const addToCart = useCartStore((s) => s.addToCart);
  const updateQty = useCartStore((s) => s.updateQty);
  const removeFromCart = useCartStore((s) => s.removeFromCart);

  const itemInCart = cartItems.find((ci) => ci.id === product.id);
  const outOfStock = typeof product.stock === "number" && product.stock <= 0;

  if (itemInCart) {
    return (
      <View style={styles.wrap}>
        <View style={styles.stepper}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="−"
            hitSlop={8}
            style={styles.stepBtn}
            onPress={() =>
              itemInCart.qty > 1 ? updateQty(product.id, itemInCart.qty - 1) : removeFromCart(product.id)
            }
          >
            <Icon name={itemInCart.qty > 1 ? "remove" : "trash-outline"} size={16} color={colors.ink} />
          </Pressable>

          <Text style={styles.qty}>{itemInCart.qty}</Text>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="+"
            hitSlop={8}
            style={[styles.stepBtn, itemInCart.qty >= MAX_QTY && { opacity: 0.4 }]}
            disabled={itemInCart.qty >= MAX_QTY}
            onPress={() => updateQty(product.id, itemInCart.qty + 1)}
          >
            <Icon name="add" size={16} color={colors.ink} />
          </Pressable>
        </View>

        {showPriceDetails && (
          <Text style={styles.priceDetails}>{formatPrice(itemInCart.price * itemInCart.qty)}</Text>
        )}
      </View>
    );
  }

  return (
    <Pressable
      accessibilityRole="button"
      disabled={outOfStock}
      style={({ pressed }) => [styles.addBtn, pressed && { backgroundColor: colors.primaryDark }, outOfStock && styles.disabled]}
      onPress={() =>
        addToCart({
          id: product.id,
          name: product.name,
          image: product.images?.[0] ?? "",
          price: Number(product.price),
          size: product.sizes?.[0] ?? "",
          color: product.colors?.[0] ?? "",
          qty: 1,
        })
      }
    >
      <Text style={styles.addBtnText}>{outOfStock ? t("product.outOfStock") : t("product.addToCart")}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: "flex-end", gap: 6, marginTop: spacing.sm },
  addBtn: {
    marginTop: spacing.sm,
    backgroundColor: colors.primary,
    paddingVertical: 9,
    paddingHorizontal: spacing.md,
    borderRadius: radius.sm,
  },
  disabled: { backgroundColor: colors.muted },
  addBtnText: { color: colors.onPrimary, textAlign: "center", fontWeight: "700", fontSize: 14 },
  stepper: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
  },
  stepBtn: { width: 34, height: 34, alignItems: "center", justifyContent: "center" },
  qty: { minWidth: 24, textAlign: "center", fontSize: 15, fontWeight: "700", color: colors.ink },
  priceDetails: { fontSize: 15, fontWeight: "700", color: colors.ink },
});
