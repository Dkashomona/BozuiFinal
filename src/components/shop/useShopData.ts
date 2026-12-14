/* ==========================================================
   SHOP DATA — products, categories, campaigns and wishlist
   loaded once for the home screen.
========================================================== */
import { useCallback, useEffect, useMemo, useState } from "react";
import { Platform, Alert } from "react-native";
import { arrayRemove, arrayUnion, collection, doc, getDoc, getDocs, updateDoc } from "firebase/firestore";
import { router } from "expo-router";
import { db } from "@/src/services/firebase";
import { useAuth } from "@/src/store/authStore";
import i18n from "@/src/i18n";

export type ShopProduct = {
  id: string;
  name: string;
  price?: number;
  images?: string[];
  stock?: number;
  status?: string;
  categoryId?: string;
  subcategoryId?: string;
  averageRating?: number;
  reviewCount?: number;
  createdAt?: any;
};

export type ShopCategory = { id: string; name: string; icon?: string };
export type ShopSubcategory = { id: string; name: string; categoryId: string };

export type ShopCampaign = {
  id: string;
  title: string;
  subtitle?: string;
  bannerImage?: string;
  productIds: string[];
  type?: string;
  priority?: number;
  discountPercent?: number;
  /** The server only prices campaigns flagged active: true. */
  priced?: boolean;
};

function toMillis(v: any): number | null {
  if (!v) return null;
  if (typeof v?.toMillis === "function") return v.toMillis();
  if (typeof v === "number") return v;
  const d = new Date(v).getTime();
  return Number.isFinite(d) ? d : null;
}

export function useShopData() {
  const { uid } = useAuth();
  const [products, setProducts] = useState<ShopProduct[]>([]);
  const [categories, setCategories] = useState<ShopCategory[]>([]);
  const [subcategories, setSubcategories] = useState<ShopSubcategory[]>([]);
  const [campaigns, setCampaigns] = useState<ShopCampaign[]>([]);
  const [wishlist, setWishlist] = useState<Record<string, boolean>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const load = useCallback(async () => {
    setError(false);
    try {
      const [p, c, s, k] = await Promise.all([
        getDocs(collection(db, "products")),
        getDocs(collection(db, "categories")),
        getDocs(collection(db, "subcategories")),
        getDocs(collection(db, "campaigns")).catch(() => null),
      ]);

      setProducts(
        p.docs
          .map((d) => ({ id: d.id, ...(d.data() as any) }) as ShopProduct)
          .filter((x) => !!x.name)
      );
      setCategories(c.docs.map((d) => ({ id: d.id, name: d.data().name, icon: d.data().icon })).filter((x) => x.name));
      setSubcategories(
        s.docs.map((d) => ({ id: d.id, name: d.data().name, categoryId: d.data().categoryId })).filter((x) => x.name)
      );

      const now = Date.now();
      const live = (k?.docs ?? [])
        .map((d) => {
          const data: any = d.data();
          const start = toMillis(data.startDate);
          const end = toMillis(data.endDate) ?? toMillis(data.config?.endAt);
          if (data.isActive === false || data.active === false) return null;
          if (start && start > now) return null;
          if (end && end < now) return null;
          const pct = Number(data.config?.discountPercent);
          return {
            id: d.id,
            title: data.title ?? "",
            subtitle: data.subtitle,
            bannerImage: data.bannerImage,
            productIds: Array.isArray(data.productIds) ? data.productIds : [],
            type: data.type,
            priority: Number(data.priority) || 99,
            discountPercent: Number.isFinite(pct) && pct > 0 ? Math.min(pct, 90) : undefined,
            priced: data.active === true,
          } as ShopCampaign;
        })
        .filter(Boolean) as ShopCampaign[];
      setCampaigns(live.sort((a, b) => (a.priority ?? 99) - (b.priority ?? 99)));
    } catch (e) {
      console.warn("shop load failed", e);
      setError(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  // Wishlist follows the signed-in user.
  const [wishOrder, setWishOrder] = useState<string[]>([]);
  const refreshWishlist = useCallback(async () => {
    if (!uid) {
      setWishlist({});
      setWishOrder([]);
      return;
    }
    try {
      const snap = await getDoc(doc(db, "users", uid));
      const ids: string[] = snap.data()?.wishlist ?? [];
      const map: Record<string, boolean> = {};
      ids.forEach((id) => (map[id] = true));
      setWishlist(map);
      setWishOrder(ids);
    } catch {
      /* keep what we have */
    }
  }, [uid]);

  useEffect(() => {
    refreshWishlist();
  }, [refreshWishlist]);

  const toggleWishlist = useCallback(
    async (productId: string) => {
      if (!uid) {
        const msg = i18n.t("product.loginToSave");
        if (Platform.OS === "web") {
          if (window.confirm(msg)) router.push("/login");
        } else {
          Alert.alert(msg, undefined, [
            { text: i18n.t("common.cancel"), style: "cancel" },
            { text: i18n.t("common.signIn"), onPress: () => router.push("/login") },
          ]);
        }
        return;
      }
      const active = !!wishlist[productId];
      setWishlist((w) => ({ ...w, [productId]: !active }));
      try {
        await updateDoc(doc(db, "users", uid), {
          wishlist: active ? arrayRemove(productId) : arrayUnion(productId),
        });
      } catch {
        setWishlist((w) => ({ ...w, [productId]: active }));
      }
    },
    [uid, wishlist]
  );

  /** product id → best live discount (%) from campaigns */
  const discounts = useMemo(() => {
    const map: Record<string, number> = {};
    for (const c of campaigns) {
      // Only show a reduced price for campaign types the server applies to every
      // unit of the product (see priceOrder in functions/src/index.ts).
      if (!c.discountPercent || !c.priced || (c.type !== "FLASH_SALE" && c.type !== "BUY_X_GET_Y_PERCENT")) continue;
      for (const id of c.productIds) map[id] = Math.max(map[id] ?? 0, c.discountPercent);
    }
    return map;
  }, [campaigns]);

  const productById = useMemo(() => {
    const m: Record<string, ShopProduct> = {};
    products.forEach((p) => (m[p.id] = p));
    return m;
  }, [products]);

  return {
    products,
    productById,
    categories,
    subcategories,
    campaigns,
    discounts,
    wishlist,
    /** wishlist ids, most recently added last (as stored) */
    wishOrder,
    toggleWishlist,
    refreshWishlist,
    loading,
    error,
    reload: load,
  };
}
