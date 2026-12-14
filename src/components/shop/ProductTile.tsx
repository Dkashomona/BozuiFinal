/* Product card used in the home grid and the deal rails. */
import { memo } from "react";
import { View, Text, StyleSheet, Pressable, Image, Platform } from "react-native";
import { useTranslation } from "react-i18next";
import { Icon } from "@/src/components/icons/Icon";
import { colors, radius, spacing } from "@/src/theme";
import { formatPrice } from "@/src/utils/format";
import type { ShopProduct } from "./useShopData";

const NEW_DAYS = 14;

function isNew(p: ShopProduct) {
  const ms = typeof p.createdAt?.toMillis === "function" ? p.createdAt.toMillis() : null;
  return !!ms && Date.now() - ms < NEW_DAYS * 86400000;
}

type Props = {
  product: ShopProduct;
  width: number;
  discount?: number;
  wished: boolean;
  onToggleWish: (id: string) => void;
  onOpen: (id: string) => void;
};

function ProductTile({ product, width, discount, wished, onToggleWish, onOpen }: Props) {
  const { t } = useTranslation();
  const price = Number(product.price) || 0;
  const finalPrice = discount ? price * (1 - discount / 100) : price;
  const soldOut = typeof product.stock === "number" && product.stock <= 0;
  const lowStock = typeof product.stock === "number" && product.stock > 0 && product.stock <= 3;
  const image = product.images?.[0];
  const rating = Number(product.averageRating) || 0;
  const reviews = Number(product.reviewCount) || 0;

  return (
    <Pressable
      onPress={() => onOpen(product.id)}
      style={({ pressed, hovered }: any) => [styles.card, { width }, (pressed || hovered) && styles.cardActive]}
      accessibilityRole="link"
      accessibilityLabel={product.name}
    >
      <View style={styles.media}>
        {image ? (
          <Image source={{ uri: image }} style={styles.image} resizeMode="cover" />
        ) : (
          <View style={[styles.image, styles.placeholder]}>
            <Icon name="image-outline" size={28} color={colors.muted} />
          </View>
        )}

        {/* badges */}
        <View style={styles.badges}>
          {discount ? (
            <View style={[styles.badge, { backgroundColor: colors.danger }]}>
              <Text style={styles.badgeText}>-{Math.round(discount)}%</Text>
            </View>
          ) : isNew(product) ? (
            <View style={[styles.badge, { backgroundColor: colors.info }]}>
              <Text style={styles.badgeText}>{t("shop.new")}</Text>
            </View>
          ) : null}
        </View>

        <Pressable
          onPress={(e: any) => {
            e?.stopPropagation?.();
            onToggleWish(product.id);
          }}
          hitSlop={8}
          style={styles.heart}
          accessibilityRole="button"
          accessibilityLabel={t("tabs.wishlist")}
        >
          <Icon name={wished ? "heart" : "heart-outline"} size={18} color={wished ? colors.danger : colors.ink} />
        </Pressable>

        {soldOut ? (
          <View style={styles.soldOut}>
            <Text style={styles.soldOutText}>{t("product.outOfStock")}</Text>
          </View>
        ) : null}
      </View>

      <View style={styles.body}>
        <Text style={styles.name} numberOfLines={2}>
          {product.name}
        </Text>

        {reviews > 0 ? (
          <View style={styles.ratingRow}>
            <Icon name="star" size={12} color="#F5A623" />
            <Text style={styles.ratingText}>
              {rating.toFixed(1)} <Text style={{ color: colors.muted }}>({reviews})</Text>
            </Text>
          </View>
        ) : null}

        <View style={styles.priceRow}>
          <Text style={[styles.price, discount ? { color: colors.danger } : null]}>{formatPrice(finalPrice)}</Text>
          {discount ? <Text style={styles.oldPrice}>{formatPrice(price)}</Text> : null}
        </View>

        {lowStock ? <Text style={styles.low}>{t("shop.onlyLeft", { count: product.stock })}</Text> : null}
      </View>
    </Pressable>
  );
}

export default memo(ProductTile);

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    overflow: "hidden",
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    ...(Platform.OS === "web" ? ({ transitionDuration: "150ms", cursor: "pointer" } as any) : null),
  },
  cardActive: Platform.select({
    web: { boxShadow: "0 8px 24px rgba(22,24,29,0.10)", transform: [{ translateY: -2 }] } as any,
    default: { opacity: 0.92 },
  }),
  media: { aspectRatio: 1, backgroundColor: colors.background },
  image: { width: "100%", height: "100%" },
  placeholder: { alignItems: "center", justifyContent: "center" },
  badges: { position: "absolute", top: spacing.sm, left: spacing.sm, gap: 4 },
  badge: { paddingHorizontal: 7, paddingVertical: 3, borderRadius: radius.sm },
  badgeText: { color: "#fff", fontSize: 11, fontWeight: "800", letterSpacing: 0.2 },
  heart: {
    position: "absolute",
    top: spacing.sm,
    right: spacing.sm,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: "rgba(255,255,255,0.92)",
    alignItems: "center",
    justifyContent: "center",
  },
  soldOut: {
    ...StyleSheet.absoluteFill,
    backgroundColor: "rgba(255,255,255,0.55)",
    alignItems: "center",
    justifyContent: "center",
  },
  soldOutText: {
    backgroundColor: colors.inverse,
    color: colors.onInverse,
    fontWeight: "700",
    fontSize: 12,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radius.pill,
    overflow: "hidden",
  },
  body: { padding: spacing.sm + 2, gap: 4 },
  name: { fontSize: 14, lineHeight: 18, color: colors.ink, minHeight: 36 },
  ratingRow: { flexDirection: "row", alignItems: "center", gap: 3 },
  ratingText: { fontSize: 12, color: colors.inkSoft, fontWeight: "600" },
  priceRow: { flexDirection: "row", alignItems: "baseline", gap: 6, flexWrap: "wrap" },
  price: { fontSize: 16, fontWeight: "800", color: colors.ink },
  oldPrice: { fontSize: 12, color: colors.muted, textDecorationLine: "line-through" },
  low: { fontSize: 11, color: colors.warning, fontWeight: "600" },
});
