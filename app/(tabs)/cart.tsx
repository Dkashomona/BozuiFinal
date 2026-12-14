/* ==========================================================
   CART — items with quantity steppers, free-delivery progress,
   saved-for-later, and an order summary (side panel on wide
   screens, sticky checkout bar on phones).
========================================================== */
import { useEffect, useMemo, useState } from "react";
import { Image, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import { router } from "expo-router";
import { useTranslation } from "react-i18next";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useCartStore, FREE_SHIPPING_THRESHOLD, MAX_QTY, type CartItem } from "@/src/store/cartStore";
import CartSummary from "@/src/components/cart/CartSummary";
import { getCampaigns } from "@/src/services/campaignService";
import { useAuth } from "@/src/store/authStore";
import { useShopData } from "@/src/components/shop/useShopData";
import ProductTile from "@/src/components/shop/ProductTile";
import { Icon } from "@/src/components/icons/Icon";
import { colors, radius, shadow, spacing, type } from "@/src/theme";
import { formatPrice } from "@/src/utils/format";

const MAX_WIDTH = 1200;

export default function CartScreen() {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const items = useCartStore((s) => s.items);
  const saved = useCartStore((s) => s.saved);
  const updateQty = useCartStore((s) => s.updateQty);
  const removeFromCart = useCartStore((s) => s.removeFromCart);
  const saveForLater = useCartStore((s) => s.saveForLater);
  const restoreFromSaved = useCartStore((s) => s.restoreFromSaved);
  const removeSaved = useCartStore((s) => s.removeSaved);
  const { currentUser } = useAuth();
  const shop = useShopData();
  const [campaigns, setCampaigns] = useState<any[]>([]);

  useEffect(() => {
    getCampaigns()
      .then(setCampaigns)
      .catch(() => setCampaigns([]));
  }, []);

  const wide = width >= 900;
  const count = items.reduce((n, i) => n + i.qty, 0);
  const subtotal = items.reduce((n, i) => n + i.price * i.qty, 0);
  const left = Math.max(0, FREE_SHIPPING_THRESHOLD - subtotal);
  const progress = Math.min(1, subtotal / FREE_SHIPPING_THRESHOLD);

  const handleCheckout = () => {
    if (!currentUser) {
      router.push({ pathname: "/login", params: { redirect: "checkout" } });
      return;
    }
    router.push("/checkout");
  };

  const open = (id: string) => router.push({ pathname: "/product/[id]", params: { id } });

  // Suggestions: popular in-stock products not already in the cart.
  const cols = width >= 1100 ? 5 : width >= 800 ? 4 : width >= 560 ? 3 : 2;
  const inner = Math.min(width, MAX_WIDTH) - spacing.lg * 2;
  const tileW = Math.floor((inner - spacing.md * (cols - 1)) / cols);
  const suggestions = useMemo(() => {
    const inCart = new Set(items.map((i) => i.id));
    return shop.products
      .filter((p) => !inCart.has(p.id) && !(typeof p.stock === "number" && p.stock <= 0))
      .sort((a, b) => (Number(b.averageRating) || 0) - (Number(a.averageRating) || 0))
      .slice(0, cols);
  }, [shop.products, items, cols]);

  const summary = (
    <View style={styles.summaryCard}>
      <Text style={styles.cardTitle}>{t("cart.summaryTitle")}</Text>
      <CartSummary items={items} campaigns={campaigns} userData={currentUser} />
      {wide ? (
        <Pressable onPress={handleCheckout} style={({ hovered }: any) => [styles.checkout, hovered && { backgroundColor: colors.primaryDark }]}>
          <Icon name={currentUser ? "lock-closed" : "log-in-outline"} size={16} color={colors.onPrimary} />
          <Text style={styles.checkoutText}>{currentUser ? t("cart.checkout") : t("cart.signInToCheckout")}</Text>
        </Pressable>
      ) : null}
      <View style={styles.trust}>
        <TrustLine icon="cash-outline" text={t("cart.cashNote")} />
        <TrustLine icon="navigate-outline" text={t("cart.trackNote")} />
      </View>
    </View>
  );

  const suggestionBlock = suggestions.length ? (
    <View style={{ marginTop: spacing.xxl }}>
      <Text style={styles.sectionTitle}>{t("cart.youMayLike")}</Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.md }}>
        {suggestions.map((p) => (
          <ProductTile
            key={p.id}
            product={p}
            width={tileW}
            discount={shop.discounts[p.id]}
            wished={!!shop.wishlist[p.id]}
            onToggleWish={shop.toggleWishlist}
            onOpen={open}
          />
        ))}
      </View>
    </View>
  ) : null;

  return (
    <View style={styles.page}>
      {/* Header */}
      <View style={[styles.header, { paddingTop: insets.top + spacing.md }]}>
        <View style={styles.headerInner}>
          <View style={{ flex: 1 }}>
            <Text style={styles.title}>{t("cart.title")}</Text>
            {count > 0 ? <Text style={type.caption}>{t("common.items", { count })}</Text> : null}
          </View>
          {count > 0 && width >= 600 ? (
            <Pressable onPress={() => router.replace("/")} style={styles.continueBtn}>
              <Icon name="arrow-back" size={16} color={colors.primaryDark} />
              <Text style={styles.continueText}>{t("cart.continueShopping")}</Text>
            </Pressable>
          ) : null}
        </View>
      </View>

      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: wide || !items.length ? spacing.xxl * 2 : 140 }]}>
        {items.length === 0 ? (
          <View style={styles.emptyCard}>
            <View style={styles.emptyIcon}>
              <Icon name="bag-handle-outline" size={32} color={colors.primary} />
            </View>
            <Text style={[type.heading, { textAlign: "center", marginTop: spacing.md }]}>{t("cart.empty")}</Text>
            <Text style={[type.caption, { textAlign: "center", marginTop: 4 }]}>{t("cart.emptyMessage")}</Text>
            <Pressable onPress={() => router.replace("/")} style={styles.cta}>
              <Text style={styles.ctaText}>{t("cart.startShopping")}</Text>
            </Pressable>
          </View>
        ) : (
          <View style={[styles.columns, wide && { flexDirection: "row", alignItems: "flex-start" }]}>
            <View style={{ flex: 1, minWidth: 0, gap: spacing.md }}>
              {/* Free delivery progress */}
              <View style={styles.shipCard}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm }}>
                  <Icon name={left > 0 ? "car-outline" : "checkmark-circle"} size={20} color={left > 0 ? colors.primary : colors.success} />
                  <Text style={[type.bodyStrong, { flex: 1 }, left === 0 && { color: colors.success }]}>
                    {left > 0 ? t("cart.freeShipLeft", { amount: formatPrice(left) }) : t("cart.freeShipDone")}
                  </Text>
                </View>
                <View style={styles.track}>
                  <View style={[styles.fill, { width: `${progress * 100}%`, backgroundColor: left > 0 ? colors.primary : colors.success }]} />
                </View>
              </View>

              {!currentUser ? (
                <View style={styles.notice}>
                  <Icon name="information-circle-outline" size={18} color={colors.warning} />
                  <Text style={[type.body, { color: colors.warning, flex: 1 }]}>{t("cart.guestNotice")}</Text>
                </View>
              ) : null}

              <View style={styles.listCard}>
                {items.map((item, i) => (
                  <CartRow
                    key={`${item.id}-${item.size ?? ""}-${item.color ?? ""}`}
                    item={item}
                    first={i === 0}
                    onOpen={() => open(item.id)}
                    onQty={(q) => (q < 1 ? removeFromCart(item.id) : updateQty(item.id, q))}
                    onRemove={() => removeFromCart(item.id)}
                    onSave={() => saveForLater(item.id)}
                  />
                ))}
              </View>

              {saved.length ? (
                <View>
                  <Text style={styles.sectionTitle}>
                    {t("cart.savedTitle")} ({saved.length})
                  </Text>
                  <View style={styles.listCard}>
                    {saved.map((item, i) => (
                      <View key={item.id} style={[styles.row, i > 0 && styles.divider]}>
                        <Thumb uri={item.image} size={56} onPress={() => open(item.id)} />
                        <View style={{ flex: 1, minWidth: 0 }}>
                          <Text style={type.bodyStrong} numberOfLines={1}>
                            {item.name}
                          </Text>
                          <Text style={type.caption}>{formatPrice(item.price)}</Text>
                          <View style={styles.actions}>
                            <LinkBtn icon="bag-add-outline" label={t("cart.moveToCart")} onPress={() => restoreFromSaved(item.id)} />
                            <LinkBtn icon="trash-outline" label={t("cart.remove")} onPress={() => removeSaved(item.id)} danger />
                          </View>
                        </View>
                      </View>
                    ))}
                  </View>
                </View>
              ) : null}
            </View>

            <View style={wide ? { width: 360 } : null}>{summary}</View>
          </View>
        )}

        {suggestionBlock}
      </ScrollView>

      {/* Sticky checkout bar on phones */}
      {!wide && items.length ? (
        <View style={styles.bar}>
          <View style={{ flex: 1 }}>
            <Text style={type.caption}>{t("summary.subtotal")}</Text>
            <Text style={styles.barTotal}>{formatPrice(subtotal)}</Text>
          </View>
          <Pressable onPress={handleCheckout} style={[styles.checkout, { marginTop: 0, flex: 1.6 }]}>
            <Icon name={currentUser ? "lock-closed" : "log-in-outline"} size={16} color={colors.onPrimary} />
            <Text style={styles.checkoutText} numberOfLines={1}>
              {currentUser ? t("cart.checkout") : t("common.signIn")}
            </Text>
          </Pressable>
        </View>
      ) : null}
    </View>
  );
}

function CartRow({
  item,
  first,
  onOpen,
  onQty,
  onRemove,
  onSave,
}: {
  item: CartItem;
  first: boolean;
  onOpen: () => void;
  onQty: (q: number) => void;
  onRemove: () => void;
  onSave: () => void;
}) {
  const { t } = useTranslation();
  return (
    <View style={[styles.row, !first && styles.divider]}>
      <Thumb uri={item.image} size={88} onPress={onOpen} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <View style={{ flexDirection: "row", gap: spacing.sm }}>
          <Pressable onPress={onOpen} style={{ flex: 1 }}>
            <Text style={type.bodyStrong} numberOfLines={2}>
              {item.name}
            </Text>
          </Pressable>
          <Text style={styles.lineTotal}>{formatPrice(item.price * item.qty)}</Text>
        </View>
        {item.size || item.color ? (
          <View style={{ flexDirection: "row", gap: 6, marginTop: 4 }}>
            {[item.size, item.color].filter(Boolean).map((v) => (
              <View key={String(v)} style={styles.variant}>
                <Text style={styles.variantText}>{v}</Text>
              </View>
            ))}
          </View>
        ) : null}
        <Text style={[type.caption, { marginTop: 4 }]}>{t("cart.each", { price: formatPrice(item.price) })}</Text>

        <View style={[styles.actions, { justifyContent: "space-between" }]}>
          <View style={styles.stepper}>
            <Pressable onPress={() => onQty(item.qty - 1)} style={styles.stepBtn} hitSlop={6} accessibilityLabel="−">
              <Icon name={item.qty > 1 ? "remove" : "trash-outline"} size={16} color={colors.ink} />
            </Pressable>
            <Text style={styles.qty}>{item.qty}</Text>
            <Pressable
              onPress={() => onQty(item.qty + 1)}
              disabled={item.qty >= MAX_QTY}
              style={[styles.stepBtn, item.qty >= MAX_QTY && { opacity: 0.4 }]}
              hitSlop={6}
              accessibilityLabel="+"
            >
              <Icon name="add" size={16} color={colors.ink} />
            </Pressable>
          </View>
          <View style={{ flexDirection: "row", gap: spacing.md }}>
            <LinkBtn icon="bookmark-outline" label={t("cart.saveForLater")} onPress={onSave} />
            <LinkBtn icon="trash-outline" label={t("cart.remove")} onPress={onRemove} danger />
          </View>
        </View>
      </View>
    </View>
  );
}

function Thumb({ uri, size, onPress }: { uri?: string; size: number; onPress: () => void }) {
  return (
    <Pressable onPress={onPress}>
      {uri ? (
        <Image source={{ uri }} style={[styles.thumb, { width: size, height: size }]} />
      ) : (
        <View style={[styles.thumb, { width: size, height: size, alignItems: "center", justifyContent: "center" }]}>
          <Icon name="image-outline" size={22} color={colors.muted} />
        </View>
      )}
    </Pressable>
  );
}

function LinkBtn({ icon, label, onPress, danger }: { icon: string; label: string; onPress: () => void; danger?: boolean }) {
  return (
    <Pressable onPress={onPress} hitSlop={6} style={({ hovered }: any) => [styles.link, hovered && { opacity: 0.7 }]}>
      <Icon name={icon} size={15} color={danger ? colors.danger : colors.inkSoft} />
      <Text style={[styles.linkText, danger && { color: colors.danger }]}>{label}</Text>
    </Pressable>
  );
}

function TrustLine({ icon, text }: { icon: string; text: string }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm }}>
      <Icon name={icon} size={16} color={colors.success} />
      <Text style={[type.caption, { color: colors.inkSoft, flex: 1 }]}>{text}</Text>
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
    gap: spacing.md,
  },
  title: { fontSize: 26, fontWeight: "800", color: colors.ink, letterSpacing: -0.3 },
  continueBtn: { flexDirection: "row", alignItems: "center", gap: 6, paddingVertical: 8, paddingHorizontal: 12, borderRadius: radius.pill, backgroundColor: colors.primarySoft },
  continueText: { color: colors.primaryDark, fontWeight: "700", fontSize: 13 },
  content: { width: "100%", maxWidth: MAX_WIDTH, alignSelf: "center", padding: spacing.lg },
  columns: { gap: spacing.lg },
  shipCard: { backgroundColor: colors.surface, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, padding: spacing.lg, gap: spacing.md },
  track: { height: 8, borderRadius: 4, backgroundColor: colors.background, overflow: "hidden" },
  fill: { height: 8, borderRadius: 4 },
  notice: { flexDirection: "row", gap: spacing.sm, alignItems: "center", backgroundColor: colors.warningSoft, padding: spacing.md, borderRadius: radius.md },
  listCard: { backgroundColor: colors.surface, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, overflow: "hidden" },
  row: { flexDirection: "row", gap: spacing.md, padding: spacing.lg },
  divider: { borderTopWidth: 1, borderTopColor: colors.border },
  thumb: { borderRadius: radius.md, backgroundColor: colors.background },
  lineTotal: { fontSize: 16, fontWeight: "800", color: colors.ink },
  variant: { backgroundColor: colors.background, borderRadius: radius.sm, paddingHorizontal: 8, paddingVertical: 2 },
  variantText: { fontSize: 12, fontWeight: "600", color: colors.inkSoft },
  actions: { flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: spacing.md, marginTop: spacing.md },
  stepper: { flexDirection: "row", alignItems: "center", borderWidth: 1, borderColor: colors.border, borderRadius: radius.pill, overflow: "hidden" },
  stepBtn: { width: 36, height: 34, alignItems: "center", justifyContent: "center" },
  qty: { minWidth: 28, textAlign: "center", fontWeight: "800", fontSize: 15, color: colors.ink },
  link: { flexDirection: "row", alignItems: "center", gap: 4 },
  linkText: { fontSize: 13, fontWeight: "600", color: colors.inkSoft },
  sectionTitle: { fontSize: 18, fontWeight: "800", color: colors.ink, marginBottom: spacing.md, marginTop: spacing.sm },
  summaryCard: { backgroundColor: colors.surface, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, padding: spacing.lg, ...shadow },
  cardTitle: { fontSize: 18, fontWeight: "800", color: colors.ink, marginBottom: spacing.sm },
  checkout: {
    marginTop: spacing.lg,
    height: 50,
    borderRadius: radius.md,
    backgroundColor: colors.primary,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingHorizontal: spacing.md,
  },
  checkoutText: { color: colors.onPrimary, fontWeight: "800", fontSize: 15 },
  trust: { marginTop: spacing.lg, gap: spacing.sm, paddingTop: spacing.md, borderTopWidth: 1, borderTopColor: colors.border },
  bar: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    padding: spacing.md,
    paddingHorizontal: spacing.lg,
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    ...shadow,
  },
  barTotal: { fontSize: 20, fontWeight: "800", color: colors.ink },
  emptyCard: {
    alignItems: "center",
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    paddingVertical: spacing.xxl,
    paddingHorizontal: spacing.lg,
  },
  emptyIcon: { width: 72, height: 72, borderRadius: 36, backgroundColor: colors.primarySoft, alignItems: "center", justifyContent: "center" },
  cta: { marginTop: spacing.lg, backgroundColor: colors.primary, paddingHorizontal: spacing.xl, paddingVertical: 12, borderRadius: radius.pill },
  ctaText: { color: colors.onPrimary, fontWeight: "800", fontSize: 15 },
});
