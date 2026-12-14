/* ==========================================================
   REVIEW MODERATION
   Customers can report a review from the product page. Each
   report is stored in `reviewReports`; this trigger counts the
   reports on the review, hides it automatically after 3 and
   alerts the admins so they can act within 24 hours.
========================================================== */
import * as admin from "firebase-admin";
import { onDocumentCreated } from "firebase-functions/v2/firestore";
import { dispatchAdminNotification } from "./utils/dispatchAdminNotification";

const AUTO_HIDE_AT = 3;

export const onReviewReported = onDocumentCreated({ document: "reviewReports/{id}", region: "us-central1" }, async (event) => {
  const report = event.data?.data();
  if (!report?.reviewId) return;
  const ref = admin.firestore().collection("reviews").doc(String(report.reviewId));

  const count = await admin.firestore().runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists) return 0;
    const next = Number(snap.data()?.reportCount ?? 0) + 1;
    const update: Record<string, any> = { reportCount: next, lastReportedAt: admin.firestore.FieldValue.serverTimestamp() };
    if (next >= AUTO_HIDE_AT) update.hidden = true;
    tx.update(ref, update);
    return next;
  });
  if (!count) return;

  try {
    await dispatchAdminNotification({
      category: "review_added",
      title: count >= AUTO_HIDE_AT ? "Review hidden after reports" : "Review reported",
      message: `${report.reason || "Reported"}${count > 1 ? ` (${count} reports)` : ""}`,
      userId: report.reporterId,
    });
  } catch {
    /* notification is best-effort */
  }
});
