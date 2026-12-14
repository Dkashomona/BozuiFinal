/* ==========================================================
   SAMPLE CATALOG
   One admin-only callable that clears the old test data and
   fills the shop with a clean sample catalog (5 categories,
   12 products, 1 promotion), so the app looks finished for
   App Store review. Photos come from Unsplash (free licence,
   commercial use allowed) and are copied into Firebase Storage.
   Every document it creates carries `sample: true`, so
   action "remove" deletes exactly what it added.
========================================================== */
import * as admin from "firebase-admin";
import { randomUUID } from "crypto";
import { onCall, HttpsError } from "firebase-functions/v2/https";
import { writeAudit, actorFromUid } from "./audit";

const db = () => admin.firestore();
const BUCKET = "bozuishopworld.firebasestorage.app";

/** The test documents found in the live shop on 2026-12-04. Only these ids are deleted. */
const TEST_DATA: Record<string, string[]> = {
  products: [
    "6hx0pERFTjR0i9AZCiXm", "7YoEy0uExnqlzxoqvK7r", "8psz1umShgDN4l2V8AXo", "AjRpi9sr0bfngfye6DcU",
    "IAb1C3JOddHQxocoBM2T", "Ml6YzBAmlAmztcbmixGU", "UmPKQUrq7xtS0mK4jsY8", "auLvkX6BIjcdD99496Am",
    "co9iSnbWztccMleucEnz", "dP7L7QwTaTW7a9043pNb", "fEx7b83Y81MyH7Ccd276", "mDaVk29nYC2PTy6Nr1ec",
    "tBLM93u9RDpfL8I3U65O",
  ],
  campaigns: ["1766119640968", "1766119780942", "1795922913269"],
  subcategories: [
    "5Y5HXOkhJfMSRZZrq8K1", "B8ODBKCenbyEzk1PZfAu", "FfWn3aeDb2gJpCJpcsWh", "fq0rT2feitDdkceLqkVr",
    "fqPHkUh5PZ6xyutvxk9Z", "jqO00vDE5acCCPQ6GtD1", "nS6L7BBXy99d1bG7m6Wp", "sOQQfBjqWG5rnugsJKlj",
  ],
  categories: [
    "1763850247372", "1765941178777", "1767494805021", "1767495157996", "1767495226041",
    "1767495275433", "1767495328106", "Xck9eXIP6UHJvHOILLw3", "iWBLIJqInIH0krZNIJXk",
  ],
};

const img = (id: string) => `https://images.unsplash.com/photo-${id}?w=1000&h=1000&fit=crop&crop=entropy&q=80&fm=jpg`;

const CATEGORIES = [
  { key: "femme", name: "Femme", icon: "1601653233006-5c9fd30eab12", subs: ["Robes", "Pagnes & wax", "Hauts"] },
  { key: "homme", name: "Homme", icon: "1602810316693-3667c854239a", subs: ["Chemises", "T-shirts"] },
  { key: "chaussures", name: "Chaussures", icon: "1544441892-794166f1e3be", subs: ["Homme", "Femme"] },
  { key: "sacs", name: "Sacs & accessoires", icon: "1691480150204-66dd1eb77391", subs: ["Sacs", "Montres"] },
  { key: "beaute", name: "Beauté", icon: "1761659760494-32b921a2449f", subs: ["Parfums"] },
];

type P = { name: string; desc: string; cat: string; sub: string; price: number; stock: number; sizes: string[]; color: string; photo: string; promo?: boolean };
const PRODUCTS: P[] = [
  { name: "Robe imprimée sans manches", desc: "Robe fluide à motifs, coupe évasée et longueur genou. Légère et confortable, idéale pour la journée comme pour les sorties.", cat: "femme", sub: "Robes", price: 25, stock: 12, sizes: ["S", "M", "L", "XL"], color: "Bleu", photo: "1601653233006-5c9fd30eab12", promo: true },
  { name: "Robe fleurie", desc: "Robe à imprimé floral, tissu doux et respirant. Taille ajustée et jupe ample pour un style élégant.", cat: "femme", sub: "Robes", price: 28, stock: 8, sizes: ["S", "M", "L"], color: "Marron", photo: "1628144029346-8a98676311b6" },
  { name: "Pagne wax 6 yards", desc: "Pagne en tissu wax 100 % coton, 6 yards. Couleurs vives qui tiennent au lavage, parfait pour vos tenues sur mesure.", cat: "femme", sub: "Pagnes & wax", price: 30, stock: 20, sizes: ["6 yards"], color: "Multicolore", photo: "1765685537256-1ea4be3f3e00", promo: true },
  { name: "Chemise blanche femme", desc: "Chemise blanche boutonnée, coupe droite. Un basique chic à porter au bureau ou avec un jean.", cat: "femme", sub: "Hauts", price: 18, stock: 15, sizes: ["S", "M", "L", "XL"], color: "Blanc", photo: "1600884350802-c6d0bf14dcc6" },
  { name: "Chemise homme bleue", desc: "Chemise en coton à manches longues, col classique. Se porte avec un pantalon de costume ou un chino.", cat: "homme", sub: "Chemises", price: 20, stock: 14, sizes: ["M", "L", "XL", "XXL"], color: "Bleu", photo: "1602810316693-3667c854239a" },
  { name: "Chemise homme bleu ciel", desc: "Chemise légère bleu ciel, coupe ajustée. Fraîche et facile à repasser.", cat: "homme", sub: "Chemises", price: 20, stock: 10, sizes: ["M", "L", "XL"], color: "Bleu ciel", photo: "1740711152088-88a009e877bb" },
  { name: "T-shirt blanc uni", desc: "T-shirt 100 % coton, col rond. Le basique indispensable, doux et résistant.", cat: "homme", sub: "T-shirts", price: 10, stock: 30, sizes: ["S", "M", "L", "XL", "XXL"], color: "Blanc", photo: "1778671394516-8270eac13c42", promo: true },
  { name: "Baskets blanches", desc: "Baskets basses blanches, semelle confortable. Faciles à assortir avec toutes vos tenues.", cat: "chaussures", sub: "Homme", price: 35, stock: 10, sizes: ["40", "41", "42", "43", "44", "45"], color: "Blanc", photo: "1544441892-794166f1e3be" },
  { name: "Sandales en cuir", desc: "Sandales plates en cuir marron, brides fines. Confortables pour toute la journée.", cat: "chaussures", sub: "Femme", price: 18, stock: 12, sizes: ["36", "37", "38", "39", "40", "41"], color: "Marron", photo: "1613662632164-7f2b081a5b46" },
  { name: "Sac à main en cuir", desc: "Sac à main en cuir marron, poignées et bandoulière amovible. Assez grand pour le quotidien.", cat: "sacs", sub: "Sacs", price: 32, stock: 6, sizes: ["Unique"], color: "Marron", photo: "1691480150204-66dd1eb77391" },
  { name: "Montre bracelet cuir", desc: "Montre analogique cadran argenté, bracelet en cuir marron. Élégante au quotidien comme en soirée.", cat: "sacs", sub: "Montres", price: 30, stock: 7, sizes: ["Unique"], color: "Argent", photo: "1524805444758-089113d48a6d" },
  { name: "Parfum 100 ml", desc: "Eau de parfum 100 ml, flacon en verre. Notes fraîches et tenue longue durée.", cat: "beaute", sub: "Parfums", price: 22, stock: 15, sizes: ["100 ml"], color: "Transparent", photo: "1761659760494-32b921a2449f" },
];

const BANNER = "1552710307-537199cd41c0";

async function copyToStorage(src: string, path: string): Promise<string> {
  const res = await fetch(src);
  if (!res.ok) throw new HttpsError("unavailable", `Photo download failed (${res.status})`);
  const buf = Buffer.from(await res.arrayBuffer());
  const token = randomUUID();
  await admin.storage().bucket(BUCKET).file(path).save(buf, {
    contentType: "image/jpeg",
    metadata: { cacheControl: "public, max-age=31536000", metadata: { firebaseStorageDownloadTokens: token } },
  });
  return `https://firebasestorage.googleapis.com/v0/b/${BUCKET}/o/${encodeURIComponent(path)}?alt=media&token=${token}`;
}

async function deleteIds(collection: string, ids: string[]) {
  const batch = db().batch();
  ids.forEach((id) => batch.delete(db().collection(collection).doc(id)));
  await batch.commit();
}

async function removeSample() {
  let n = 0;
  for (const c of ["products", "campaigns", "subcategories", "categories"]) {
    const snap = await db().collection(c).where("sample", "==", true).get();
    if (snap.empty) continue;
    await deleteIds(c, snap.docs.map((d) => d.id));
    n += snap.size;
  }
  return n;
}

export const adminSampleCatalog = onCall({ region: "us-central1", timeoutSeconds: 300, memory: "512MiB" }, async (req) => {
  const uid = req.auth?.uid;
  if (!uid) throw new HttpsError("unauthenticated", "Login required");
  const me = await db().collection("users").doc(uid).get();
  if (me.data()?.role !== "admin") throw new HttpsError("permission-denied", "Admins only");

  const action = String(req.data?.action ?? "install");
  const actor = await actorFromUid(uid, "admin");

  if (action === "remove") {
    const removed = await removeSample();
    await writeAudit({ actor, action: "remove sample catalog", collection: "products", docId: "sample", label: "Sample catalog", note: `${removed} documents` });
    return { removed };
  }

  // 1. Clear old test data (only the listed ids) and any earlier sample run.
  let deleted = 0;
  if (req.data?.deleteTestData !== false) {
    for (const [c, ids] of Object.entries(TEST_DATA)) {
      await deleteIds(c, ids);
      deleted += ids.length;
    }
  }
  await removeSample();

  const stamp = Date.now();
  const now = admin.firestore.FieldValue.serverTimestamp();

  // 2. Categories and subcategories.
  const catId: Record<string, string> = {};
  const subId: Record<string, string> = {};
  for (let i = 0; i < CATEGORIES.length; i++) {
    const c = CATEGORIES[i];
    const id = `sample-${c.key}`;
    const icon = await copyToStorage(img(c.icon), `categories/${id}.jpg`);
    await db().collection("categories").doc(id).set({ id, name: c.name, icon, createdAt: stamp + i, sample: true });
    catId[c.key] = id;
    for (const s of c.subs) {
      const ref = await db().collection("subcategories").add({ name: s, categoryId: id, createdAt: now, sample: true });
      subId[`${c.key}/${s}`] = ref.id;
    }
  }

  // 3. Products.
  const promoIds: string[] = [];
  for (let i = 0; i < PRODUCTS.length; i++) {
    const p = PRODUCTS[i];
    const folder = `products/sample-${i + 1}`;
    const url = await copyToStorage(img(p.photo), `${folder}/${p.color}/0.jpg`);
    const ref = await db().collection("products").add({
      name: p.name,
      description: p.desc,
      sku: `BZ-${p.cat.slice(0, 3).toUpperCase()}-${String(i + 1).padStart(3, "0")}`,
      status: "published",
      price: p.price,
      stock: p.stock,
      sizes: p.sizes,
      categoryId: catId[p.cat],
      subcategoryId: subId[`${p.cat}/${p.sub}`],
      images: [url],
      colorImages: { [p.color]: [url] },
      video: null,
      sample: true,
      createdAt: now,
      updatedAt: now,
    });
    if (p.promo) promoIds.push(ref.id);
  }

  // 4. One launch promotion with a banner.
  const bannerImage = await copyToStorage(
    `https://images.unsplash.com/photo-${BANNER}?w=1600&h=800&fit=crop&q=80&fm=jpg`,
    `campaigns/sample-launch/banner.jpg`
  );
  await db().collection("campaigns").doc("sample-launch").set({
    title: "Nouvelle collection",
    subtitle: "-10 % sur une sélection, paiement à la livraison",
    type: "FLASH_SALE",
    scope: "item",
    priority: 10,
    productIds: promoIds,
    config: { discountPercent: 10 },
    bannerImage,
    active: true,
    isActive: true,
    createdAt: now,
    sample: true,
  });

  await writeAudit({
    actor,
    action: "install sample catalog",
    collection: "products",
    docId: "sample",
    label: "Sample catalog",
    note: `${PRODUCTS.length} products, ${CATEGORIES.length} categories; ${deleted} test documents deleted`,
  });
  return { products: PRODUCTS.length, categories: CATEGORIES.length, deleted };
});
