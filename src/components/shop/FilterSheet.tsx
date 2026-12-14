/* Filter + sort sheet: bottom sheet on phones, centred panel on wide screens. */
import { useEffect, useMemo, useState } from "react";
import {
  Modal,
  View,
  Text,
  StyleSheet,
  Pressable,
  ScrollView,
  TextInput,
  Switch,
  useWindowDimensions,
  Platform,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import { Icon } from "@/src/components/icons/Icon";
import { colors, radius, spacing, type } from "@/src/theme";
import i18n from "@/src/i18n";

/** Whole-dollar price for the preset chips ("$10" / "10 $US"). */
function formatPrice(n: number | null) {
  try {
    return new Intl.NumberFormat(i18n.language, {
      style: "currency",
      currency: "USD",
      maximumFractionDigits: 0,
      minimumFractionDigits: 0,
    }).format(n ?? 0);
  } catch {
    return "$" + String(n ?? 0);
  }
}
import type { ShopCategory, ShopSubcategory } from "./useShopData";

export type SortKey = "recommended" | "newest" | "price_asc" | "price_desc" | "rating";

export type ShopFilters = {
  category: string | null;
  subcategory: string | null;
  min: number | null;
  max: number | null;
  sort: SortKey;
  inStock: boolean;
};

export const EMPTY_FILTERS: ShopFilters = {
  category: null,
  subcategory: null,
  min: null,
  max: null,
  sort: "recommended",
  inStock: false,
};

/** Number of active filters (sort excluded), for the badge on the filter button. */
export function countActive(f: ShopFilters) {
  return (f.category ? 1 : 0) + (f.subcategory ? 1 : 0) + (f.min != null || f.max != null ? 1 : 0) + (f.inStock ? 1 : 0);
}

const PRICE_PRESETS: { min: number | null; max: number | null }[] = [
  { min: null, max: 10 },
  { min: 10, max: 25 },
  { min: 25, max: 50 },
  { min: 50, max: null },
];

type Props = {
  visible: boolean;
  value: ShopFilters;
  categories: ShopCategory[];
  subcategories: ShopSubcategory[];
  countFor: (f: ShopFilters) => number;
  onApply: (f: ShopFilters) => void;
  onClose: () => void;
};

export default function FilterSheet({ visible, value, categories, subcategories, countFor, onApply, onClose }: Props) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const wide = width >= 768;
  const [draft, setDraft] = useState<ShopFilters>(value);
  const [minText, setMinText] = useState("");
  const [maxText, setMaxText] = useState("");

  useEffect(() => {
    if (!visible) return;
    setDraft(value);
    setMinText(value.min != null ? String(value.min) : "");
    setMaxText(value.max != null ? String(value.max) : "");
  }, [visible, value]);

  const subs = useMemo(
    () => (draft.category ? subcategories.filter((s) => s.categoryId === draft.category) : []),
    [draft.category, subcategories]
  );
  const count = useMemo(() => countFor(draft), [countFor, draft]);

  const set = (patch: Partial<ShopFilters>) => setDraft((d) => ({ ...d, ...patch }));
  const parse = (s: string) => {
    const n = Number(s.replace(",", "."));
    return s.trim() && Number.isFinite(n) && n >= 0 ? n : null;
  };

  const sorts: { key: SortKey; label: string }[] = [
    { key: "recommended", label: t("sort.none") },
    { key: "newest", label: t("sort.newest") },
    { key: "price_asc", label: t("sort.priceLow") },
    { key: "price_desc", label: t("sort.priceHigh") },
    { key: "rating", label: t("shop.topRated") },
  ];

  const presetLabel = (p: { min: number | null; max: number | null }) =>
    p.min == null
      ? t("shop.under", { price: formatPrice(p.max) })
      : p.max == null
        ? t("shop.over", { price: formatPrice(p.min) })
        : `${formatPrice(p.min)} – ${formatPrice(p.max)}`;

  return (
    <Modal visible={visible} transparent animationType={wide ? "fade" : "slide"} onRequestClose={onClose}>
      <View style={[styles.backdrop, wide && { justifyContent: "center", alignItems: "center" }]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel={t("common.cancel")} />

        <View
          style={[
            styles.sheet,
            wide ? styles.sheetWide : { maxHeight: height * 0.88 },
            { paddingBottom: wide ? spacing.lg : insets.bottom + spacing.md },
          ]}
        >
          {!wide ? <View style={styles.grabber} /> : null}

          <View style={styles.header}>
            <Text style={type.title}>{t("shop.filters")}</Text>
            <Pressable onPress={onClose} hitSlop={10} style={styles.close} accessibilityRole="button">
              <Icon name="close" size={22} color={colors.ink} />
            </Pressable>
          </View>

          <ScrollView contentContainerStyle={{ paddingBottom: spacing.lg }} showsVerticalScrollIndicator={false}>
            <Section title={t("sort.title")}>
              <View style={styles.wrap}>
                {sorts.map((s) => (
                  <Chip key={s.key} label={s.label} active={draft.sort === s.key} onPress={() => set({ sort: s.key })} />
                ))}
              </View>
            </Section>

            <Section title={t("search.category")}>
              <View style={styles.wrap}>
                <Chip label={t("search.all")} active={!draft.category} onPress={() => set({ category: null, subcategory: null })} />
                {categories.map((c) => (
                  <Chip
                    key={c.id}
                    label={c.name}
                    active={draft.category === c.id}
                    onPress={() => set({ category: c.id, subcategory: null })}
                  />
                ))}
              </View>
            </Section>

            {subs.length ? (
              <Section title={t("search.subcategory")}>
                <View style={styles.wrap}>
                  <Chip label={t("search.all")} active={!draft.subcategory} onPress={() => set({ subcategory: null })} />
                  {subs.map((s) => (
                    <Chip key={s.id} label={s.name} active={draft.subcategory === s.id} onPress={() => set({ subcategory: s.id })} />
                  ))}
                </View>
              </Section>
            ) : null}

            <Section title={t("search.priceRange")}>
              <View style={styles.wrap}>
                {PRICE_PRESETS.map((p, i) => {
                  const active = draft.min === p.min && draft.max === p.max;
                  return (
                    <Chip
                      key={i}
                      label={presetLabel(p)}
                      active={active}
                      onPress={() => {
                        const next = active ? { min: null, max: null } : p;
                        set(next);
                        setMinText(next.min != null ? String(next.min) : "");
                        setMaxText(next.max != null ? String(next.max) : "");
                      }}
                    />
                  );
                })}
              </View>
              <View style={styles.priceRow}>
                <PriceInput
                  label={t("search.min")}
                  value={minText}
                  onChange={(s) => {
                    setMinText(s);
                    set({ min: parse(s) });
                  }}
                />
                <View style={styles.dash} />
                <PriceInput
                  label={t("search.max")}
                  value={maxText}
                  onChange={(s) => {
                    setMaxText(s);
                    set({ max: parse(s) });
                  }}
                />
              </View>
            </Section>

            <View style={[styles.section, styles.switchRow]}>
              <View style={{ flex: 1 }}>
                <Text style={type.bodyStrong}>{t("shop.inStockOnly")}</Text>
                <Text style={type.caption}>{t("shop.inStockHint")}</Text>
              </View>
              <Switch
                value={draft.inStock}
                onValueChange={(v) => set({ inStock: v })}
                trackColor={{ true: colors.primary, false: colors.border }}
                thumbColor="#fff"
                {...(Platform.OS === "web" ? ({ activeThumbColor: "#fff" } as any) : null)}
              />
            </View>
          </ScrollView>

          <View style={styles.footer}>
            <Pressable
              onPress={() => {
                setDraft(EMPTY_FILTERS);
                setMinText("");
                setMaxText("");
              }}
              style={({ pressed }) => [styles.btn, styles.btnGhost, pressed && { opacity: 0.7 }]}
            >
              <Text style={styles.btnGhostText}>{t("shop.clearAll")}</Text>
            </Pressable>
            <Pressable
              onPress={() => onApply(draft)}
              style={({ pressed }) => [styles.btn, styles.btnPrimary, pressed && { backgroundColor: colors.primaryDark }]}
            >
              <Text style={styles.btnPrimaryText}>{t("shop.showResults", { count })}</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {children}
    </View>
  );
}

function Chip({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      style={({ pressed }) => [styles.chip, active && styles.chipActive, pressed && { opacity: 0.8 }]}
    >
      {active ? <Icon name="checkmark" size={14} color={colors.onPrimary} /> : null}
      <Text style={[styles.chipText, active && { color: colors.onInverse }]}>{label}</Text>
    </Pressable>
  );
}

function PriceInput({ label, value, onChange }: { label: string; value: string; onChange: (s: string) => void }) {
  return (
    <View style={styles.priceBox}>
      <Text style={type.caption}>{label}</Text>
      <View style={styles.priceInputRow}>
        <Text style={[type.bodyStrong, { color: colors.muted }]}>$</Text>
        <TextInput
          value={value}
          onChangeText={(s) => onChange(s.replace(/[^\d.,]/g, ""))}
          keyboardType="decimal-pad"
          placeholder="0"
          placeholderTextColor={colors.muted}
          style={styles.priceInput}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: colors.overlay, justifyContent: "flex-end" },
  sheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
  },
  sheetWide: { width: 560, maxHeight: "85%", borderRadius: 20, paddingTop: spacing.lg },
  grabber: { alignSelf: "center", width: 40, height: 5, borderRadius: 3, backgroundColor: colors.border, marginBottom: spacing.sm },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingBottom: spacing.sm },
  close: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.background, alignItems: "center", justifyContent: "center" },
  section: { paddingVertical: spacing.md, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  sectionTitle: { ...type.heading, fontSize: 15, marginBottom: spacing.md },
  wrap: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  chipActive: { backgroundColor: colors.inverse, borderColor: colors.inverse },
  chipText: { fontSize: 14, fontWeight: "600", color: colors.ink },
  priceRow: { flexDirection: "row", alignItems: "center", gap: spacing.md, marginTop: spacing.md },
  dash: { width: 12, height: 2, backgroundColor: colors.border },
  priceBox: {
    flex: 1,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  priceInputRow: { flexDirection: "row", alignItems: "center", gap: 4 },
  priceInput: { flex: 1, fontSize: 16, fontWeight: "600", color: colors.ink, paddingVertical: 2, ...(Platform.OS === "web" ? ({ outlineStyle: "none" } as any) : null) },
  switchRow: { flexDirection: "row", alignItems: "center", gap: spacing.md, borderBottomWidth: 0 },
  footer: {
    flexDirection: "row",
    gap: spacing.md,
    paddingTop: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  btn: { height: 50, borderRadius: radius.md, alignItems: "center", justifyContent: "center", paddingHorizontal: spacing.lg },
  btnGhost: { borderWidth: 1, borderColor: colors.border },
  btnGhostText: { fontWeight: "700", color: colors.ink, fontSize: 15 },
  btnPrimary: { flex: 1, backgroundColor: colors.primary },
  btnPrimaryText: { fontWeight: "800", color: colors.onPrimary, fontSize: 15 },
});
