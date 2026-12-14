/* ==========================================================
   HOME — the shop front.
   Horizontal: campaign banners, categories, deal rails.
   Vertical:   the main product grid.
========================================================== */
import { useCallback, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Image,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from "react-native";
import { router } from "expo-router";
import { useTranslation } from "react-i18next";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAuth } from "@/src/store/authStore";
import { useCartStore } from "@/src/store/cartStore";
import { Icon } from "@/src/components/icons/Icon";
import { colors, radius, spacing, type, isDark, setThemePref } from "@/src/theme";
import { useShopData, ShopProduct, ShopCampaign } from "@/src/components/shop/useShopData";
import ProductTile from "@/src/components/shop/ProductTile";
import PromoCarousel from "@/src/components/shop/PromoCarousel";
import FilterSheet, { EMPTY_FILTERS, ShopFilters, SortKey, countActive } from "@/src/components/shop/FilterSheet";

const MAX_WIDTH = 1440;
const GAP = 12;

function columnsFor(w: number) {
  if (w < 520) return 2;
  if (w < 820) return 3;
  if (w < 1100) return 4;
  if (w < 1360) return 5;
  return 6;
}

function millis(v: any) {
  return typeof v?.toMillis === "function" ? v.toMillis() : 0;
}

export default function HomeScreen() {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const { width: windowWidth } = useWindowDimensions();
  const { currentUser, role } = useAuth();
  const cartCount = useCartStore((s) => s.items.reduce((n, i) => n + i.qty, 0));
  const shop = useShopData();

  const [query, setQuery] = useState("");
  const [filters, setFilters] = useState<ShopFilters>(EMPTY_FILTERS);
  const [campaign, setCampaign] = useState<ShopCampaign | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const listRef = useRef<FlatList<ShopProduct[]>>(null);

  const isWeb = Platform.OS === "web";
  const pagePad = windowWidth >= 768 ? spacing.xl : spacing.md;
  const contentWidth = Math.min(windowWidth, MAX_WIDTH) - pagePad * 2;
  const cols = columnsFor(contentWidth);
  const tileWidth = Math.floor((contentWidth - GAP * (cols - 1)) / cols);
  const railTile = windowWidth >= 768 ? 190 : 150;

  /* ---------------- filtering ---------------- */
  const apply = useCallback(
    (f: ShopFilters, q: string, c: ShopCampaign | null) => {
      let list = shop.products;
      if (c) {
        const ids = new Set(c.productIds);
        list = list.filter((p) => ids.has(p.id));
      }
      const text = q.trim().toLowerCase();
      if (text) list = list.filter((p) => p.name.toLowerCase().includes(text));
      if (f.category) list = list.filter((p) => p.categoryId === f.category);
      if (f.subcategory) list = list.filter((p) => p.subcategoryId === f.subcategory);
      const price = (p: ShopProduct) => (Number(p.price) || 0) * (1 - (shop.discounts[p.id] ?? 0) / 100);
      if (f.min != null) list = list.filter((p) => price(p) >= f.min!);
      if (f.max != null) list = list.filter((p) => price(p) <= f.max!);
      if (f.inStock) list = list.filter((p) => !(typeof p.stock === "number" && p.stock <= 0));

      const sorted = [...list];
      const soldOut = (p: ShopProduct) => (typeof p.stock === "number" && p.stock <= 0 ? 1 : 0);
      switch (f.sort) {
        case "price_asc":
          sorted.sort((a, b) => price(a) - price(b));
          break;
        case "price_desc":
          sorted.sort((a, b) => price(b) - price(a));
          break;
        case "newest":
          sorted.sort((a, b) => millis(b.createdAt) - millis(a.createdAt));
          break;
        case "rating":
          sorted.sort((a, b) => (Number(b.averageRating) || 0) - (Number(a.averageRating) || 0));
          break;
        default:
          // In stock first, then deals, then newest.
          sorted.sort(
            (a, b) =>
              soldOut(a) - soldOut(b) ||
              (shop.discounts[b.id] ?? 0) - (shop.discounts[a.id] ?? 0) ||
              millis(b.createdAt) - millis(a.createdAt)
          );
      }
      return sorted;
    },
    [shop.products, shop.discounts]
  );

  const results = useMemo(() => apply(filters, query, campaign), [apply, filters, query, campaign]);
  const countFor = useCallback((f: ShopFilters) => apply(f, query, campaign).length, [apply, query, campaign]);

  const browsing = !query.trim() && countActive(filters) === 0 && !campaign;
  const activeCount = countActive(filters);

  // Grid rows (one FlatList keeps a single smooth vertical scroll).
  const rows = useMemo(() => {
    const out: ShopProduct[][] = [];
    for (let i = 0; i < results.length; i += cols) out.push(results.slice(i, i + cols));
    return out;
  }, [results, cols]);

  const campaignRails = useMemo(
    () =>
      shop.campaigns
        .map((c) => ({ c, items: c.productIds.map((id) => shop.productById[id]).filter(Boolean) as ShopProduct[] }))
        .filter((r) => r.items.length > 0),
    [shop.campaigns, shop.productById]
  );

  const newArrivals = useMemo(
    () =>
      [...shop.products]
        .filter((p) => millis(p.createdAt) > 0)
        .sort((a, b) => millis(b.createdAt) - millis(a.createdAt))
        .slice(0, 12),
    [shop.products]
  );

  const openProduct = useCallback((id: string) => router.push(`/product/${id}`), []);
  const scrollTop = () => listRef.current?.scrollToOffset({ offset: 0, animated: true });

  const sortLabel: Record<SortKey, string> = {
    recommended: t("sort.none"),
    newest: t("sort.newest"),
    price_asc: t("sort.priceLow"),
    price_desc: t("sort.priceHigh"),
    rating: t("shop.topRated"),
  };

  const tile = (p: ShopProduct, w: number) => (
    <ProductTile
      key={p.id}
      product={p}
      width={w}
      discount={shop.discounts[p.id]}
      wished={!!shop.wishlist[p.id]}
      onToggleWish={shop.toggleWishlist}
      onOpen={openProduct}
    />
  );

  /* ---------------- header (orange) ---------------- */
  const name = currentUser?.displayName || currentUser?.name;
  const city = currentUser?.address?.city;
  const header = (
    <View style={[styles.header, { paddingTop: insets.top + spacing.sm }]}>
      <View style={[styles.inner, { paddingHorizontal: pagePad }]}>
        <View style={styles.topRow}>
          <Pressable
            style={{ flex: 1 }}
            onPress={() => router.push(currentUser ? "/profile/address" : "/login")}
            accessibilityRole="button"
          >
            <Text style={styles.hello} numberOfLines={1}>
              {name ? t("home.hello", { name }) : "Bozuishop"}
            </Text>
            <View style={styles.deliverRow}>
              <Icon name="location-outline" size={14} color="rgba(255,255,255,0.9)" />
              <Text style={styles.deliver} numberOfLines={1}>
                {currentUser
                  ? city
                    ? t("home.deliverTo", { place: city })
                    : t("home.setAddress")
                  : t("home.signInForDelivery")}
              </Text>
              <Icon name="chevron-down" size={14} color="rgba(255,255,255,0.9)" />
            </View>
          </Pressable>

          {role === "admin" || role === "staff" ? (
            <Pressable onPress={() => router.push("/admin")} style={styles.adminPill} accessibilityRole="button">
              <Icon name="shield-checkmark-outline" size={15} color={colors.onPrimary} />
              <Text style={styles.adminText}>{t("shop.adminShort")}</Text>
            </Pressable>
          ) : null}

          <Pressable
            onPress={() => setThemePref(isDark ? "light" : "dark")}
            style={styles.headerIcon}
            accessibilityRole="button"
            accessibilityLabel={isDark ? t("appearance.light") : t("appearance.dark")}
          >
            <Icon name={isDark ? "sunny-outline" : "moon-outline"} size={21} color={colors.onPrimary} />
          </Pressable>

          <Pressable onPress={() => router.push("/cart")} style={styles.headerIcon} accessibilityLabel={t("tabs.cart")}>
            <Icon name="bag-handle-outline" size={22} color={colors.onPrimary} />
            {cartCount > 0 ? (
              <View style={styles.cartBadge}>
                <Text style={styles.cartBadgeText}>{cartCount > 99 ? "99+" : cartCount}</Text>
              </View>
            ) : null}
          </Pressable>
        </View>

        <View style={styles.searchRow}>
          <View style={styles.search}>
            <Icon name="search" size={18} color={colors.muted} />
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder={t("search.placeholder")}
              placeholderTextColor={colors.muted}
              style={styles.searchInput}
              returnKeyType="search"
              autoCorrect={false}
            />
            {query ? (
              <Pressable onPress={() => setQuery("")} hitSlop={8}>
                <Icon name="close-circle" size={18} color={colors.muted} />
              </Pressable>
            ) : null}
          </View>
          <Pressable onPress={() => setSheetOpen(true)} style={styles.filterBtn} accessibilityRole="button" accessibilityLabel={t("shop.filters")}>
            <Icon name="options-outline" size={20} color={colors.ink} />
            {windowWidth >= 600 ? <Text style={styles.filterText}>{t("shop.filter")}</Text> : null}
            {activeCount > 0 ? (
              <View style={styles.filterBadge}>
                <Text style={styles.filterBadgeText}>{activeCount}</Text>
              </View>
            ) : null}
          </Pressable>
        </View>
      </View>
    </View>
  );

  /* ---------------- top of the list ---------------- */
  const listHeader = (
    <View style={[styles.inner, { paddingHorizontal: pagePad, paddingTop: spacing.lg }]}>
      {browsing ? (
        <>
          <PromoCarousel campaigns={shop.campaigns} width={contentWidth} onOpen={(c) => { setCampaign(c); scrollTop(); }} />

          {/* trust strip */}
          <View style={styles.trust}>
            {[
              { icon: "cash-outline", label: t("shop.trustCash") },
              { icon: "cube-outline", label: t("shop.trustTrack") },
              { icon: "logo-whatsapp", label: t("shop.trustHelp") },
            ].map((x) => (
              <View key={x.label} style={styles.trustItem}>
                <View style={styles.trustIcon}>
                  <Icon name={x.icon} size={16} color={colors.primary} />
                </View>
                <Text style={styles.trustText} numberOfLines={2}>
                  {x.label}
                </Text>
              </View>
            ))}
          </View>

          {/* categories */}
          {shop.categories.length ? (
            <>
              <SectionTitle title={t("shop.categories")} />
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.catRail}>
                {shop.categories.map((c) => (
                  <Pressable
                    key={c.id}
                    style={styles.cat}
                    onPress={() => {
                      setFilters((f) => ({ ...f, category: c.id, subcategory: null }));
                      scrollTop();
                    }}
                  >
                    <View style={styles.catCircle}>
                      {c.icon ? (
                        <Image source={{ uri: c.icon }} style={styles.catImg} />
                      ) : (
                        <Icon name="pricetag-outline" size={24} color={colors.primary} />
                      )}
                    </View>
                    <Text style={styles.catLabel} numberOfLines={1}>
                      {c.name}
                    </Text>
                  </Pressable>
                ))}
              </ScrollView>
            </>
          ) : null}

          {/* campaign rails */}
          {campaignRails.map(({ c, items }) => (
            <View key={c.id}>
              <SectionTitle
                title={c.title}
                badge={c.discountPercent ? `-${Math.round(c.discountPercent)}%` : undefined}
                action={t("common.seeAll")}
                onAction={() => {
                  setCampaign(c);
                  scrollTop();
                }}
              />
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.rail}>
                {items.map((p) => tile(p, railTile))}
              </ScrollView>
            </View>
          ))}

          {/* new arrivals */}
          {newArrivals.length >= 4 ? (
            <View>
              <SectionTitle
                title={t("shop.newArrivals")}
                action={t("common.seeAll")}
                onAction={() => setFilters((f) => ({ ...f, sort: "newest" }))}
              />
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.rail}>
                {newArrivals.map((p) => tile(p, railTile))}
              </ScrollView>
            </View>
          ) : null}

          <SectionTitle
            title={t("shop.allProducts")}
            action={t("shop.sortedBy", { label: sortLabel[filters.sort] })}
            onAction={() => setSheetOpen(true)}
          />
        </>
      ) : (
        <>
          {/* results header */}
          <View style={styles.resultsHead}>
            <View style={{ flex: 1 }}>
              {campaign ? <Text style={type.title}>{campaign.title}</Text> : null}
              <Text style={type.caption}>{t("shop.results", { count: results.length })}</Text>
            </View>
            <Pressable onPress={() => setSheetOpen(true)} style={styles.sortPill}>
              <Icon name="swap-vertical" size={16} color={colors.ink} />
              <Text style={styles.sortPillText}>{sortLabel[filters.sort]}</Text>
            </Pressable>
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.activeRow}>
            {campaign ? <ActiveChip label={campaign.title} onRemove={() => setCampaign(null)} /> : null}
            {query.trim() ? <ActiveChip label={`“${query.trim()}”`} onRemove={() => setQuery("")} /> : null}
            {filters.category ? (
              <ActiveChip
                label={shop.categories.find((c) => c.id === filters.category)?.name ?? ""}
                onRemove={() => setFilters((f) => ({ ...f, category: null, subcategory: null }))}
              />
            ) : null}
            {filters.subcategory ? (
              <ActiveChip
                label={shop.subcategories.find((s) => s.id === filters.subcategory)?.name ?? ""}
                onRemove={() => setFilters((f) => ({ ...f, subcategory: null }))}
              />
            ) : null}
            {filters.min != null || filters.max != null ? (
              <ActiveChip
                label={`${filters.min ?? 0} – ${filters.max ?? "∞"} $`}
                onRemove={() => setFilters((f) => ({ ...f, min: null, max: null }))}
              />
            ) : null}
            {filters.inStock ? (
              <ActiveChip label={t("shop.inStockOnly")} onRemove={() => setFilters((f) => ({ ...f, inStock: false }))} />
            ) : null}
            <Pressable
              onPress={() => {
                setFilters(EMPTY_FILTERS);
                setQuery("");
                setCampaign(null);
              }}
              style={styles.clearAll}
            >
              <Text style={styles.clearAllText}>{t("shop.clearAll")}</Text>
            </Pressable>
          </ScrollView>
        </>
      )}
    </View>
  );

  const empty = shop.loading ? (
    <View style={[styles.inner, styles.skeletonGrid, { paddingHorizontal: pagePad }]}>
      {Array.from({ length: cols * 2 }).map((_, i) => (
        <View key={i} style={{ width: tileWidth }}>
          <View style={[styles.skel, { aspectRatio: 1 }]} />
          <View style={[styles.skel, { height: 12, marginTop: 8, width: "80%" }]} />
          <View style={[styles.skel, { height: 14, marginTop: 6, width: "40%" }]} />
        </View>
      ))}
    </View>
  ) : shop.error ? (
    <View style={styles.emptyBox}>
      <Icon name="cloud-offline-outline" size={40} color={colors.muted} />
      <Text style={type.heading}>{t("shop.loadError")}</Text>
      <Pressable onPress={shop.reload} style={styles.retry}>
        <Text style={styles.retryText}>{t("shop.retry")}</Text>
      </Pressable>
    </View>
  ) : (
    <View style={styles.emptyBox}>
      <Icon name="search-outline" size={40} color={colors.muted} />
      <Text style={type.heading}>{t("shop.noResults")}</Text>
      <Text style={[type.caption, { textAlign: "center" }]}>{t("shop.noResultsHint")}</Text>
    </View>
  );

  return (
    <View style={styles.page}>
      {header}

      <FlatList
        ref={listRef}
        key={cols}
        data={shop.loading ? [] : rows}
        keyExtractor={(row) => row.map((p) => p.id).join("|")}
        renderItem={({ item: row }) => (
          <View style={[styles.inner, styles.gridRow, { paddingHorizontal: pagePad }]}>
            {row.map((p) => tile(p, tileWidth))}
          </View>
        )}
        ListHeaderComponent={listHeader}
        ListEmptyComponent={empty}
        ListFooterComponent={<View style={{ height: spacing.xxl * 2 }} />}
        showsVerticalScrollIndicator={isWeb}
        keyboardShouldPersistTaps="handled"
        initialNumToRender={6}
        windowSize={7}
        refreshControl={
          isWeb ? undefined : (
            <RefreshControl
              refreshing={refreshing}
              tintColor={colors.primary}
              onRefresh={async () => {
                setRefreshing(true);
                await shop.reload();
                setRefreshing(false);
              }}
            />
          )
        }
      />

      <FilterSheet
        visible={sheetOpen}
        value={filters}
        categories={shop.categories}
        subcategories={shop.subcategories}
        countFor={countFor}
        onApply={(f) => {
          setFilters(f);
          setSheetOpen(false);
          scrollTop();
        }}
        onClose={() => setSheetOpen(false)}
      />
    </View>
  );
}

function SectionTitle({
  title,
  badge,
  action,
  onAction,
}: {
  title: string;
  badge?: string;
  action?: string;
  onAction?: () => void;
}) {
  return (
    <View style={styles.sectionHead}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm, flex: 1 }}>
        <Text style={styles.sectionTitle} numberOfLines={1}>
          {title}
        </Text>
        {badge ? (
          <View style={styles.sectionBadge}>
            <Text style={styles.sectionBadgeText}>{badge}</Text>
          </View>
        ) : null}
      </View>
      {action ? (
        <Pressable onPress={onAction} hitSlop={8} style={{ flexDirection: "row", alignItems: "center", gap: 2 }}>
          <Text style={styles.sectionAction}>{action}</Text>
          <Icon name="chevron-forward" size={14} color={colors.primary} />
        </Pressable>
      ) : null}
    </View>
  );
}

function ActiveChip({ label, onRemove }: { label: string; onRemove: () => void }) {
  return (
    <Pressable onPress={onRemove} style={styles.activeChip}>
      <Text style={styles.activeChipText} numberOfLines={1}>
        {label}
      </Text>
      <Icon name="close" size={14} color={colors.ink} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.background },
  inner: { width: "100%", maxWidth: MAX_WIDTH, alignSelf: "center" },

  /* header */
  header: { backgroundColor: colors.primary, paddingBottom: spacing.md },
  topRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm, marginBottom: spacing.md },
  hello: { color: colors.onPrimary, fontSize: 18, fontWeight: "800" },
  deliverRow: { flexDirection: "row", alignItems: "center", gap: 4, marginTop: 2 },
  deliver: { color: "rgba(255,255,255,0.92)", fontSize: 13, fontWeight: "500", flexShrink: 1 },
  headerIcon: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: "rgba(255,255,255,0.18)",
    alignItems: "center",
    justifyContent: "center",
  },
  cartBadge: {
    position: "absolute",
    top: -2,
    right: -2,
    minWidth: 18,
    height: 18,
    paddingHorizontal: 4,
    borderRadius: 9,
    backgroundColor: colors.inverse,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
    borderColor: colors.primary,
  },
  cartBadgeText: { color: colors.onInverse, fontSize: 10, fontWeight: "800" },
  adminPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 12,
    height: 34,
    borderRadius: 17,
    backgroundColor: "rgba(0,0,0,0.18)",
  },
  adminText: { color: colors.onPrimary, fontWeight: "700", fontSize: 13 },
  searchRow: { flexDirection: "row", gap: spacing.sm },
  search: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    height: 46,
  },
  searchInput: {
    flex: 1,
    fontSize: 15,
    color: colors.ink,
    height: "100%",
    ...(Platform.OS === "web" ? ({ outlineStyle: "none" } as any) : null),
  },
  filterBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    height: 46,
    minWidth: 46,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    justifyContent: "center",
  },
  filterText: { fontWeight: "700", color: colors.ink },
  filterBadge: {
    position: "absolute",
    top: -5,
    right: -5,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: colors.inverse,
    alignItems: "center",
    justifyContent: "center",
  },
  filterBadgeText: { color: colors.onInverse, fontSize: 10, fontWeight: "800" },

  /* trust */
  trust: {
    flexDirection: "row",
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    marginTop: spacing.lg,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.sm,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  trustItem: { flex: 1, flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 4, justifyContent: "center" },
  trustIcon: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: colors.primarySoft,
    alignItems: "center",
    justifyContent: "center",
  },
  trustText: { fontSize: 12, fontWeight: "600", color: colors.inkSoft, flexShrink: 1 },

  /* sections */
  sectionHead: { flexDirection: "row", alignItems: "center", marginTop: spacing.xl, marginBottom: spacing.md },
  sectionTitle: { fontSize: 19, fontWeight: "800", color: colors.ink, letterSpacing: -0.2, flexShrink: 1 },
  sectionBadge: { backgroundColor: colors.danger, paddingHorizontal: 7, paddingVertical: 2, borderRadius: radius.sm },
  sectionBadgeText: { color: "#fff", fontWeight: "800", fontSize: 12 },
  sectionAction: { color: colors.primary, fontWeight: "700", fontSize: 14 },

  catRail: { gap: spacing.lg, paddingRight: spacing.lg },
  cat: { width: 72, alignItems: "center" },
  catCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  catImg: { width: 64, height: 64 },
  catLabel: { marginTop: 6, fontSize: 12, fontWeight: "600", color: colors.ink, textAlign: "center" },

  rail: { gap: GAP, paddingRight: spacing.lg },
  gridRow: { flexDirection: "row", gap: GAP, marginBottom: GAP },

  /* results */
  resultsHead: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  sortPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 12,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  sortPillText: { fontWeight: "600", color: colors.ink, fontSize: 13 },
  activeRow: { gap: spacing.sm, paddingVertical: spacing.md, alignItems: "center" },
  activeChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 12,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.primarySoft,
    maxWidth: 240,
  },
  activeChipText: { fontSize: 13, fontWeight: "600", color: colors.ink, flexShrink: 1 },
  clearAll: { paddingHorizontal: 8, height: 32, justifyContent: "center" },
  clearAllText: { color: colors.danger, fontWeight: "700", fontSize: 13 },

  /* empty / loading */
  skeletonGrid: { flexDirection: "row", flexWrap: "wrap", gap: GAP },
  skel: { backgroundColor: colors.border, borderRadius: radius.md },
  emptyBox: { alignItems: "center", gap: spacing.sm, paddingVertical: spacing.xxl * 2, paddingHorizontal: spacing.xl },
  retry: { marginTop: spacing.sm, backgroundColor: colors.primary, paddingHorizontal: 20, paddingVertical: 10, borderRadius: radius.pill },
  retryText: { color: "#fff", fontWeight: "700" },
});
