/* ==========================================================
   ACTIVITY LOG (audit trail)
   Every change to the shop's data is recorded on the server in
   `auditLogs`: who did it, what changed (before → after), when.
   Written only by Cloud Functions, readable only by admins
   (see firestore.rules), so entries cannot be faked or erased
   from the app.
========================================================== */
import * as admin from "firebase-admin";
import { onDocumentWrittenWithAuthContext } from "firebase-functions/v2/firestore";

const fs = () => admin.firestore();

/** Fields that change all the time and say nothing useful. */
const IGNORED = new Set([
  "updatedAt",
  "lastUpdated",
  "lastSeen",
  "lastLogin",
  "wishlist",
  "pushToken",
  "expoPushToken",
  "fcmToken",
  "viewCount",
  "views",
  "averageRating",
  "reviewCount",
  "ratingSum",
  "updatedBy",
]);

export type AuditActor = { uid: string | null; name: string; email?: string | null; role?: string | null; type: string };

const actorCache = new Map<string, AuditActor>();
async function actorFromUid(uid: string, type = "user"): Promise<AuditActor> {
  const hit = actorCache.get(uid);
  if (hit) return hit;
  let actor: AuditActor = { uid, name: uid.slice(0, 8), type };
  try {
    const snap = await fs().collection("users").doc(uid).get();
    const d = snap.data();
    if (d) actor = { uid, name: d.name || d.email || actor.name, email: d.email ?? null, role: d.role ?? null, type };
    else {
      const a = await admin.auth().getUser(uid);
      actor = { uid, name: a.displayName || a.email || actor.name, email: a.email ?? null, role: null, type };
    }
  } catch {
    /* keep the short uid */
  }
  actorCache.set(uid, actor);
  return actor;
}

/** Short, safe, readable version of any value. */
function show(v: any): any {
  if (v === undefined || v === null) return null;
  if (typeof v?.toDate === "function") return v.toDate().toISOString();
  if (typeof v === "string") return v.length > 120 ? v.slice(0, 117) + "…" : v;
  if (typeof v === "number" || typeof v === "boolean") return v;
  if (Array.isArray(v)) return `[${v.length}]`;
  try {
    const s = JSON.stringify(v);
    return s.length > 120 ? s.slice(0, 117) + "…" : s;
  } catch {
    return "{…}";
  }
}

function same(a: any, b: any) {
  if (typeof a?.isEqual === "function") return a.isEqual(b);
  return JSON.stringify(a) === JSON.stringify(b);
}

function diff(before: any, after: any) {
  const keys = new Set([...Object.keys(before ?? {}), ...Object.keys(after ?? {})]);
  const out: { field: string; from: any; to: any }[] = [];
  keys.forEach((k) => {
    if (IGNORED.has(k)) return;
    if (same(before?.[k], after?.[k])) return;
    out.push({ field: k, from: show(before?.[k]), to: show(after?.[k]) });
  });
  return out.slice(0, 30);
}

function labelOf(d: any, id: string) {
  return String(d?.name || d?.title || d?.email || d?.label || `#${id.slice(0, 8)}`).slice(0, 80);
}

export async function writeAudit(entry: {
  actor: AuditActor;
  action: "create" | "update" | "delete" | string;
  collection: string;
  docId: string;
  label?: string;
  changes?: { field: string; from: any; to: any }[];
  note?: string;
}) {
  // Firestore rejects `undefined` values, so drop them (and turn them into null
  // inside the change list) before writing.
  const clean = (v: any): any =>
    v === undefined
      ? null
      : Array.isArray(v)
        ? v.map(clean)
        : v && typeof v === "object" && v.constructor === Object
          ? Object.fromEntries(Object.entries(v).filter(([, x]) => x !== undefined).map(([k, x]) => [k, clean(x)]))
          : v;
  await fs()
    .collection("auditLogs")
    .add({
      ...clean({ ...entry, changes: entry.changes ?? [] }),
      at: admin.firestore.FieldValue.serverTimestamp(),
    });
}

function watch(collection: string) {
  return onDocumentWrittenWithAuthContext({ document: `${collection}/{id}`, region: "us-central1" }, async (event) => {
    const before = event.data?.before?.data();
    const after = event.data?.after?.data();
    const id = event.params.id as string;
    const action = !before ? "create" : !after ? "delete" : "update";

    const changes = action === "update" ? diff(before, after) : [];
    if (action === "update" && !changes.length) return;

    let actor: AuditActor;
    // Signed-in app users arrive as "app_user" (not yet in the SDK's type list).
    const type = String(event.authType ?? "");
    // Only a real app user counts as the actor. Server/admin-SDK writes carry a
    // numeric or service-account id that is not a person.
    const isAppUser = !!event.authId && (type === "app_user" || (type !== "service_account" && type !== "system" && type !== "admin" && /^(?!\d+$)[A-Za-z0-9]{20,40}$/.test(event.authId)));
    if (isAppUser) {
      actor = await actorFromUid(event.authId!);
    } else if (collection === "orders" && action === "create" && after?.uid) {
      actor = await actorFromUid(after.uid, "customer");
    } else if (collection === "users") {
      // Admin changes to accounts are logged by the admin functions themselves.
      return;
    } else {
      actor = { uid: null, name: "System", type: event.authType || "system" };
    }

    await writeAudit({
      actor,
      action,
      collection,
      docId: id,
      label: labelOf(after ?? before, id),
      changes,
    });
  });
}

export const auditProducts = watch("products");
export const auditCategories = watch("categories");
export const auditSubcategories = watch("subcategories");
export const auditCampaigns = watch("campaigns");
export const auditOrders = watch("orders");
export const auditRefunds = watch("refundRequests");
export const auditReviews = watch("reviews");
export const auditUsers = watch("users");
export const auditShippingZones = watch("shippingZones");
export const auditShippingZonesLegacy = watch("shipping_zones");
export const auditTaxRules = watch("taxRules");
export const auditSettings = watch("settings");
export const auditAdminSettings = watch("adminSettings");
export const auditAdminSettingsLegacy = watch("admin_settings");

export { actorFromUid };
