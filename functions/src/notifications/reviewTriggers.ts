
/*
import { onDocumentCreated } from "firebase-functions/v2/firestore";
import { dispatchAdminNotification } from "../utils/dispatchAdminNotification";
import { dispatchUserNotification } from "../utils/dispatchUserNotification";

export const onReviewAdded = onDocumentCreated(
  {
    document: "reviews/{reviewId}",
    region: "us-central1",
  },
  async (event) => {
    const review = event.data?.data();
    if (!review) return;

    await dispatchAdminNotification({
      category: "review_added",
      title: "New product review",
      message: `${review.rating}⭐ review added`,
      userId: review.userId,
    });
  }
);
*/
import {
  onDocumentCreated,
  onDocumentWritten,
} from "firebase-functions/v2/firestore";

import { dispatchAdminNotification } from "../utils/dispatchAdminNotification";
import { dispatchUserNotification } from "../utils/dispatchUserNotification";

/* ==========================================================
   1️⃣ CUSTOMER ADDS REVIEW → NOTIFY ADMIN
========================================================== */
export const onReviewAdded = onDocumentCreated(
  {
    document: "reviews/{reviewId}",
    region: "us-central1",
  },
  async (event) => {
    const review = event.data?.data();
    if (!review) return;

    await dispatchAdminNotification({
      category: "review_added",
      title: "New product review",
      message: `${review.rating}⭐ review added`,
      userId: review.userId,
    });
  }
);

/* ==========================================================
   2️⃣ ADMIN REPLIES TO REVIEW → NOTIFY CUSTOMER
========================================================== */
export const onReviewReplied = onDocumentWritten(
  {
    document: "reviews/{reviewId}",
    region: "us-central1",
  },
  async (event) => {
    const before = event.data?.before?.data();
    const after = event.data?.after?.data();

    if (!before || !after) return;

    // Trigger ONLY when reply is newly added
    if (!before.reply && after.reply && after.userId) {
      await dispatchUserNotification({
        userId: after.userId,
        category: "review_reply",
        title: "Admin replied to your review",
        message: after.reply.message,
      });
    }
  }
);