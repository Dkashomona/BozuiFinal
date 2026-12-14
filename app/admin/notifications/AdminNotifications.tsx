import { useEffect, useRef, useState } from "react";
import {
  collection,
  onSnapshot,
  query,
  orderBy,
  doc,
  QuerySnapshot,
  DocumentData,
  DocumentSnapshot,
} from "firebase/firestore";
import { db } from "@/src/services/firebase";
import { playNotificationSound } from "@/src/utils/notificationSound";

/* ============================
   TYPES
============================ */

type AdminNotification = {
  id: string;
  title: string;
  message: string;
  category: string;
  read: boolean;
  createdAt?: any;
};

type CategorySettings = {
  enabled?: boolean;
  ui?: boolean;
  push?: boolean;
  email?: boolean;
  slack?: boolean;
  sound?: boolean;
};

type NotificationSettings = Record<string, CategorySettings>;

/* ============================
   COMPONENT
============================ */

export default function AdminNotifications() {
  const [notifications, setNotifications] = useState<AdminNotification[]>([]);
  const [settings, setSettings] = useState<NotificationSettings>({});
  const firstLoad = useRef(true);

  /* ----------------------------
     LOAD ADMIN SETTINGS
  ---------------------------- */
  useEffect(() => {
    const unsub = onSnapshot(
      doc(db, "adminSettings", "notifications"),
      (snap: DocumentSnapshot<DocumentData>) => {
        if (snap.exists()) {
          setSettings(snap.data() as NotificationSettings);
        }
      }
    );

    return unsub;
  }, []);

  /* ----------------------------
     LISTEN TO NOTIFICATIONS
  ---------------------------- */
  useEffect(() => {
    const q = query(
      collection(db, "adminNotifications"),
      orderBy("createdAt", "desc")
    );

    const unsub = onSnapshot(q, (snap: QuerySnapshot<DocumentData>) => {
      const list: AdminNotification[] = snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<AdminNotification, "id">),
      }));

      // 🔊 Play sound ONLY for new notifications
      if (!firstLoad.current) {
        const latest = list[0];
        if (latest && !latest.read && settings[latest.category]?.sound) {
          playNotificationSound();
        }
      }

      firstLoad.current = false;
      setNotifications(list);
    });

    return unsub;
  }, [settings]);

  return null; // UI handled elsewhere (bell, panel, badge, etc.)
}
