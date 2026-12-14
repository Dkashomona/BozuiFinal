/* ==========================================================
   BLOCKED USERS
   People a customer chose to block. Their reviews are hidden
   on this device. Saved with AsyncStorage so it survives a
   restart.
========================================================== */
import { useEffect, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";

const KEY = "bozuishop.blockedUsers";
let blocked: string[] = [];
const listeners = new Set<(ids: string[]) => void>();

AsyncStorage.getItem(KEY)
  .then((raw) => {
    const ids = raw ? JSON.parse(raw) : [];
    if (Array.isArray(ids)) {
      blocked = ids.map(String);
      listeners.forEach((l) => l(blocked));
    }
  })
  .catch(() => {});

function save(next: string[]) {
  blocked = next;
  listeners.forEach((l) => l(blocked));
  AsyncStorage.setItem(KEY, JSON.stringify(next)).catch(() => {});
}

export function blockUser(uid: string) {
  if (uid && !blocked.includes(uid)) save([...blocked, uid]);
}

export function unblockAll() {
  save([]);
}

export function useBlockedUsers() {
  const [ids, setIds] = useState(blocked);
  useEffect(() => {
    listeners.add(setIds);
    setIds(blocked);
    return () => {
      listeners.delete(setIds);
    };
  }, []);
  return ids;
}
