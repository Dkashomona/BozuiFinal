/* ===========================================================
   FIREBASE FUNCTIONS v2 — STRIPE + REVIEWS (FIXED VERSION)
=========================================================== */

import cors from "cors";
import Stripe from "stripe";
import * as admin from "firebase-admin";

import { defineSecret } from "firebase-functions/params";
import { onRequest, onCall, HttpsError } from "firebase-functions/v2/https";
import { onDocumentCreated, onDocumentWritten } from "firebase-functions/v2/firestore";
import { onSchedule } from "firebase-functions/v2/scheduler";
import "./notifications/orderTriggers";
import "./notifications/refundTriggers";
import "./notifications/statusTriggers";
import "./notifications/reviewTriggers";
import "./notifications/userTriggers";
import { writeAudit, actorFromUid } from "./audit";
export * from "./audit";
export * from "./seed";
export * from "./moderation";

/** Record an admin action in the activity log. Never blocks the action itself. */
async function audit(uid: string | undefined, action: string, collection: string, docId: string, label?: string, changes: { field: string; from: any; to: any }[] = [], note?: string) {
  try {
    const actor = uid ? await actorFromUid(uid) : { uid: null, name: "System", type: "system" };
    await writeAudit({ actor, action, collection, docId, label, changes, note });
  } catch (e) {
    console.warn("audit failed", e);
  }
}


const ALLOWED_ORIGINS_CORS = [
  "https://bozuishopworld.web.app",
  "https://bozuishopworld.firebaseapp.com",
  "http://localhost:8081",
  "http://localhost:19006",
];

admin.initializeApp();
const db = admin.firestore();
// CORS is limited to our own web origins (see ALLOWED_ORIGINS below).
const corsHandler = cors({
  origin: (origin, cb) => cb(null, !origin || ALLOWED_ORIGINS_CORS.includes(origin)),
});

/* ===========================================================
   SECRETS
=========================================================== */
const STRIPE_SECRET_KEY = defineSecret("STRIPE_SECRET_KEY");
const STRIPE_WEBHOOK_SECRET = defineSecret("STRIPE_WEBHOOK_SECRET");

/* ===========================================================
   TYPES
=========================================================== */
type CartItem = {
  id: string;
  name: string;
  qty: number;
  price: number;        // base price (from Firestore ONLY)
  size?: string;
  color?: string;

  unitPrice?: number;   // final price after campaigns
  campaignId?: string;
};

function normalizeCountry(country?: string): string {
  if (!country) return "US";

  const c = country.toUpperCase().trim();

  if (c === "USA" || c === "UNITED STATES" || c === "UNITED STATES OF AMERICA") {
    return "US";
  }

  return c;
}

/* ===========================================================
   INPUT VALIDATION (never trust the client)
=========================================================== */
const MAX_LINES = 50;
const MAX_QTY = 99;
const ID_RE = /^[A-Za-z0-9_-]{1,128}$/;

/** Allowed origins for Stripe redirects and CORS. */
const ALLOWED_ORIGINS = ALLOWED_ORIGINS_CORS;
const DEFAULT_ORIGIN = ALLOWED_ORIGINS[0];

function safeOrigin(raw?: string | null): string {
  if (!raw) return DEFAULT_ORIGIN;
  try {
    const origin = new URL(raw).origin;
    return ALLOWED_ORIGINS.includes(origin) ? origin : DEFAULT_ORIGIN;
  } catch {
    return DEFAULT_ORIGIN;
  }
}

type OrderLine = { id: string; qty: number; size?: string; color?: string };

function cleanString(v: unknown, max: number): string {
  return typeof v === "string" ? v.trim().slice(0, max) : "";
}

/** Validate and normalise cart lines: real ids, whole quantities 1–99, duplicates merged. */
function parseOrderLines(raw: unknown): OrderLine[] {
  if (!Array.isArray(raw) || raw.length === 0 || raw.length > MAX_LINES) {
    throw new HttpsError("invalid-argument", "Invalid items");
  }
  const merged = new Map<string, OrderLine>();
  for (const r of raw) {
    const id = typeof r?.id === "string" ? r.id : "";
    const qty = Number(r?.qty);
    if (!ID_RE.test(id) || !Number.isInteger(qty) || qty < 1 || qty > MAX_QTY) {
      throw new HttpsError("invalid-argument", "Invalid item");
    }
    const size = cleanString(r?.size, 40) || undefined;
    const color = cleanString(r?.color, 40) || undefined;
    const prev = merged.get(id);
    if (prev) {
      prev.qty = Math.min(MAX_QTY, prev.qty + qty);
    } else {
      merged.set(id, { id, qty, ...(size ? { size } : {}), ...(color ? { color } : {}) });
    }
  }
  return [...merged.values()];
}

/** Validate the delivery address and keep only known fields. */
function parseAddress(raw: any) {
  const address = {
    fullname: cleanString(raw?.fullname, 80),
    phone: cleanString(raw?.phone, 20),
    street: cleanString(raw?.street, 120),
    city: cleanString(raw?.city, 60),
    state: cleanString(raw?.state, 60),
    zip: cleanString(raw?.zip, 12),
    country: cleanString(raw?.country, 56),
  };
  if (!address.fullname || !address.street || !address.city || !address.country || !address.phone) {
    throw new HttpsError("invalid-argument", "Incomplete delivery address");
  }
  if (!/^\+?[0-9 ()-]{7,20}$/.test(address.phone)) {
    throw new HttpsError("invalid-argument", "Invalid phone number");
  }
  return address;
}

async function requireAdmin(uid?: string) {
  if (!uid) throw new HttpsError("unauthenticated", "Login required");
  const snap = await db.collection("users").doc(uid).get();
  if (snap.data()?.role !== "admin") {
    throw new HttpsError("permission-denied", "Admins only");
  }
}

/** Price an order on the server (prices, campaigns, tax, shipping all from Firestore). */
async function priceOrder(uid: string, lines: OrderLine[], country: string) {
  const baseItems = await Promise.all(
    lines.map(async (line) => {
      const snap = await db.collection("products").doc(line.id).get();
      if (!snap.exists) {
        throw new HttpsError("not-found", "Product missing");
      }
      const product = snap.data()!;
      const price = Number(product.price);
      if (!Number.isFinite(price) || price <= 0) {
        throw new HttpsError("failed-precondition", `Unavailable: ${product.name ?? line.id}`);
      }
      return {
        id: line.id,
        name: String(product.name ?? ""),
        image: product.images?.[0] ?? null,
        qty: line.qty,
        price,
        unitPrice: price,
        ...(line.size ? { size: line.size } : {}),
        ...(line.color ? { color: line.color } : {}),
      };
    })
  );

  const campaign = await applyCampaigns(baseItems, uid);
  const tax = calculateTax(campaign.total, country);
  const shipping = calculateShipping(campaign.total);
  const total = Math.round((campaign.total + tax + shipping) * 100) / 100;
  const amount = Math.round(total * 100);

  return { campaign, tax, shipping, total, amount };
}

/* ===========================================================
   UTIL — STRIPE CUSTOMER
=========================================================== */
async function getOrCreateCustomer(uid: string, stripe: Stripe) {
  const ref = db.collection("users").doc(uid);
  const snap = await ref.get();

  if (snap.exists && snap.data()?.stripeCustomerId) {
    return snap.data()!.stripeCustomerId;
  }

  const customer = await stripe.customers.create({ metadata: { uid } });
  await ref.set({ stripeCustomerId: customer.id }, { merge: true });

  return customer.id;
}


/* ---------------------------------------------------------
   UTIL — NOTIFY ADMINS
--------------------------------------------------------- */
async function sendAdminNotification(message: string) {
  const snap = await db.collection("admin_devices").get();
  if (snap.empty) return;

  await fetch("https://exp.host/--/api/v2/push/send", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(
      snap.docs.map((d) => ({
        to: d.data().expoPushToken,
        title: "Bozuishop Admin",
        body: message,
        sound: "default",
      }))
    ),
  });
}






/* ==========================================================
   1) CREATE ORDER (HTTPS)
========================================================== */

/** Card payments (Stripe) are switched off for now: customers pay cash on delivery.
 *  Set to true to accept card payments again (the Stripe code below is kept). */
const CARD_PAYMENTS_ENABLED = false;

export const createOrder = onCall(
  { region: "us-central1" },
  async (req) => {
    /* ==========================================================
       AUTH
    ========================================================== */
    const uid = req.auth?.uid;
    if (!uid) {
      throw new HttpsError("unauthenticated", "Login required");
    }

    /* ==========================================================
       INPUT (validated — quantities, ids and address)
    ========================================================== */
    const lines = parseOrderLines(req.data?.items);
    const address = parseAddress(req.data?.address);
    const country = normalizeCountry(address.country);
    const paymentMethod: "cash" | "card" = req.data?.paymentMethod === "card" ? "card" : "cash";
    if (paymentMethod === "card" && !CARD_PAYMENTS_ENABLED) {
      throw new HttpsError("failed-precondition", "Card payments are not available");
    }

    /* ==========================================================
       PRICE ON THE SERVER (SOURCE OF TRUTH)
    ========================================================== */
    const { campaign, tax, shipping, total, amount } = await priceOrder(uid, lines, country);
    if (paymentMethod === "card" && amount < 50) {
      // Stripe's minimum charge is $0.50
      throw new HttpsError("failed-precondition", "Order total is too low");
    }

    const orderRef = db.collection("orders").doc();

    /* ==========================================================
       TRANSACTION
    ========================================================== */
    await db.runTransaction(async (tx) => {
      // 🔐 VERIFY STOCK
      for (const item of campaign.items) {
        const productRef = db.collection("products").doc(item.id);
        const snap = await tx.get(productRef);

        const stock = snap.data()?.stock ?? 0;
        if (stock < item.qty) {
          throw new HttpsError(
            "failed-precondition",
            `Out of stock: ${snap.data()?.name}`
          );
        }
      }

      // 🔻 DECREMENT STOCK + LOG
      for (const item of campaign.items) {
        tx.update(db.collection("products").doc(item.id), {
          stock: admin.firestore.FieldValue.increment(-item.qty),
        });

        tx.set(db.collection("inventory_logs").doc(), {
          productId: item.id,
          change: -item.qty,
          reason: "order_created",
          orderId: orderRef.id,
          createdAt: admin.firestore.FieldValue.serverTimestamp(),
        });
      }

      // 🧾 CREATE ORDER (SNAPSHOT)
      tx.set(orderRef, {
        orderId: orderRef.id,
        uid,
        address: { ...address, country },
        currency: "usd",
        items: campaign.items,
        subtotal: campaign.subtotal,
        discount: campaign.discount,
        tax,
        shipping,
        total,
        amount,
        paymentMethod,
        // Cash orders go straight to the shop to prepare; the courier collects
        // the money and an admin marks it received. Card orders wait for Stripe.
        status: paymentMethod === "cash" ? "processing" : "pending",
        paymentStatus: "unpaid",
        createdAt: admin.firestore.FieldValue.serverTimestamp(),
      });
    });

    /* ==========================================================
       RETURN
    ========================================================== */
    return { orderId: orderRef.id };
  }
);

















/* ==========================================================
   1b) QUOTE ORDER — same pricing as createOrder, no writes.
   Lets checkout show the exact total before the user pays.
========================================================== */
export const quoteOrder = onCall({ region: "us-central1" }, async (req) => {
  const uid = req.auth?.uid;
  if (!uid) throw new HttpsError("unauthenticated", "Login required");

  const lines = parseOrderLines(req.data?.items);
  const country = normalizeCountry(cleanString(req.data?.address?.country, 56));
  const { campaign, tax, shipping, total } = await priceOrder(uid, lines, country);

  return {
    subtotal: campaign.subtotal,
    discount: campaign.discount,
    tax,
    shipping,
    total,
  };
});

/* ==========================================================
   2) PREVENT DUPLICATE REVIEWS
========================================================== */
export const preventDuplicateReviews = onDocumentCreated(
  "reviews/{reviewId}",
  async (event) => {
    const newReview = event.data?.data();
    if (!newReview) return;

    const { userId, productId } = newReview;

    const existing = await db
      .collection("reviews")
      .where("userId", "==", userId)
      .where("productId", "==", productId)
      .get();

    if (existing.size > 1) {
      console.warn("Duplicate review deleted:", userId, productId);

      await event.data?.ref.delete();

      await db.collection("review_audit_logs").add({
        type: "duplicate_blocked",
        userId,
        productId,
        timestamp: admin.firestore.FieldValue.serverTimestamp(),
      });
    }
    else {
      // 🔔 Notify admins of new review
      const productSnap = await db.collection("products").doc(productId).get();
      const productName = productSnap.data()?.name || productId;
      await sendAdminNotification(`New review submitted for ${productName} (${newReview.rating}⭐)`);
    }
  }
);

/* ==========================================================
   3) PAYMENT SHEET
========================================================== */
export const createPaymentSheet = onCall(
  {
    region: "us-central1",
    secrets: [STRIPE_SECRET_KEY],
  },
  async (req) => {
    const stripe = new Stripe(STRIPE_SECRET_KEY.value());


    const uid = req.auth?.uid;
    if (!uid) throw new HttpsError("unauthenticated", "Login required");

    const orderId = req.data?.orderId;
    if (typeof orderId !== "string" || !ID_RE.test(orderId))
      throw new HttpsError("invalid-argument", "Missing orderId");

    const snap = await db.collection("orders").doc(orderId).get();
    if (!snap.exists)
      throw new HttpsError("not-found", "Order not found");

    const order = snap.data()!;

    // 🔒 Only the owner can pay, and only for an unpaid order with a valid amount
    if (order.uid !== uid) {
      throw new HttpsError("permission-denied", "Unauthorized access to order");
    }
    if (order.status !== "pending") {
      throw new HttpsError("failed-precondition", "Order is not awaiting payment");
    }
    if (!Number.isInteger(order.amount) || order.amount < 50) {
      throw new HttpsError("failed-precondition", "Order pricing is invalid");
    }

    const customerId = await getOrCreateCustomer(uid, stripe);

    const ephemeralKey = await stripe.ephemeralKeys.create(
      { customer: customerId },
      //{ apiVersion: "2024-06-20" }
    );

    const pi = await stripe.paymentIntents.create({
      amount: order.amount,
      currency: "usd",
      customer: customerId,
      automatic_payment_methods: { enabled: true },
      metadata: { orderId, uid },
    }, { idempotencyKey: `pi_${orderId}_${order.amount}` });

    await snap.ref.update({ paymentIntentId: pi.id });

    return {
      paymentIntent: pi.client_secret,
      ephemeralKey: ephemeralKey.secret,
      customer: customerId,
    };
  }
);




/* ===========================================================
   4) WEB STRIPE CHECKOUT (MATCHES CART TOTAL)
=========================================================== */
export const createCheckoutSession = onCall(
  {
    region: "us-central1",
    secrets: [STRIPE_SECRET_KEY],
  },
  async (req) => {
    /* ==========================================================
       AUTH
    ========================================================== */
    const uid = req.auth?.uid;
    if (!uid) {
      throw new HttpsError("unauthenticated", "Login required");
    }

    /* ==========================================================
       INPUT VALIDATION
    ========================================================== */
    const orderId = req.data?.orderId;
    if (typeof orderId !== "string" || !ID_RE.test(orderId)) {
      throw new HttpsError("invalid-argument", "Missing or invalid orderId");
    }

    /* ==========================================================
       FETCH ORDER
    ========================================================== */
    const snap = await db.collection("orders").doc(orderId).get();
    if (!snap.exists) {
      throw new HttpsError("not-found", "Order not found");
    }

    const order = snap.data()!;

    /* ==========================================================
       OWNERSHIP CHECK
    ========================================================== */
    if (!order.uid) {
      throw new HttpsError(
        "failed-precondition",
        "Order is missing owner UID. Please recreate the order."
      );
    }

    if (order.uid !== uid) {
      throw new HttpsError("permission-denied", "Unauthorized access to order");
    }

    if (order.status !== "pending") {
      throw new HttpsError("failed-precondition", "Order is not awaiting payment");
    }

    /* ==========================================================
       PRICING INTEGRITY
    ========================================================== */
    if (
      typeof order.amount !== "number" ||
      typeof order.total !== "number" ||
      order.amount <= 0 ||
      order.total <= 0
    ) {
      console.error("INVALID ORDER PRICING", order);
      throw new HttpsError(
        "failed-precondition",
        "Order pricing is invalid. Please recreate the order."
      );
    }

    if (!Array.isArray(order.items) || order.items.length === 0) {
      throw new HttpsError("failed-precondition", "Order has no items");
    }

    /* ==========================================================
       STRIPE INIT
    ========================================================== */
    const stripe = new Stripe(STRIPE_SECRET_KEY.value());

    /* ==========================================================
       BUILD LINE ITEMS
    ========================================================== */
    const lineItems: Stripe.Checkout.SessionCreateParams.LineItem[] =
      order.items.map((item: any) => {
        const unitPrice = item.unitPrice ?? item.price;

        if (typeof unitPrice !== "number" || unitPrice <= 0) {
          throw new HttpsError(
            "failed-precondition",
            "Invalid item pricing detected"
          );
        }

        return {
          quantity: item.qty,
          price_data: {
            currency: "usd",
            product_data: {
              name: item.name,
            },
            unit_amount: Math.round(unitPrice * 100),
          },
        };
      });

    if (order.tax > 0) {
      lineItems.push({
        quantity: 1,
        price_data: {
          currency: "usd",
          product_data: { name: "Sales Tax" },
          unit_amount: Math.round(order.tax * 100),
        },
      });
    }

    if (order.shipping > 0) {
      lineItems.push({
        quantity: 1,
        price_data: {
          currency: "usd",
          product_data: { name: "Shipping" },
          unit_amount: Math.round(order.shipping * 100),
        },
      });
    }

    // The Stripe charge must equal the order amount exactly (the webhook checks it too).
    const lineTotal = lineItems.reduce(
      (sum, li) => sum + (li.price_data?.unit_amount ?? 0) * (li.quantity ?? 1),
      0
    );
    if (lineTotal !== order.amount) {
      console.error("Line items do not match order amount", { orderId, lineTotal, amount: order.amount });
      throw new HttpsError("failed-precondition", "Order pricing is invalid. Please recreate the order.");
    }

    /* ==========================================================
       ✅ CORRECT REDIRECT ORIGIN (THIS IS THE FIX)
    ========================================================== */
    // Only redirect back to our own domains (prevents open redirects).
    const origin = safeOrigin(
      (req.rawRequest?.headers?.origin as string) || (req.rawRequest?.headers?.referer as string)
    );

    /* ==========================================================
       CREATE STRIPE SESSION
    ========================================================== */
    const session = await stripe.checkout.sessions.create({
      mode: "payment",
      line_items: lineItems,
      metadata: {
        orderId,
        uid,
      },
      payment_intent_data: { metadata: { orderId, uid } },
      client_reference_id: orderId,
      // Session expires before unpaid orders are released (see releaseExpiredOrders).
      expires_at: Math.floor(Date.now() / 1000) + 60 * 60,
      success_url: `${origin}/checkout/success?orderId=${encodeURIComponent(orderId)}`,
      cancel_url: `${origin}/cart`,
    });

    await snap.ref.update({ checkoutSessionId: session.id });

    /* ==========================================================
       RETURN
    ========================================================== */
    return {
      url: session.url,
    };
  }
);























/* ==========================================================
   5) STRIPE WEBHOOK
========================================================== */


export const stripeWebhook = onRequest(
  {
    region: "us-central1",
    secrets: [STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET],
  },
  async (req, res) => {
    const stripe = new Stripe(STRIPE_SECRET_KEY.value());

    let event: Stripe.Event;

    /* --------------------------------------------------
       VERIFY STRIPE SIGNATURE (REQUIRED)
    -------------------------------------------------- */
    try {
      event = stripe.webhooks.constructEvent(
        req.rawBody,
        req.headers["stripe-signature"] as string,
        STRIPE_WEBHOOK_SECRET.value()
      );
    } catch (err: any) {
      console.error("❌ Stripe signature verification failed:", err.message);
      res.status(400).send("Invalid signature");
      return;
    }

    /* --------------------------------------------------
       PAYMENT CONFIRMED → mark order paid, but only if the
       amount and currency Stripe collected match the order.
    -------------------------------------------------- */
    async function markPaid(
      orderId: string | undefined,
      paymentIntentId: string | null,
      amountPaid: number | null | undefined,
      currency: string | null | undefined
    ) {
      if (!orderId || !ID_RE.test(orderId)) return;
      const orderRef = db.doc(`orders/${orderId}`);

      await db.runTransaction(async (tx) => {
        const snap = await tx.get(orderRef);
        if (!snap.exists) return;
        const order = snap.data()!;

        // 🔒 Idempotency guard
        if (["paid", "processing", "shipped", "delivered", "refunded"].includes(order.status)) return;

        if (amountPaid !== order.amount || (currency ?? "").toLowerCase() !== "usd") {
          console.error("⚠️ Payment amount mismatch", { orderId, amountPaid, expected: order.amount, currency });
          tx.set(
            orderRef,
            {
              status: "payment_review",
              paymentIntentId,
              paymentIssue: { amountPaid: amountPaid ?? null, currency: currency ?? null },
              updatedAt: admin.firestore.FieldValue.serverTimestamp(),
            },
            { merge: true }
          );
          return;
        }

        tx.set(
          orderRef,
          {
            status: "paid",
            paymentIntentId,
            paymentStatus: "paid",
            paidAt: admin.firestore.FieldValue.serverTimestamp(),
            // Paid after the reservation expired: stock was already released, admin must check.
            ...(order.status === "expired" ? { needsReview: true, reviewReason: "paid_after_expiry" } : {}),
          },
          { merge: true }
        );
      });
    }

    if (event.type === "checkout.session.completed" || event.type === "checkout.session.async_payment_succeeded") {
      const session = event.data.object as Stripe.Checkout.Session;
      // "completed" can arrive before money is collected for delayed payment methods.
      if (session.payment_status === "paid") {
        await markPaid(
          session.metadata?.orderId,
          typeof session.payment_intent === "string" ? session.payment_intent : null,
          session.amount_total,
          session.currency
        );
      }
    }

    if (event.type === "payment_intent.succeeded") {
      const pi = event.data.object as Stripe.PaymentIntent;
      await markPaid(pi.metadata?.orderId, pi.id, pi.amount_received, pi.currency);
    }

    /* --------------------------------------------------
       OPTIONAL: LOG REFUNDS (NO STATE CHANGE)
    -------------------------------------------------- */
    if (event.type === "charge.refunded") {
      const charge = event.data.object as Stripe.Charge;

      await db.collection("stripe_refund_events").add({
        stripeEventId: event.id,
        paymentIntentId: charge.payment_intent ?? null,
        amount: charge.amount_refunded / 100,
        createdAt: admin.firestore.FieldValue.serverTimestamp(),
      });
    }

    res.json({ received: true });
  }
);






/* ==========================================================
   6) ADMIN PAYOUT
========================================================== */
export const createManualPayout = onCall(
  { region: "us-central1", secrets: [STRIPE_SECRET_KEY] },
  async (req) => {
    const stripe = new Stripe(STRIPE_SECRET_KEY.value());


    const uid = req.auth?.uid;
    await requireAdmin(uid);

    // Amount in cents, whole number, between $1 and $50,000
    const amount = Number(req.data?.amount);
    if (!Number.isInteger(amount) || amount < 100 || amount > 5_000_000) {
      throw new HttpsError("invalid-argument", "Invalid amount");
    }

    const payout = await stripe.payouts.create({
      amount,
      currency: "usd",
    });

    await audit(uid, "payout", "payouts", payout.id, `${(amount / 100).toFixed(2)} USD`, [{ field: "amount", from: null, to: amount / 100 }]);
    return { payoutId: payout.id, status: payout.status };
  }
);

/* ==========================================================
   7) REFUND
========================================================== */
export const issueRefund = onCall(
  { region: "us-central1", secrets: [STRIPE_SECRET_KEY] },
  async (req) => {
    const stripe = new Stripe(STRIPE_SECRET_KEY.value());


    const uid = req.auth?.uid;
    await requireAdmin(uid);

    const paymentIntentId = req.data?.paymentIntentId;
    if (typeof paymentIntentId !== "string" || !/^pi_[A-Za-z0-9]+$/.test(paymentIntentId)) {
      throw new HttpsError("invalid-argument", "Invalid paymentIntentId");
    }

    const refund = await stripe.refunds.create({
      payment_intent: paymentIntentId,
    });

    await audit(uid, "refund", "payments", paymentIntentId, paymentIntentId, [], refund.status ?? undefined);
    return { refundId: refund.id, status: refund.status };
  }
);

/* ==========================================================
   8) ADJUST STOCK
========================================================== */
export const adjustStock = onCall(
  { region: "us-central1" },
  async (req) => {
    const uid = req.auth?.uid;
    await requireAdmin(uid);

    const productId = req.data?.productId;
    const change = Number(req.data?.change);
    if (typeof productId !== "string" || !ID_RE.test(productId)) {
      throw new HttpsError("invalid-argument", "Invalid productId");
    }
    if (!Number.isInteger(change) || change === 0 || Math.abs(change) > 100000) {
      throw new HttpsError("invalid-argument", "Invalid change");
    }

    const ref = db.collection("products").doc(productId);
    const newStock = await db.runTransaction(async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists) throw new HttpsError("not-found", "Product missing");
      const next = Math.max(0, (Number(snap.data()?.stock) || 0) + change);
      tx.update(ref, { stock: next });
      tx.set(db.collection("inventory_logs").doc(), {
        productId,
        change,
        reason: "manual_adjustment",
        by: uid,
        createdAt: admin.firestore.FieldValue.serverTimestamp(),
      });
      return next;
    });

    await audit(uid, "stock", "products", productId, undefined, [{ field: "stock", from: newStock - change, to: newStock }], "manual_adjustment");
    return { newStock };
  }
);

/* ==========================================================
   9) UPDATE PRODUCT RATING
========================================================== */
export const updateProductRating = onDocumentWritten(
  "reviews/{reviewId}",
  async (event) => {
    const after = event.data?.after?.data();
    if (!after) return;

    const productId = after.productId;

    const reviewsSnap = await db
      .collection("reviews")
      .where("productId", "==", productId)
      .get();

    const reviews = reviewsSnap.docs.map((d) => d.data());
    const count = reviews.length;
    const avg =
      count === 0
        ? 0
        : reviews.reduce((sum, r) => sum + (r.rating || 0), 0) / count;

    await db.collection("products").doc(productId).update({
      averageRating: avg,
      reviewCount: count,
      updatedAt: admin.firestore.FieldValue.serverTimestamp(),
    });
  }
);

/* ==========================================================
   10) ADMIN REPLY TO REVIEW
========================================================== */
export const replyToReview = onRequest(
  { region: "us-central1" },
  async (req, res): Promise<void> => {
    corsHandler(req, res, async () => {
      try {
        if (req.method === "OPTIONS") {
          res.status(204).send("");
          return;
        }
        if (req.method !== "POST") {
          res.status(405).json({ error: "Method not allowed" });
          return;
        }

        const authHeader = req.headers.authorization;
        if (!authHeader?.startsWith("Bearer ")) {
          res.status(401).json({ error: "Missing Authorization header" });
          return;
        }

        const idToken = authHeader.slice("Bearer ".length);
        const decoded = await admin.auth().verifyIdToken(idToken);

        const userSnap = await db.collection("users").doc(decoded.uid).get();
        if (userSnap.data()?.role !== "admin") {
          res.status(403).json({ error: "Admins only" });
          return;
        }

        const reviewId = req.body?.reviewId;
        const replyText = typeof req.body?.replyText === "string" ? req.body.replyText.trim() : "";
        if (typeof reviewId !== "string" || !ID_RE.test(reviewId) || !replyText || replyText.length > 2000) {
          res.status(400).json({ error: "Invalid input" });
          return;
        }

        await db.collection("reviews").doc(reviewId).update({
          sellerReply: replyText,
          repliedAt: admin.firestore.FieldValue.serverTimestamp(),
        });

        res.json({ success: true });
      } catch (err: any) {
        console.error("replyToReview ERROR:", err);
        // Don't leak internal error details to the caller.
        res.status(500).json({ error: "Internal error" });
      }
    });
    return;
  }
);
/* ==========================================================
   11) Ai
========================================================== */
export { generateProductDescription } from "./ai";
/* ==========================================================
   RELEASE UNPAID ORDERS
   Stock is reserved when an order is created. If the order is
   still unpaid after 2 hours, put the stock back and mark it
   "expired" (Stripe sessions expire after 1 hour).
========================================================== */
export const releaseExpiredOrders = onSchedule(
  { schedule: "every 30 minutes", region: "us-central1" },
  async () => {
    const cutoff = admin.firestore.Timestamp.fromMillis(Date.now() - 2 * 60 * 60 * 1000);
    const snap = await db
      .collection("orders")
      .where("status", "==", "pending")
      .where("createdAt", "<", cutoff)
      .limit(200)
      .get();

    for (const d of snap.docs) {
      await db.runTransaction(async (tx) => {
        const fresh = await tx.get(d.ref);
        if (fresh.data()?.status !== "pending") return;
        for (const item of fresh.data()?.items ?? []) {
          if (!item?.id || !Number.isInteger(item.qty)) continue;
          tx.update(db.collection("products").doc(item.id), {
            stock: admin.firestore.FieldValue.increment(item.qty),
          });
          tx.set(db.collection("inventory_logs").doc(), {
            productId: item.id,
            change: item.qty,
            reason: "order_expired",
            orderId: d.id,
            createdAt: admin.firestore.FieldValue.serverTimestamp(),
          });
        }
        tx.update(d.ref, {
          status: "expired",
          expiredAt: admin.firestore.FieldValue.serverTimestamp(),
        });
      });
    }
  }
);

/* ==========================================================
   AUTO-DISABLE EXPIRED CAMPAIGNS
========================================================== */
export const expireCampaigns = onSchedule(
  { schedule: "every 5 minutes", region: "us-central1" },
  async () => {
    const now = Date.now();
    const snap = await db.collection("campaigns").where("active", "==", true).get();
    const batch = db.batch();

    snap.forEach(doc => {
      const c = doc.data();
      if (c.type === "FLASH_SALE" && c.config?.endAt && now > Number(c.config.endAt)) {
        batch.update(doc.ref, { active: false });
      }
    });

    await batch.commit();
  }
);
/* ===========================================================
   UTIL — APPLY CAMPAIGNS (SERVER SOURCE OF TRUTH)
=========================================================== */
/** Clamp a campaign percentage to 0–100. */
function pct(v: unknown): number {
  const n = Number(v);
  return Number.isFinite(n) ? Math.min(100, Math.max(0, n)) : 0;
}

async function applyCampaigns(items: CartItem[], uid: string) {
  const snap = await db.collection("campaigns").where("active", "==", true).get();

  let subtotal = items.reduce((s, i) => s + i.price * i.qty, 0);
  let discount = 0;
  let updated = items.map(i => ({ ...i }));

  for (const doc of snap.docs) {
    const c = doc.data();
    const applicable = updated.filter(i => c.productIds?.includes(i.id));

    if (applicable.length === 0 && c.type !== "SPEND_AND_SAVE") continue;

    switch (c.type) {
      case "FLASH_SALE":
      case "BUY_X_GET_Y_PERCENT":
        applicable.forEach(i => {
          discount += i.price * i.qty * (pct(c.config?.discountPercent) / 100);
          i.campaignId = doc.id;
        });
        break;

      case "FIRST_PURCHASE_DISCOUNT": {
        const prev = await db
          .collection("orders")
          .where("uid", "==", uid)
          .where("status", "==", "paid")
          .limit(1)
          .get();
        if (prev.empty) {
          discount += subtotal * (pct(c.config?.discountPercent) / 100);
        }
        break;
      }

      case "SPEND_AND_SAVE":
        if (subtotal >= Number(c.config?.minAmount ?? Infinity)) {
          discount += Math.max(0, Number(c.config?.discountAmount) || 0);
        }
        break;
    }
  }

  // Never discount more than the subtotal (misconfigured campaigns).
  discount = Math.min(Math.max(0, discount), subtotal);
  discount = Math.round(discount * 100) / 100;

  if (discount > 0 && subtotal > 0) {
    const ratio = (subtotal - discount) / subtotal;
    updated = updated.map(i => ({
      ...i,
      unitPrice: Math.round(i.price * ratio * 100) / 100,
    }));
  } else {
    updated = updated.map(i => ({ ...i, unitPrice: i.price }));
  }

  const finalTotal = updated.reduce(
    (s, i) => s + (i.unitPrice ?? i.price) * i.qty,
    0
  );

  return {
    items: updated,
    subtotal,
    discount,
    total: Math.round(finalTotal * 100) / 100,
  };
}








/* ===========================================================
   UTIL — VERIFY & RESERVE STOCK (TRANSACTION)
=========================================================== */

function calculateShipping(subtotal: number): number {
  // Free shipping over $50
  return subtotal >= 50 ? 0 : 5.99;
}

function calculateTax(amount: number, country?: string): number {
  const normalized = normalizeCountry(country);

  if (normalized === "US") {
    return Math.round(amount * 0.07 * 100) / 100; // 7% US tax
  }

  return 0;
}
/* ==========================================================
   ADMIN — BACKFILL ORDERS
========================================================== */
export const backfillOrders = onCall(
  { region: "us-central1" },
  async (req) => {
    const uid = req.auth?.uid;
    if (!uid) throw new HttpsError("unauthenticated", "Admin only");

    const user = await db.collection("users").doc(uid).get();
    if (user.data()?.role !== "admin")
      throw new HttpsError("permission-denied", "Admins only");

    const snap = await db.collection("orders").get();
    let updated = 0;

    for (const d of snap.docs) {
      if (!d.data().amount && typeof d.data().total === "number") {
        await d.ref.update({ amount: Math.round(d.data().total * 100) });
        updated++;
      }
    }

    return { updated };
  }
);



/* ==========================================================
   EXECUTE REFUND (ADMIN ONLY — FINAL, SAFE)
========================================================== */
export const executeRefund = onCall(
  { region: "us-central1", secrets: [STRIPE_SECRET_KEY] },
  async (req) => {
    // ✅ DO NOT set apiVersion (fixes TS error)
    const stripe = new Stripe(STRIPE_SECRET_KEY.value());

    const uid = req.auth?.uid;
    const requestId = req.data?.requestId;

    if (!uid) {
      throw new HttpsError("unauthenticated", "Login required");
    }

    if (typeof requestId !== "string" || !ID_RE.test(requestId)) {
      throw new HttpsError("invalid-argument", "Missing requestId");
    }

    const db = admin.firestore();

    /* -------------------------------
       VERIFY ADMIN
    -------------------------------- */
    const adminSnap = await db.doc(`users/${uid}`).get();
    if (!adminSnap.exists || adminSnap.data()?.role !== "admin") {
      throw new HttpsError("permission-denied", "Admins only");
    }

    /* -------------------------------
       LOAD REFUND REQUEST
    -------------------------------- */
    const refundRef = db.doc(`refundRequests/${requestId}`);
    const refundSnap = await refundRef.get();

    if (!refundSnap.exists) {
      throw new HttpsError("not-found", "Refund request not found");
    }

    const refund = refundSnap.data()!;

    if (refund.status !== "pending") {
      throw new HttpsError(
        "failed-precondition",
        "Refund already processed"
      );
    }

    // 🔒 Never trust the paymentIntentId stored on the request (customers
    // create those documents). Use the one the webhook saved on the order.
    const orderSnap = await db.doc(`orders/${refund.orderId}`).get();
    const order = orderSnap.data();
    if (!orderSnap.exists || !order || order.uid !== refund.userId) {
      throw new HttpsError("failed-precondition", "Order does not match refund request");
    }
    if (!order.paymentIntentId || order.status === "refunded") {
      throw new HttpsError(
        "failed-precondition",
        "Order is not refundable"
      );
    }
    const paymentIntentId: string = order.paymentIntentId;

    /* -------------------------------
       MARK AS PROCESSING
    -------------------------------- */
    await refundRef.update({
      status: "processing",
      processingAt: admin.firestore.FieldValue.serverTimestamp(),
    });

    try {
      /* -------------------------------
         STRIPE REFUND (FULL)
      -------------------------------- */
      const stripeRefund = await stripe.refunds.create(
        { payment_intent: paymentIntentId },
        { idempotencyKey: `refund_${requestId}` }
      );

      /* -------------------------------
         FINALIZE
      -------------------------------- */
      await refundRef.update({
        status: "refunded",
        stripeRefundId: stripeRefund.id,
        refundedAt: admin.firestore.FieldValue.serverTimestamp(),
      });

      await db.doc(`orders/${refund.orderId}`).update({
        status: "refunded",
        refundStatus: "refunded",
      });

      await audit(uid, "refund", "refundRequests", requestId, `#${String(refund.orderId).slice(0, 8)}`, [{ field: "status", from: "approved", to: "refunded" }]);
      return {
        success: true,
        refundId: stripeRefund.id,
      };
    } catch (err: any) {
      console.error("❌ executeRefund failed:", err);

      await refundRef
        .update({
          status: "failed",
          error: String(err?.message ?? "unknown").slice(0, 500),
        })
        .catch(() => {});

      throw new HttpsError("internal", "Refund failed");
    }
  }
);

/* ==========================================================
   ADMIN: CREATE A USER ACCOUNT
   Admins add a customer (or staff) who signs in with the
   email and temporary password the admin gives them.
========================================================== */
export const adminCreateUser = onCall({ region: "us-central1" }, async (req) => {
  await requireAdmin(req.auth?.uid);

  const name = String(req.data?.name ?? "").trim();
  const email = String(req.data?.email ?? "").trim().toLowerCase();
  const phone = String(req.data?.phone ?? "").trim();
  const password = String(req.data?.password ?? "");
  const role = ["customer", "staff", "admin"].includes(req.data?.role) ? req.data.role : "customer";

  if (name.length < 2 || name.length > 80) throw new HttpsError("invalid-argument", "Invalid name");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new HttpsError("invalid-argument", "Invalid email");
  if (phone && !/^\+?[0-9 ()-]{7,20}$/.test(phone)) throw new HttpsError("invalid-argument", "Invalid phone number");
  if (password.length < 8 || password.length > 128) throw new HttpsError("invalid-argument", "Password too short");

  let user: admin.auth.UserRecord;
  let linked = false;
  try {
    user = await admin.auth().createUser({ email, password, displayName: name });
  } catch (e: any) {
    if (e?.code !== "auth/email-already-exists") throw new HttpsError("internal", "Could not create the account");
    // The sign-in account already exists. If it has no profile yet, add the
    // profile so the person shows up in the admin list. Their password is kept.
    user = await admin.auth().getUserByEmail(email);
    const existing = await db.collection("users").doc(user.uid).get();
    if (existing.exists) throw new HttpsError("already-exists", "Email already used");
    linked = true;
  }

  await db.collection("users").doc(user.uid).set({
    email,
    name,
    role,
    ...(phone ? { phone } : {}),
    createdAt: admin.firestore.FieldValue.serverTimestamp(),
    createdBy: req.auth!.uid,
  });

  await audit(req.auth!.uid, linked ? "link" : "create", "users", user.uid, name || email, [
    { field: "email", from: null, to: email },
    { field: "role", from: null, to: role },
  ]);
  return { uid: user.uid, linked };
});

/* ==========================================================
   ADMIN: LIST EVERY ACCOUNT (sign-in accounts + profiles)
   Includes people who signed up but have no profile yet,
   plus when they last signed in. Admins only.
========================================================== */
export const adminListUsers = onCall({ region: "us-central1" }, async (req) => {
  await requireAdmin(req.auth?.uid);

  const accounts: admin.auth.UserRecord[] = [];
  let token: string | undefined;
  do {
    const page = await admin.auth().listUsers(1000, token);
    accounts.push(...page.users);
    token = page.pageToken;
  } while (token && accounts.length < 10000);

  const profiles = new Map<string, any>();
  (await db.collection("users").get()).forEach((d) => profiles.set(d.id, d.data()));

  const toMs = (v: any) => (v?.toMillis ? v.toMillis() : v ? new Date(v).getTime() || null : null);
  const users = accounts.map((a) => {
    const p = profiles.get(a.uid);
    profiles.delete(a.uid);
    return {
      id: a.uid,
      email: a.email ?? p?.email ?? null,
      name: p?.name || a.displayName || null,
      phone: p?.phone ?? a.phoneNumber ?? null,
      role: p?.role ?? "customer",
      hasProfile: !!p,
      disabled: a.disabled,
      provider: a.providerData[0]?.providerId ?? "password",
      createdAt: toMs(p?.createdAt) ?? toMs(a.metadata.creationTime),
      lastSignIn: toMs(a.metadata.lastSignInTime),
    };
  });
  // Profiles without a sign-in account (deleted accounts, test data).
  profiles.forEach((p, id) =>
    users.push({
      id,
      email: p.email ?? null,
      name: p.name ?? null,
      phone: p.phone ?? null,
      role: p.role ?? "customer",
      hasProfile: true,
      disabled: true,
      provider: "none",
      createdAt: toMs(p.createdAt),
      lastSignIn: null,
    })
  );
  return { users };
});

/* ==========================================================
   ADMIN: CHANGE ROLE / BLOCK / UNBLOCK AN ACCOUNT
========================================================== */
export const adminUpdateUser = onCall({ region: "us-central1" }, async (req) => {
  await requireAdmin(req.auth?.uid);
  const uid = String(req.data?.uid ?? "");
  if (!uid) throw new HttpsError("invalid-argument", "Missing user");
  if (uid === req.auth!.uid) throw new HttpsError("failed-precondition", "You cannot change your own account here");

  const update: Record<string, any> = {};
  if (req.data?.role !== undefined) {
    if (!["customer", "staff", "admin"].includes(req.data.role)) throw new HttpsError("invalid-argument", "Invalid role");
    update.role = req.data.role;
  }
  if (typeof req.data?.disabled === "boolean") {
    try {
      await admin.auth().updateUser(uid, { disabled: req.data.disabled });
    } catch (e: any) {
      if (e?.code === "auth/user-not-found") throw new HttpsError("not-found", "Account not found");
      throw e;
    }
    if (req.data.disabled) await admin.auth().revokeRefreshTokens(uid);
    update.disabled = req.data.disabled;
  }
  if (Object.keys(update).length) {
    const ref = db.collection("users").doc(uid);
    const snap = await ref.get();
    if (!snap.exists) {
      const a = await admin.auth().getUser(uid);
      Object.assign(update, {
        email: a.email ?? null,
        name: a.displayName ?? "",
        role: update.role ?? "customer",
        createdAt: admin.firestore.FieldValue.serverTimestamp(),
      });
    }
    const prev = snap.data() ?? {};
    const changes = (["role", "disabled"] as const)
      .filter((k) => update[k] !== undefined && prev[k] !== update[k])
      .map((k) => ({ field: k, from: prev[k] ?? (k === "role" ? "customer" : false), to: update[k] }));
    update.updatedBy = req.auth!.uid;
    await ref.set(update, { merge: true });
    const action = changes.length === 1 && changes[0].field === "disabled" ? (update.disabled ? "block" : "unblock") : "update";
    await audit(req.auth!.uid, action, "users", uid, prev.name || prev.email || update.email || uid.slice(0, 8), changes);
  }
  return { ok: true };
});

/* ==========================================================
   DELETE MY ACCOUNT (required by the App Store)
   Removes the sign-in account and personal data. Orders are
   kept for accounting but stripped of the delivery address.
========================================================== */
export const deleteMyAccount = onCall({ region: "us-central1" }, async (req) => {
  const uid = req.auth?.uid;
  if (!uid) throw new HttpsError("unauthenticated", "Login required");

  const profileRef = db.collection("users").doc(uid);
  const profile = (await profileRef.get()).data() ?? {};
  if (profile.role === "admin" || profile.role === "staff") {
    // Avoid locking the shop out: another admin must remove the role first.
    throw new HttpsError("failed-precondition", "Staff accounts must be changed to customer first");
  }

  const batch = db.batch();
  batch.delete(profileRef);
  batch.delete(db.collection("carts").doc(uid));
  const notes = await db.collection("userNotifications").doc(uid).collection("items").limit(450).get();
  notes.forEach((d) => batch.delete(d.ref));
  batch.delete(db.collection("userNotifications").doc(uid));
  const orders = await db.collection("orders").where("uid", "==", uid).limit(450).get();
  orders.forEach((d) =>
    batch.set(
      d.ref,
      {
        address: admin.firestore.FieldValue.delete(),
        customerEmail: admin.firestore.FieldValue.delete(),
        email: admin.firestore.FieldValue.delete(),
        accountDeleted: true,
      },
      { merge: true }
    )
  );
  await batch.commit();

  await audit(uid, "delete", "users", uid, profile.name || profile.email || uid.slice(0, 8), [], "self_delete");
  try {
    await admin.auth().deleteUser(uid);
  } catch (e: any) {
    if (e?.code !== "auth/user-not-found") throw new HttpsError("internal", "Could not delete the account");
  }
  return { ok: true };
});

export { onOrderCreated } from "./notifications/orderTriggers";
export { onRefundRequested } from "./notifications/refundTriggers";

export { onUserSignup } from "./notifications/userTriggers";

export { onReviewAdded } from "./notifications/reviewTriggers";

export { onOrderStatusChanged } from "./notifications/statusTriggers";





