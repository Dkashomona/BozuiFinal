// api/orders.ts

import { functions, auth } from "@/src/services/firebase";
import { CartItem } from "@/src/store/cartStore";
import { httpsCallable } from "firebase/functions";

/* ==========================================================
   INTERNAL: ENSURE AUTH TOKEN IS FRESH
========================================================== */
async function ensureAuth() {
  const user = auth.currentUser;
  if (!user) {
    throw new Error("User not authenticated");
  }

  // Force token refresh to avoid stale auth on Web
  await user.getIdToken(true);
}

/* ==========================================================
   1) CREATE ORDER (CALLABLE — SERVER IS SOURCE OF TRUTH)
========================================================== */
/** Only ids and quantities go to the server — it looks up prices itself. */
function toOrderLines(items: CartItem[]) {
  return items.map((i) => ({
    id: i.id,
    qty: i.qty,
    ...(i.size ? { size: i.size } : {}),
    ...(i.color ? { color: i.color } : {}),
  }));
}

export async function createOrder(items: CartItem[], address: any, paymentMethod: "cash" | "card" = "cash") {
  await ensureAuth();

  const fn = httpsCallable(functions, "createOrder");
  const res = await fn({ items: toOrderLines(items), address, paymentMethod });

  return res.data as { orderId: string };
}

export type OrderQuote = {
  subtotal: number;
  discount: number;
  tax: number;
  shipping: number;
  total: number;
};

/** Ask the server for the exact price (same rules as createOrder) without placing the order. */
export async function quoteOrder(items: CartItem[], address: any) {
  await ensureAuth();

  const fn = httpsCallable(functions, "quoteOrder");
  const res = await fn({ items: toOrderLines(items), address });

  return res.data as OrderQuote;
}

/* ==========================================================
   2) MOBILE PAYMENT SHEET (CALLABLE)
========================================================== */
export async function createPaymentSheet(params: { orderId: string }) {
  await ensureAuth();

  const fn = httpsCallable(functions, "createPaymentSheet");
  const res = await fn(params);

  return res.data;
}

/* ==========================================================
   3) WEB STRIPE CHECKOUT (CALLABLE — CORRECT)
========================================================== */
export async function createCheckoutSession(orderId: string) {
  await ensureAuth();

  const fn = httpsCallable(functions, "createCheckoutSession");
  const res = await fn({ orderId });

  return res.data as { url: string };
}
