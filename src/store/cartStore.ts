import { create } from "zustand";
import AsyncStorage from "@react-native-async-storage/async-storage";

/** Same rules as the server (functions/src/index.ts). The server total is final. */
export const FREE_SHIPPING_THRESHOLD = 50;
export const SHIPPING_FEE = 5.99;
export const MAX_QTY = 99;
const clampQty = (q: unknown) => Math.min(MAX_QTY, Math.max(1, Math.floor(Number(q) || 1)));

export type CartItem = {
  id: string;
  name: string;
  image: string;
  price: number;     // ALWAYS number
  size?: string;
  color?: string;
  qty: number;       // ALWAYS number
};

type CartState = {
  items: CartItem[];
  saved: CartItem[];

  subtotal: number;
  tax: number;
  shippingFee: number;
  total: number;

  addToCart: (item: {
    id: string;
    name: string;
    image: string;
    price: number | string;
    qty?: number | string;
    size?: string;
    color?: string;
  }) => void;

  updateQty: (id: string, qty: number) => void;
  removeFromCart: (id: string) => void;
  clearCart: () => void;

  saveForLater: (id: string) => void;
  restoreFromSaved: (id: string) => void;
  removeSaved: (id: string) => void;

  /** internal: recalculates totals */
  calculateTotals: (items: CartItem[]) => {
    subtotal: number;
    tax: number;
    shippingFee: number;
    total: number;
  };
};

export const useCartStore = create<CartState>()((set, get) => ({
  items: [],
  saved: [],

  subtotal: 0,
  tax: 0,
  shippingFee: 0,
  total: 0,

  /* --------------------------------------------------------
     INTERNAL: Calculate totals (subtotal, tax, shipping, etc.)
  ---------------------------------------------------------*/
  calculateTotals: (items) => {
    const subtotal = items.reduce(
      (sum, item) => sum + item.price * item.qty,
      0
    );

    const tax = 0; // Tax depends on the delivery country — calculated by the server at checkout.
    const shippingFee =
      items.length === 0 || subtotal >= FREE_SHIPPING_THRESHOLD ? 0 : SHIPPING_FEE;
    const total = subtotal + tax + shippingFee;

    return { subtotal, tax, shippingFee, total };
  },

  /* --------------------------------------------------------
     ADD ITEM TO CART
  ---------------------------------------------------------*/
  addToCart: (item) =>
    set((state) => {
      const price = Number(item.price) || 0;
      const qty = clampQty(item.qty);

      const existing = state.items.find((i) => i.id === item.id);

      let updatedItems;

      if (existing) {
        updatedItems = state.items.map((i) =>
          i.id === item.id ? { ...i, qty: clampQty(i.qty + qty) } : i
        );
      } else {
        updatedItems = [
          ...state.items,
          {
            id: item.id,
            name: item.name,
            image: item.image,
            size: item.size,
            color: item.color,
            price,
            qty,
          },
        ];
      }

      const totals = state.calculateTotals(updatedItems);

      return {
        items: updatedItems,
        ...totals,
      };
    }),

  /* --------------------------------------------------------
     UPDATE QUANTITY
  ---------------------------------------------------------*/
  updateQty: (id, qty) =>
    set((state) => {
      const updatedItems = state.items.map((i) =>
        i.id === id ? { ...i, qty: clampQty(qty) } : i
      );

      const totals = state.calculateTotals(updatedItems);

      return {
        items: updatedItems,
        ...totals,
      };
    }),

  /* --------------------------------------------------------
     REMOVE ITEM
  ---------------------------------------------------------*/
  removeFromCart: (id) =>
    set((state) => {
      const updatedItems = state.items.filter((i) => i.id !== id);

      const totals = state.calculateTotals(updatedItems);

      return {
        items: updatedItems,
        ...totals,
      };
    }),

  /* --------------------------------------------------------
     CLEAR CART
  ---------------------------------------------------------*/
  clearCart: () =>
    set(() => ({
      items: [],
      subtotal: 0,
      tax: 0,
      shippingFee: 0,
      total: 0,
    })),

  /* --------------------------------------------------------
     SAVE FOR LATER
  ---------------------------------------------------------*/
  saveForLater: (id) =>
    set((state) => {
      const item = state.items.find((i) => i.id === id);
      if (!item) return state;

      const updatedItems = state.items.filter((i) => i.id !== id);
      const totals = state.calculateTotals(updatedItems);

      return {
        items: updatedItems,
        saved: [...state.saved, item],
        ...totals,
      };
    }),

  /* --------------------------------------------------------
     RESTORE SAVED ITEM BACK TO CART
  ---------------------------------------------------------*/
  removeSaved: (id) => set((state) => ({ saved: state.saved.filter((i) => i.id !== id) })),

  restoreFromSaved: (id) =>
    set((state) => {
      const item = state.saved.find((i) => i.id === id);
      if (!item) return state;

      const updatedSaved = state.saved.filter((i) => i.id !== id);
      const updatedItems = [...state.items, item];

      const totals = state.calculateTotals(updatedItems);

      return {
        items: updatedItems,
        saved: updatedSaved,
        ...totals,
      };
    }),
}));

/* --------------------------------------------------------
   PERSISTENCE — keep the cart when the app is closed or the
   page is reloaded. (Done by hand: zustand/middleware uses
   import.meta, which breaks the web build.)
---------------------------------------------------------*/
const CART_KEY = "bozuishop.cart";

AsyncStorage.getItem(CART_KEY)
  .then((raw) => {
    if (!raw) return;
    const saved = JSON.parse(raw);
    const items: CartItem[] = Array.isArray(saved?.items) ? saved.items : [];
    const savedForLater: CartItem[] = Array.isArray(saved?.saved) ? saved.saved : [];
    // Only restore if nothing was added before storage finished loading.
    if (useCartStore.getState().items.length === 0 && items.length > 0) {
      useCartStore.setState({
        items,
        saved: savedForLater,
        ...useCartStore.getState().calculateTotals(items),
      });
    }
  })
  .catch(() => {})
  .finally(() => {
    useCartStore.subscribe((state) => {
      AsyncStorage.setItem(CART_KEY, JSON.stringify({ items: state.items, saved: state.saved })).catch(() => {});
    });
  });
