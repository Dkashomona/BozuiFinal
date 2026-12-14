import { create } from "zustand";
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  signOut,
  updateProfile as fbUpdateProfile,
} from "firebase/auth";
import { doc, getDoc, setDoc, updateDoc } from "firebase/firestore";
import { auth, db } from "../services/firebase";

// Utility
function getUserDisplayName(user: any) {
  if (!user) return "";
  if (user.displayName) return user.displayName;
  if (user.name) return user.name;
  if (typeof user.email === "string") return user.email.split("@")[0];
  return "";
}

export type Address = {
  fullname: string;
  phone: string;
  street: string;
  city: string;
  state?: string;
  zip?: string;
  country: string;
};

export interface AuthState {
  uid: string | null;
  role: "admin" | "staff" | "customer" | null;
  currentUser: any | null;
  loading: boolean;

  // Actions
  init: () => void;
  login: (email: string, password: string) => Promise<void>;
  register: (email: string, password: string, name: string) => Promise<void>;
  logout: () => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  updateUserProfile: (data: { name?: string; address?: Address }) => Promise<void>;
}

let unsubscribeAuth: (() => void) | null = null;

export const useAuth = create<AuthState>((set, get) => ({
  uid: null,
  role: null,
  currentUser: null,
  loading: true,

  /* ----------------------------------------
     INIT — LISTEN TO FIREBASE AUTH CHANGES
     (safe to call more than once)
  ---------------------------------------- */
  init: () => {
    if (unsubscribeAuth) return;

    unsubscribeAuth = onAuthStateChanged(auth, async (user) => {
      if (!user) {
        set({ uid: null, role: null, currentUser: null, loading: false });
        return;
      }

      try {
        const ref = doc(db, "users", user.uid);
        let snap = await getDoc(ref);

        // Make sure a profile exists. Security rules only allow a user to
        // create their OWN profile with role "customer".
        if (!snap.exists()) {
          await setDoc(ref, {
            email: user.email,
            name: user.displayName ?? "",
            role: "customer",
            createdAt: Date.now(),
          });
          snap = await getDoc(ref);
        }

        const data = snap.data() ?? {};
        // The role only comes from Firestore (written by admins / functions),
        // never from anything the client sends.
        const role = (["admin", "staff"].includes(data.role) ? data.role : "customer") as AuthState["role"];

        set({
          uid: user.uid,
          role,
          currentUser: {
            ...data,
            uid: user.uid,
            email: user.email,
            role,
            address: data.address || null,
            displayName: getUserDisplayName({ ...user, ...data }),
            photoURL: user.photoURL ?? data.photoURL ?? null,
          },
          loading: false,
        });
      } catch (err) {
        console.error("Failed to load user profile:", err);
        set({
          uid: user.uid,
          role: "customer",
          currentUser: {
            uid: user.uid,
            email: user.email,
            role: "customer",
            address: null,
            displayName: getUserDisplayName(user),
          },
          loading: false,
        });
      }
    });
  },

  /* ----------------------------------------
     LOGIN
  ---------------------------------------- */
  login: async (email, password) => {
    await signInWithEmailAndPassword(auth, email, password);
  },

  /* ----------------------------------------
     REGISTER
  ---------------------------------------- */
  register: async (email, password, name) => {
    const res = await createUserWithEmailAndPassword(auth, email, password);
    const user = res.user;

    await fbUpdateProfile(user, { displayName: name });

    await setDoc(doc(db, "users", user.uid), {
      email,
      name,
      role: "customer",
      createdAt: Date.now(),
    });
  },

  /* ----------------------------------------
     LOGOUT
  ---------------------------------------- */
  logout: async () => {
    await signOut(auth);
    set({ currentUser: null, uid: null, role: null });
  },

  /* ----------------------------------------
     PASSWORD RESET
  ---------------------------------------- */
  resetPassword: async (email) => {
    await sendPasswordResetEmail(auth, email);
  },

  /* ----------------------------------------
     UPDATE PROFILE (name / address only)
  ---------------------------------------- */
  updateUserProfile: async (data) => {
    const uid = get().uid;
    if (!uid) return;

    const patch: Record<string, any> = {};
    if (typeof data.name === "string") patch.name = data.name.trim().slice(0, 80);
    if (data.address) patch.address = data.address;
    if (Object.keys(patch).length === 0) return;

    const ref = doc(db, "users", uid);
    await updateDoc(ref, patch);

    if (patch.name && auth.currentUser) {
      await fbUpdateProfile(auth.currentUser, { displayName: patch.name });
    }

    const snap = await getDoc(ref);
    const fresh = snap.data() ?? {};
    set({
      currentUser: {
        ...get().currentUser,
        ...fresh,
        address: fresh.address || null,
        displayName: getUserDisplayName({ ...get().currentUser, ...fresh }),
      },
    });
  },
}));
