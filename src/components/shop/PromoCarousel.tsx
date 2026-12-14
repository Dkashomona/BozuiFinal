/* Swipeable campaign banners with dots and auto-advance. */
import { useEffect, useRef, useState } from "react";
import { View, Text, StyleSheet, ScrollView, Pressable, Image, Platform } from "react-native";
import { useTranslation } from "react-i18next";
import { Icon } from "@/src/components/icons/Icon";
import { colors, radius, spacing } from "@/src/theme";
import type { ShopCampaign } from "./useShopData";

type Props = {
  campaigns: ShopCampaign[];
  width: number;
  onOpen: (c: ShopCampaign) => void;
};

const ACCENTS = ["#E67E22", "#2F6FDE", "#1E9E5A", "#8E44AD", "#D64545"];

export default function PromoCarousel({ campaigns, width, onOpen }: Props) {
  const { t } = useTranslation();
  const ref = useRef<any>(null);
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const height = width >= 900 ? 300 : width >= 600 ? 220 : Math.round(width * 0.5);

  // Fall back to a brand banner when there is no live campaign.
  const slides: (ShopCampaign | null)[] = campaigns.length ? campaigns : [null];

  useEffect(() => {
    if (paused || slides.length < 2 || width <= 0) return;
    const id = setInterval(() => {
      const next = (index + 1) % slides.length;
      ref.current?.scrollTo({ x: next * width, animated: true });
      setIndex(next);
    }, 5000);
    return () => clearInterval(id);
  }, [index, paused, slides.length, width]);

  if (width <= 0) return <View style={{ height }} />;

  return (
    <View>
      <ScrollView
        ref={ref}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        scrollEventThrottle={64}
        onMomentumScrollEnd={(e) => setIndex(Math.round(e.nativeEvent.contentOffset.x / width))}
        onScroll={
          Platform.OS === "web" ? (e) => setIndex(Math.round(e.nativeEvent.contentOffset.x / width)) : undefined
        }
        onTouchStart={() => setPaused(true)}
        onTouchEnd={() => setPaused(false)}
        style={{ width, borderRadius: radius.lg }}
      >
        {slides.map((c, i) => {
          const accent = ACCENTS[i % ACCENTS.length];
          const content = (
            <View style={styles.overlay}>
              <View style={{ maxWidth: Math.min(width * 0.75, 520) }}>
                {c?.discountPercent ? (
                  <View style={[styles.chip, { backgroundColor: colors.danger }]}>
                    <Text style={styles.chipText}>{t("shop.upTo", { pct: Math.round(c.discountPercent) })}</Text>
                  </View>
                ) : (
                  <View style={[styles.chip, { backgroundColor: "rgba(255,255,255,0.22)" }]}>
                    <Text style={styles.chipText}>{c ? t("shop.deal") : "Bozuishop"}</Text>
                  </View>
                )}
                <Text style={[styles.title, width < 600 && { fontSize: 22 }]} numberOfLines={2}>
                  {c ? c.title : t("shop.heroTitle")}
                </Text>
                {(c ? c.subtitle : t("shop.heroSubtitle")) ? (
                  <Text style={styles.subtitle} numberOfLines={2}>
                    {c ? c.subtitle : t("shop.heroSubtitle")}
                  </Text>
                ) : null}
                {c ? (
                  <View style={styles.cta}>
                    <Text style={styles.ctaText}>{t("shop.shopNow")}</Text>
                    <Icon name="arrow-forward" size={16} color={colors.ink} />
                  </View>
                ) : null}
              </View>
            </View>
          );
          return (
            <Pressable
              key={c?.id ?? "brand"}
              onPress={() => c && onOpen(c)}
              onHoverIn={() => setPaused(true)}
              onHoverOut={() => setPaused(false)}
              style={{ width, height }}
            >
              {c?.bannerImage ? (
                <View style={[styles.slide, { backgroundColor: accent }]}>
                  <Image source={{ uri: c.bannerImage }} style={StyleSheet.absoluteFill} resizeMode="cover" />
                  {content}
                </View>
              ) : (
                <View style={[styles.slide, { backgroundColor: accent }]}>
                  <View style={styles.decoA} />
                  <View style={styles.decoB} />
                  {content}
                </View>
              )}
            </Pressable>
          );
        })}
      </ScrollView>

      {slides.length > 1 ? (
        <View style={styles.dots}>
          {slides.map((_, i) => (
            <Pressable
              key={i}
              hitSlop={6}
              onPress={() => {
                ref.current?.scrollTo({ x: i * width, animated: true });
                setIndex(i);
              }}
              style={[styles.dot, i === index && styles.dotActive]}
            />
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  slide: { flex: 1, borderRadius: radius.lg, overflow: "hidden" },
  overlay: {
    flex: 1,
    justifyContent: "flex-end",
    padding: spacing.xl,
    backgroundColor: "rgba(10,12,16,0.38)",
  },
  chip: { alignSelf: "flex-start", paddingHorizontal: 10, paddingVertical: 4, borderRadius: radius.pill, marginBottom: spacing.sm },
  chipText: { color: "#fff", fontWeight: "800", fontSize: 12, letterSpacing: 0.3 },
  title: { color: "#fff", fontSize: 30, fontWeight: "800", letterSpacing: -0.4 },
  subtitle: { color: "rgba(255,255,255,0.9)", fontSize: 15, marginTop: 4 },
  cta: {
    marginTop: spacing.md,
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: colors.surface,
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: radius.pill,
  },
  ctaText: { color: colors.ink, fontWeight: "800", fontSize: 14 },
  decoA: {
    position: "absolute",
    right: -60,
    top: -60,
    width: 220,
    height: 220,
    borderRadius: 110,
    backgroundColor: "rgba(255,255,255,0.12)",
  },
  decoB: {
    position: "absolute",
    right: 60,
    bottom: -80,
    width: 180,
    height: 180,
    borderRadius: 90,
    backgroundColor: "rgba(255,255,255,0.08)",
  },
  dots: { flexDirection: "row", justifyContent: "center", gap: 6, marginTop: spacing.sm },
  dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: colors.border },
  dotActive: { width: 20, backgroundColor: colors.primary },
});
