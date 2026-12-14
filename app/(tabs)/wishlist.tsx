/* ==========================================================
   WISHLIST — saved products in the same grid as the shop,
   with sale prices, stock and a quick "add to cart".
========================================================== */
import React, { useCallback, useMemo, useState } from "react";
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import { router, useFocusEffect } from "expo-router";
import { useTranslation } from "react-i18next";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAuth } from "@/src/store/authStore";
import { useCartStore } from "@/src/store/cartStore";
import { useShopData, type ShopProduct } from "@/src/components/shop/useShopData";
import ProductTile from "@/src/components/shop/ProductTile";
import { Icon } from "@/src/components/icons/Icon";
import { colors, radius, spacing, type } from "@/src/theme";

const MAX_WIDTH = 1280;

function columnsFor(w: number) {
  if (w >= 1200) return 5;
  if (w >= 900) return 4;
  if (w >= 600) return 3;
  return 2;
}

/** Products with sizes or colours must be configured on the product page. */
function needsOptions(p: any) {
  return (Array.isArray(p.sizes) && p.sizes.length > 0) || (p.colorImages && Object.keys(p.colorImages).length > 0);
}

export default function WishlistPage() {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const { uid } = useAuth();
  const shop = useShopData();
  const addToCart = useCartStore((s) => s.addToCart);
  const [added, setAdded] = useState<string | null>(null);
  const { width } = useWindowDimensions();

  // Hearts added elsewhere show up when the tab is opened again.
  useFocusEffect(
    useCallback(() => {
      shop.refreshWishlist();
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [shop.refreshWishlist])
  );

  const contentWidth = Math.min(width, MAX_WIDTH) - spacing.lg * 2;
  const cols = columnsFor(width);
  const gap = spacing.md;
  const tileW = Math.floor((contentWidth - gap * (cols - 1)) / cols);

  // Newest saved first.
  const saved = useMemo(
    () =>
      [...shop.wishOrder]
        .reverse()
        .filter((id) => shop.wishlist[id])
        .map((id) => shop.productById[id])
        .filter(Boolean) as ShopProduct[],
    [shop.wishOrder, shop.wishlist, shop.productById]
  );

  const suggestions = useMemo(
    () =>
      shop.products
        .filter((p) => !shop.wishlist[p.id] && !(typeof p.stock === "number" && p.stock <= 0))
        .sort((a, b) => (Number(b.averageRating) || 0) - (Number(a.averageRating) || 0))
        .slice(0, cols * 2),
    [shop.products, shop.wishlist, cols]
  );

  const open = (id: string) => router.push({ pathname: "/product/[id]", params: { id } });

  function quickAdd(p: ShopProduct) {
    if (needsOptions(p)) return open(p.id);
    addToCart({
      id: p.id,
      name: p.name,
      image: p.images?.[0] ?? "",
      price: Number(p.price) || 0,
      qty: 1,
    });
    setAdded(p.id);
    setTimeout(() => setAdded((x) => (x === p.id ? null : x)), 1800);
  }

  const rows = useMemo(() => {
    const out: ShopProduct[][] = [];
    for (let i = 0; i < saved.length; i += cols) out.push(saved.slice(i, i + cols));
    return out;
  }, [saved, cols]);

  const renderTile = (p: ShopProduct, withAction: boolean) => {
    const soldOut = typeof p.stock === "number" && p.stock <= 0;
    const isAdded = added === p.id;
    return (
      <View key={p.id} style={{ width: tileW }}>
        <ProductTile
          product={p}
          width={tileW}
          discount={shop.discounts[p.id]}
          wished={!!shop.wishlist[p.id]}
          onToggleWish={shop.toggleWishlist}
          onOpen={open}
        />
        {withAction ? (
          <Pressable
            onPress={() => quickAdd(p)}
            disabled={soldOut}
            style={({ hovered }: any) => [
              styles.addBtn,
              soldOut && styles.addBtnDisabled,
              isAdded && styles.addBtnDone,
              hovered && !soldOut && !isAdded && { backgroundColor: colors.primaryDark },
            ]}
            accessibilityRole="button"
          >
            <Icon
              name={isAdded ? "checkmark" : soldOut ? "close-circle-outline" : needsOptions(p) ? "options-outline" : "bag-add-outline"}
              size={16}
              color={soldOut ? colors.muted : colors.onPrimary}
            />
            <Text style={[styles.addText, soldOut && { color: colors.muted }]} numberOfLines={1}>
              {isAdded
                ? t("wishlist.added")
                : soldOut
                  ? t("wishlist.soldOut")
                  : needsOptions(p)
                    ? t("wishlist.chooseOptions")
                    : t("wishlist.addToCart")}
            </Text>
          </Pressable>
        ) : null}
      </View>
    );
  };

  const header = (
    <View style={[styles.header, { paddingTop: insets.top + spacing.md }]}>
      <View style={styles.headerInner}>
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>{t("wishlist.title")}</Text>
          {uid && saved.length ? <Text style={styles.subtitle}>{t("wishlist.count", { count: saved.length })}</Text> : null}
        </View>
        <View style={styles.heartBadge}>
          <Icon name="heart" size={20} color={colors.onPrimary} />
        </View>
      </View>
    </View>
  );

  const suggestionBlock = suggestions.length ? (
    <View style={{ marginTop: spacing.xxl }}>
      <Text style={styles.section}>{t("wishlist.youMayLike")}</Text>
      <View style={[styles.row, { gap }]}>{suggestions.map((p) => renderTile(p, false))}</View>
    </View>
  ) : null;

  const empty = (
    <View>
      <View style={styles.emptyCard}>
        <View style={styles.emptyIcon}>
          <Icon name="heart-outline" size={32} color={colors.primary} />
        </View>
        <Text style={[type.heading, { textAlign: "center", marginTop: spacing.md }]}>{t("wishlist.empty")}</Text>
        <Text style={[type.caption, { textAlign: "center", marginTop: 4, maxWidth: 320 }]}>
          {uid ? t("wishlist.emptyMessage") : t("wishlist.signIn")}
        </Text>
        <Pressable
          onPress={() => (uid ? router.replace("/") : router.push({ pathname: "/login", params: { redirect: "wishlist" } }))}
          style={styles.cta}
        >
          <Text style={styles.ctaText}>{uid ? t("cart.startShopping") : t("common.signIn")}</Text>
        </Pressable>
      </View>
      {suggestionBlock}
    </View>
  );

  return (
    <View style={styles.page}>
      {header}
      {shop.loading ? (
        <ActivityIndicator color={colors.primary} style={{ marginTop: spacing.xxl }} />
      ) : (
        <FlatList
          data={uid ? rows : []}
          keyExtractor={(r) => r.map((p) => p.id).join("|")}
          contentContainerStyle={[styles.content, { width: Math.min(width, MAX_WIDTH) }]}
          ItemSeparatorComponent={() => <View style={{ height: spacing.lg }} />}
          renderItem={({ item }) => <View style={[styles.row, { gap }]}>{item.map((p) => renderTile(p, true))}</View>}
          ListEmptyComponent={empty}
          ListFooterComponent={uid && saved.length && suggestionBlock ? suggestionBlock : undefined}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.background },
  header: { backgroundColor: colors.surface, borderBottomWidth: 1, borderBottomColor: colors.border, paddingBottom: spacing.lg },
  headerInner: {
    width: "100%",
    maxWidth: MAX_WIDTH,
    alignSelf: "center",
    paddingHorizontal: spacing.lg,
    flexDirection: "row",
    alignItems: "center",
  },
  title: { fontSize: 26, fontWeight: "800", color: colors.ink, letterSpacing: -0.3 },
  subtitle: { ...type.caption, marginTop: 2 },
  heartBadge: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  content: { alignSelf: "center", padding: spacing.lg, paddingBottom: spacing.xxl * 2 },
  row: { flexDirection: "row", flexWrap: "wrap" },
  section: { fontSize: 18, fontWeight: "800", color: colors.ink, marginBottom: spacing.md },
  addBtn: {
    marginTop: spacing.sm,
    height: 38,
    borderRadius: radius.md,
    backgroundColor: colors.primary,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingHorizontal: spacing.sm,
  },
  addBtnDisabled: { backgroundColor: colors.border },
  addBtnDone: { backgroundColor: colors.success },
  addText: { color: colors.onPrimary, fontWeight: "700", fontSize: 13 },
  emptyCard: {
    alignItems: "center",
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    paddingVertical: spacing.xxl,
    paddingHorizontal: spacing.lg,
  },
  emptyIcon: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: colors.primarySoft,
    alignItems: "center",
    justifyContent: "center",
  },
  cta: {
    marginTop: spacing.lg,
    backgroundColor: colors.primary,
    paddingHorizontal: spacing.xl,
    paddingVertical: 12,
    borderRadius: radius.pill,
  },
  ctaText: { color: colors.onPrimary, fontWeight: "800", fontSize: 15 },
});
