
/*

import { onDocumentCreated } from "firebase-functions/v2/firestore";
import { dispatchAdminNotification } from "../utils/dispatchAdminNotification";
import { dispatchUserNotification } from "../utils/dispatchUserNotification";

export const onUserSignup = onDocumentCreated(
  {
    document: "users/{userId}",
    region: "us-central1",
  },
  async (event) => {
    const user = event.data?.data();
    if (!user) return;

    await dispatchAdminNotification({
      category: "user_signup",
      title: "New user registered",
      message: user.email ?? "New user signed up",
      userId: event.params.userId,
    });
  }
);
*/
import { onDocumentCreated } from "firebase-functions/v2/firestore";
import { dispatchAdminNotification } from "../utils/dispatchAdminNotification";
import { dispatchUserNotification } from "../utils/dispatchUserNotification";

/* ==========================================================
   USER SIGNUP
   → Notify Admin
   → Notify Customer (Welcome message)
========================================================== */
export const onUserSignup = onDocumentCreated(
  {
    document: "users/{userId}",
    region: "us-central1",
  },
  async (event) => {
    const user = event.data?.data();
    if (!user) return;

    const userId = event.params.userId;

    /* ===========================
       ADMIN NOTIFICATION
    =========================== */
    await dispatchAdminNotification({
      category: "user_signup",
      title: "New user registered",
      message: user.email ?? "New user signed up",
      userId,
    });

    /* ===========================
       CUSTOMER WELCOME NOTIFICATION
    =========================== */
    await dispatchUserNotification({
      userId,
      category: "welcome",
      title: "Welcome to Bozuishop 🎉",
      message: "Your account has been successfully created.",
    });
  }
);