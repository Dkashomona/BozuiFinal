import { useLocalSearchParams, router } from "expo-router";
import { useEffect, useState, useCallback, useMemo } from "react";
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Image,
} from "react-native";

import ProductGalleryPremium from "@/src/components/products/ProductGallery";
import ProductSpecs from "@/src/components/products/ProductSpecs";
import ReviewList from "@/src/components/reviews/ReviewList";
import CreateReview from "@/src/components/reviews/CreateReview";
import WhatsAppHelpButton from "@/src/components/products/WhatsAppHelpButton";

import If from "@/src/components/common/If";

import { db, auth } from "@/src/services/firebase";
import {
  doc,
  getDoc,
  collection,
  query,
  where,
  getDocs,
} from "firebase/firestore";

import { useCartStore } from "@/src/store/cartStore";
import type { Review } from "@/src/types/review";
import { useTranslation } from "react-i18next";
import { formatPrice } from "@/src/utils/format";
import { theme } from "@/src/theme";

export default function ProductPage() {
  const { t } = useTranslation();
  const { id } = useLocalSearchParams();
  const productId = String(id);

  const [product, setProduct] = useState<any>(null);
  const stock = Number(product?.stock ?? 0);
  const inStock = stock > 0;
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string>("");

  const [color, setColor] = useState<string | null>(null);
  const [size, setSize] = useState<string | null>(null);

  const [reviews, setReviews] = useState<Review[]>([]);

  const addToCart = useCartStore((s) => s.addToCart);

  /* ---------------- LOAD PRODUCT ---------------- */
  const loadProduct = useCallback(async () => {
    if (!productId) return;

    const snap = await getDoc(doc(db, "products", productId));
    if (snap.exists()) {
      setProduct({ id: productId, ...snap.data() });
    }

    setLoading(false);
  }, [productId]);

  useEffect(() => {
    loadProduct();
  }, [loadProduct]);

  /* ---------------- LOAD REVIEWS ---------------- */
  const loadReviews = useCallback(async () => {
    if (!productId) return;

    const q = query(
      collection(db, "reviews"),
      where("productId", "==", productId),
    );

    const snap = await getDocs(q);

    setReviews(
      snap.docs
        .map((d) => ({ ...(d.data() as Review), id: d.id }))
        .sort(
          (a, b) =>
            (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0),
        ),
    );
  }, [productId]);

  useEffect(() => {
    loadReviews();
  }, [loadReviews]);

  /* ---------------- DERIVED ---------------- */
  const colors = useMemo(
    () => Object.keys(product?.colorImages ?? {}),
    [product],
  );

  const sizes = useMemo(() => product?.sizes ?? [], [product]);

  const images = useMemo(() => {
    if (color && product?.colorImages?.[color]) {
      return product.colorImages[color];
    }
    return product?.images ?? [];
  }, [product, color]);

  /* ---------------- CART ---------------- */
  function handleAdd() {
    if (!color || !size) {
      setError(t("product.selectOptions"));
      return;
    }

    if (!inStock) {
      setError(t("product.outOfStockMessage"));
      return;
    }

    addToCart({
      id: product.id,
      name: product.name,
      image: images[0] ?? "",
      price: Number(product.price),
      color,
      size,
      qty: 1,
    });

    router.push("/(tabs)/cart");
  }

  /* ---------------- LOADING ---------------- */
  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" />
      </View>
    );
  }

  if (!product) {
    return (
      <View style={styles.center}>
        <Text>{t("product.notFound")}</Text>
      </View>
    );
  }

  /* ---------------- UI ---------------- */
  return (
    <ScrollView contentContainerStyle={styles.page}>
      {/* BACK BUTTON */}
      <TouchableOpacity
        style={styles.backBtn}
        onPress={() => {
          if (router.canGoBack()) {
            router.back();
          } else {
            router.replace("/");
          }
        }}
      >
        <Text style={styles.backText}>‹ {t("common.back")}</Text>
      </TouchableOpacity>

      <ProductGalleryPremium images={images} />

      <Text style={styles.name}>{product.name}</Text>
      <Text style={styles.price}>{formatPrice(product.price)}</Text>

      <Text style={styles.label}>{t("product.selectColor")}</Text>
      <View style={styles.row}>
        {colors.map((c) => (
          <TouchableOpacity
            key={c}
            disabled={!inStock}
            onPress={() => setColor(c)}
            style={[
              styles.colorWrap,
              color === c && styles.colorActive,
              !inStock && styles.colorDisabled,
            ]}
          >
            <Image
              source={{ uri: product.colorImages[c][0] }}
              style={styles.color}
            />

            {!inStock && <Text style={styles.outText}>{t("product.out")}</Text>}
          </TouchableOpacity>
        ))}
      </View>

      <Text style={styles.label}>{t("product.selectSize")}</Text>

      <View style={styles.row}>
        {sizes.map((s: string) => (
          <TouchableOpacity
            key={s}
            disabled={!inStock}
            onPress={() => setSize(s)}
            style={[
              styles.sizeBtn,
              size === s && styles.sizeActive,
              !inStock && styles.sizeDisabled,
            ]}
          >
            <Text
              style={[styles.sizeText, size === s && { color: theme.colors.onPrimary }, !inStock && styles.sizeTextDisabled]}
            >
              {s}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <If condition={!!error}>
        <Text style={styles.error}>{error}</Text>
      </If>

      <TouchableOpacity style={styles.cartBtn} onPress={handleAdd}>
        <Text style={styles.cartTxt}>{inStock ? t("product.addToCart") : t("product.outOfStock")}</Text>
      </TouchableOpacity>

      <WhatsAppHelpButton
        product={{
          id: product.id,
          name: product.name,
          price: Number(product.price),
        }}
        color={color}
        size={size}
      />

      <ProductSpecs product={product} />

      {/* -------- REVIEWS -------- */}
      <Text style={styles.reviewHeader}>{t("product.reviews")}</Text>

      <If condition={!!auth.currentUser}>
        <CreateReview productId={productId} onSubmitted={loadReviews} />
      </If>

      <ReviewList
        productId={productId}
        reviews={reviews}
        reloadReviews={loadReviews}
        user={auth.currentUser ?? null}
      />
    </ScrollView>
  );
}

/* ---------------- STYLES ---------------- */
const C = theme.colors;
const styles = StyleSheet.create({
  page: {
    paddingHorizontal: theme.spacing.lg,
    paddingTop: 50, // prevents phone status bar overlap
    paddingBottom: theme.spacing.xxl,
    backgroundColor: C.background,
  },
  center: { flex: 1, justifyContent: "center", alignItems: "center" },
  name: { ...theme.type.title, marginTop: theme.spacing.lg },
  price: { fontSize: 24, fontWeight: "800", color: C.primary, marginTop: theme.spacing.xs },
  label: { ...theme.type.label, marginTop: theme.spacing.xl, textTransform: "uppercase", letterSpacing: 0.6 },
  row: { flexDirection: "row", flexWrap: "wrap", gap: 10, marginTop: theme.spacing.sm },
  color: { width: 50, height: 50, borderRadius: theme.radius.sm },
  cartBtn: {
    marginTop: theme.spacing.xl,
    backgroundColor: C.primary,
    minHeight: 52,
    justifyContent: "center",
    borderRadius: theme.radius.md,
  },
  cartTxt: { color: C.onPrimary, textAlign: "center", fontSize: 16, fontWeight: "700" },
  error: { color: C.danger, marginTop: theme.spacing.md },
  reviewHeader: { ...theme.type.title, marginTop: theme.spacing.xxl, marginBottom: theme.spacing.md },
  backBtn: {
    marginBottom: theme.spacing.md,
    alignSelf: "flex-start",
    backgroundColor: C.surface,
    borderWidth: 1,
    borderColor: C.border,
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: theme.radius.pill,
  },
  backText: { fontSize: 14, fontWeight: "700", color: C.ink },
  colorWrap: {
    borderRadius: theme.radius.md,
    padding: 3,
    borderWidth: 2,
    borderColor: "transparent",
    position: "relative",
  },
  colorActive: { borderColor: C.primary },
  colorDisabled: { opacity: 0.4 },
  outText: {
    position: "absolute",
    bottom: 2,
    right: 4,
    fontSize: 10,
    fontWeight: "800",
    color: C.danger,
  },
  sizeBtn: {
    minWidth: 48,
    alignItems: "center",
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: theme.radius.sm,
    borderWidth: 1,
    borderColor: C.border,
    backgroundColor: C.surface,
  },
  sizeActive: { backgroundColor: C.primary, borderColor: C.primary },
  sizeDisabled: { opacity: 0.4 },
  sizeText: { fontWeight: "700", color: C.ink },
  sizeTextDisabled: { color: C.muted },
});
