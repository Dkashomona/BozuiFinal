/* ==========================================================
   ADMIN — CUSTOMERS
   Search, filter by role, see orders and spend per customer,
   and add a new account (customer, staff or admin).
========================================================== */
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { router } from "expo-router";
import { collection, getDocs, limit, query } from "firebase/firestore";
import { httpsCallable } from "firebase/functions";
import { db, functions } from "@/src/services/firebase";
import { Button, TextField } from "@/src/components/ui";
import { Icon } from "@/src/components/icons/Icon";
import { colors, radius, spacing, type } from "@/src/theme";
import { formatDate, formatPrice } from "@/src/utils/format";
import { tr } from "@/src/i18n/phrases";
import { useAuth } from "@/src/store/authStore";

type Role = "customer" | "staff" | "admin";
type Filter = "all" | Role;

const ROLE_STYLE: Record<Role, { bg: string; fg: string; label: string }> = {
  customer: { bg: colors.infoSoft, fg: colors.info, label: "Customer" },
  staff: { bg: colors.warningSoft, fg: colors.warning, label: "Staff" },
  admin: { bg: colors.primarySoft, fg: colors.primaryDark, label: "Admin" },
};

const FILTERS: { key: Filter; label: string }[] = [
  { key: "all", label: "All" },
  { key: "customer", label: "Customers" },
  { key: "staff", label: "Staff" },
  { key: "admin", label: "Admin" },
];

function roleOf(u: any): Role {
  return u.role === "admin" || u.role === "staff" ? u.role : "customer";
}

function initials(name?: string, email?: string) {
  const src = (name || email || "?").trim();
  const parts = src.split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] ?? "?") + (parts[1]?.[0] ?? "")).toUpperCase();
}

export default function CustomerList() {
  const [users, setUsers] = useState<any[]>([]);
  const [stats, setStats] = useState<Record<string, { count: number; total: number }>>({});
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [adding, setAdding] = useState(false);
  const [full, setFull] = useState(false);
  const [managing, setManaging] = useState<any | null>(null);
  const { uid: me } = useAuth();
  const [busy, setBusy] = useState<string | null>(null);

  async function unblock(u: any) {
    setBusy(u.id);
    try {
      await httpsCallable(functions, "adminUpdateUser")({ uid: u.id, disabled: false });
      setUsers((list) => list.map((x) => (x.id === u.id ? { ...x, disabled: false } : x)));
    } catch (e: any) {
      const msg = saveError(e);
      if (Platform.OS === "web") window.alert(msg);
    } finally {
      setBusy(null);
    }
  }

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [server, o] = await Promise.all([
        // Admins get every sign-in account (even without a profile) plus last sign-in.
        httpsCallable(functions, "adminListUsers")({}).then((r: any) => r.data?.users as any[]).catch(() => null),
        getDocs(query(collection(db, "orders"), limit(2000))).catch(() => null),
      ]);
      if (server) {
        setUsers(server);
        setFull(true);
      } else {
        // Staff (or functions not deployed yet): profiles only.
        const u = await getDocs(collection(db, "users"));
        // The document id is the real user id; it must win over any "id" field stored inside.
        setUsers(u.docs.map((d) => ({ ...d.data(), id: d.id, hasProfile: true })));
        setFull(false);
      }
      const s: Record<string, { count: number; total: number }> = {};
      o?.docs.forEach((d) => {
        const x: any = d.data();
        if (!x.uid) return;
        s[x.uid] ??= { count: 0, total: 0 };
        s[x.uid].count++;
        if (!["cancelled", "refunded", "expired", "failed"].includes(x.status)) s[x.uid].total += Number(x.amount) || 0;
      });
      setStats(s);
    } catch (e) {
      console.warn("customers load failed", e);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const counts = useMemo(() => {
    const c: Record<Filter, number> = { all: users.length, customer: 0, staff: 0, admin: 0 };
    users.forEach((u) => c[roleOf(u)]++);
    return c;
  }, [users]);

  const list = useMemo(() => {
    const q = search.trim().toLowerCase();
    return users
      .filter((u) => filter === "all" || roleOf(u) === filter)
      .filter((u) => !q || [u.name, u.email, u.phone].some((v) => String(v ?? "").toLowerCase().includes(q)))
      .sort((a, b) => ms(b.createdAt) - ms(a.createdAt));
  }, [users, search, filter]);

  return (
    <View style={styles.page}>
      <View style={styles.toolbar}>
        <View style={styles.column}>
          <View style={styles.topRow}>
            <View style={styles.searchBox}>
              <Icon name="search" size={18} color={colors.muted} />
              <TextInput
                value={search}
                onChangeText={setSearch}
                placeholder={tr("Search by name, email or phone")}
                placeholderTextColor={colors.muted}
                style={styles.searchInput}
              />
              {search ? (
                <Pressable onPress={() => setSearch("")} hitSlop={8}>
                  <Icon name="close-circle" size={18} color={colors.muted} />
                </Pressable>
              ) : null}
            </View>
            <Pressable onPress={() => setAdding(true)} style={styles.addBtn} accessibilityRole="button">
              <Icon name="person-add-outline" size={18} color={colors.onPrimary} />
              <Text style={styles.addText}>{tr("Add user")}</Text>
            </Pressable>
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.sm }}>
            {FILTERS.map((f) => {
              const active = filter === f.key;
              return (
                <Pressable key={f.key} onPress={() => setFilter(f.key)} style={[styles.tab, active && styles.tabActive]}>
                  <Text style={[styles.tabText, active && { color: colors.onInverse }]}>{tr(f.label)}</Text>
                  <View style={[styles.count, active && { backgroundColor: colors.onInverse }]}>
                    <Text style={[styles.countText, active && { color: colors.inverse }]}>{counts[f.key]}</Text>
                  </View>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>
      </View>

      {loading ? (
        <ActivityIndicator color={colors.primary} style={{ marginTop: spacing.xxl }} />
      ) : (
        <FlatList
          data={list}
          keyExtractor={(u) => u.id}
          contentContainerStyle={[styles.column, { padding: spacing.lg, paddingBottom: spacing.xxl }]}
          ListEmptyComponent={
            <View style={styles.empty}>
              <Icon name="people-outline" size={36} color={colors.muted} />
              <Text style={[type.body, { color: colors.inkSoft, marginTop: spacing.sm }]}>{tr("No users found.")}</Text>
            </View>
          }
          renderItem={({ item: u, index }) => {
            const role = ROLE_STYLE[roleOf(u)];
            const s = stats[u.id];
            return (
              <Pressable
                onPress={() =>
                  u.hasProfile ? router.push({ pathname: "/admin/customers/[id]", params: { id: u.id } }) : full && setManaging(u)
                }
                style={({ hovered }: any) => [styles.row, index === 0 && styles.rowFirst, index === list.length - 1 && styles.rowLast, hovered && { backgroundColor: colors.background }]}
              >
                <View style={styles.avatar}>
                  <Text style={styles.avatarText}>{initials(u.name, u.email)}</Text>
                </View>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm }}>
                    <Text style={type.bodyStrong} numberOfLines={1}>
                      {u.name || tr("No name")}
                    </Text>
                    <View style={[styles.role, { backgroundColor: role.bg }]}>
                      <Text style={[styles.roleText, { color: role.fg }]}>{tr(role.label)}</Text>
                    </View>
                    {u.disabled ? (
                      <View style={[styles.role, { backgroundColor: colors.dangerSoft }]}>
                        <Text style={[styles.roleText, { color: colors.danger }]}>{tr("Blocked")}</Text>
                      </View>
                    ) : null}
                    {!u.hasProfile ? (
                      <View style={[styles.role, { backgroundColor: colors.background }]}>
                        <Text style={[styles.roleText, { color: colors.inkSoft }]}>{tr("No profile")}</Text>
                      </View>
                    ) : null}
                  </View>
                  <Text style={type.caption} numberOfLines={1}>
                    {[u.email, u.phone].filter(Boolean).join(" · ") || "—"}
                  </Text>
                  <Text style={[type.caption, { fontSize: 12 }]} numberOfLines={1}>
                    {[
                      u.createdAt ? `${tr("Joined")} ${formatDate(u.createdAt)}` : null,
                      full ? `${tr("Last sign-in")}: ${u.lastSignIn ? formatDate(u.lastSignIn, true) : tr("never")}` : null,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </Text>
                </View>
                <View style={{ alignItems: "flex-end" }}>
                  <Text style={type.bodyStrong}>{formatPrice(s?.total ?? 0)}</Text>
                  <Text style={type.caption}>
                    {s?.count ?? 0} {tr("orders")}
                  </Text>
                </View>
                {full && u.disabled && u.provider !== "none" && u.id !== me ? (
                  <Pressable
                    onPress={(e: any) => {
                      e?.stopPropagation?.();
                      unblock(u);
                    }}
                    disabled={busy === u.id}
                    style={styles.unblockBtn}
                    accessibilityRole="button"
                  >
                    {busy === u.id ? (
                      <ActivityIndicator size="small" color={colors.success} />
                    ) : (
                      <>
                        <Icon name="lock-open-outline" size={14} color={colors.success} />
                        <Text style={styles.unblockText}>{tr("Unblock")}</Text>
                      </>
                    )}
                  </Pressable>
                ) : null}
                {full && u.id !== me ? (
                  <Pressable
                    onPress={(e: any) => {
                      e?.stopPropagation?.();
                      setManaging(u);
                    }}
                    hitSlop={8}
                    style={styles.manageBtn}
                    accessibilityLabel={tr("Manage")}
                  >
                    <Icon name="ellipsis-vertical" size={18} color={colors.inkSoft} />
                  </Pressable>
                ) : (
                  <Icon name="chevron-forward" size={18} color={colors.muted} />
                )}
              </Pressable>
            );
          }}
        />
      )}

      <ManageUserModal
        user={managing}
        onClose={() => setManaging(null)}
        onSaved={() => {
          setManaging(null);
          load();
        }}
      />

      <AddUserModal
        visible={adding}
        onClose={() => setAdding(false)}
        onCreated={() => {
          setAdding(false);
          load();
        }}
      />
    </View>
  );
}

function ManageUserModal({ user, onClose, onSaved }: { user: any | null; onClose: () => void; onSaved: () => void }) {
  const [role, setRole] = useState<Role>("customer");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (user) {
      setRole(roleOf(user));
      setError(null);
    }
  }, [user]);

  async function save(patch: Record<string, any>) {
    setSaving(true);
    setError(null);
    try {
      await httpsCallable(functions, "adminUpdateUser")({ uid: user.id, ...patch });
      onSaved();
    } catch (e: any) {
      setError(saveError(e));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal visible={!!user} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        {user ? (
          <View style={styles.sheet}>
            <View style={styles.sheetHead}>
              <View style={{ flex: 1 }}>
                <Text style={type.title} numberOfLines={1}>
                  {user.name || user.email || tr("No name")}
                </Text>
                <Text style={type.caption}>{user.email}</Text>
              </View>
              <Pressable onPress={onClose} hitSlop={8} accessibilityLabel={tr("Close")}>
                <Icon name="close" size={24} color={colors.inkSoft} />
              </Pressable>
            </View>
            <View style={{ gap: spacing.lg }}>
              <View>
                <Text style={[type.label, { marginBottom: spacing.sm }]}>{tr("Role")}</Text>
                <View style={{ flexDirection: "row", gap: spacing.sm }}>
                  {(Object.keys(ROLE_STYLE) as Role[]).map((r) => {
                    const active = role === r;
                    return (
                      <Pressable key={r} onPress={() => setRole(r)} style={[styles.roleChoice, active && styles.roleChoiceActive]}>
                        <Text style={[styles.tabText, active && { color: colors.primaryDark }]}>{tr(ROLE_STYLE[r].label)}</Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
              <Button
                title={user.hasProfile ? tr("Save role") : tr("Add to the list")}
                onPress={() => save({ role })}
                loading={saving}
                disabled={user.hasProfile && role === roleOf(user)}
              />
              <Button
                variant={user.disabled ? "secondary" : "danger"}
                icon={user.disabled ? "lock-open-outline" : "ban-outline"}
                title={user.disabled ? tr("Unblock account") : tr("Block account")}
                onPress={() => save({ disabled: !user.disabled })}
                disabled={saving}
              />
              <Text style={type.caption}>{tr("A blocked person can no longer sign in.")}</Text>
              {error ? <Text style={styles.error}>{error}</Text> : null}
            </View>
          </View>
        ) : null}
      </View>
    </Modal>
  );
}

function saveError(e: any) {
  const code = String(e?.code ?? "");
  if (code.includes("not-found")) return tr("This sign-in account no longer exists. It can't be unblocked.");
  if (code.includes("permission-denied")) return tr("Only admins can change accounts.");
  if (code.includes("failed-precondition")) return tr("You can't change your own account here.");
  return tr("Could not save. Try again.");
}

function ms(v: any): number {
  if (!v) return 0;
  if (typeof v === "number") return v;
  if (typeof v?.seconds === "number") return v.seconds * 1000;
  return new Date(v).getTime() || 0;
}

function AddUserModal({ visible, onClose, onCreated }: { visible: boolean; onClose: () => void; onCreated: () => void }) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<Role>("customer");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (visible) {
      setName("");
      setEmail("");
      setPhone("");
      setPassword(makePassword());
      setRole("customer");
      setError(null);
    }
  }, [visible]);

  async function submit() {
    setError(null);
    if (name.trim().length < 2) return setError(tr("Enter a name."));
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return setError(tr("Enter a valid email."));
    if (password.length < 8) return setError(tr("The password needs at least 8 characters."));
    setSaving(true);
    try {
      const r: any = await httpsCallable(functions, "adminCreateUser")({ name: name.trim(), email: email.trim(), phone: phone.trim(), password, role });
      if (r?.data?.linked) {
        const msg = tr("This email already had an account. It is now in your list. Their own password still works.");
        if (Platform.OS === "web") window.alert(msg);
      }
      onCreated();
    } catch (e: any) {
      const code = String(e?.code ?? "");
      setError(
        code.includes("already-exists")
          ? tr("This email is already in your list.")
          : code.includes("permission-denied")
            ? tr("Only admins can add users.")
            : code.includes("not-found")
              ? tr("Deploy the functions first (firebase deploy --only functions).")
              : tr("Could not create the account. Check the details and try again.")
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={styles.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        <View style={styles.sheet}>
          <View style={styles.sheetHead}>
            <Text style={type.title}>{tr("Add user")}</Text>
            <Pressable onPress={onClose} hitSlop={8} accessibilityLabel={tr("Close")}>
              <Icon name="close" size={24} color={colors.inkSoft} />
            </Pressable>
          </View>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: spacing.md }}>
            <TextField label={tr("Full name")} value={name} onChangeText={setName} autoCapitalize="words" />
            <TextField label="Email" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" />
            <TextField label={tr("Phone (optional)")} value={phone} onChangeText={setPhone} keyboardType="phone-pad" placeholder="+243…" />
            <View>
              <TextField label={tr("Temporary password")} value={password} onChangeText={setPassword} autoCapitalize="none" />
              <Text style={[type.caption, { marginTop: 4 }]}>{tr("Give this password to the person. They can change it later.")}</Text>
            </View>
            <View>
              <Text style={[type.label, { marginBottom: spacing.sm }]}>{tr("Role")}</Text>
              <View style={{ flexDirection: "row", gap: spacing.sm }}>
                {(Object.keys(ROLE_STYLE) as Role[]).map((r) => {
                  const active = role === r;
                  return (
                    <Pressable key={r} onPress={() => setRole(r)} style={[styles.roleChoice, active && styles.roleChoiceActive]}>
                      <Text style={[styles.tabText, active && { color: colors.primaryDark }]}>{tr(ROLE_STYLE[r].label)}</Text>
                    </Pressable>
                  );
                })}
              </View>
              {role !== "customer" ? (
                <Text style={[type.caption, { marginTop: spacing.sm, color: colors.warning }]}>
                  {tr("This person will be able to open the admin area.")}
                </Text>
              ) : null}
            </View>
            {error ? <Text style={styles.error}>{error}</Text> : null}
            <Button title={tr("Create account")} icon="person-add-outline" onPress={submit} loading={saving} />
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

function makePassword() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789";
  let out = "";
  for (let i = 0; i < 10; i++) out += chars[Math.floor(Math.random() * chars.length)];
  return out;
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.background },
  column: { width: "100%", maxWidth: 1100, alignSelf: "center" },
  toolbar: {
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  topRow: { flexDirection: "row", gap: spacing.sm, marginBottom: spacing.md },
  searchBox: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    backgroundColor: colors.background,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    height: 44,
  },
  searchInput: { flex: 1, fontSize: 15, color: colors.ink, ...(Platform.OS === "web" ? ({ outlineStyle: "none" } as any) : null) },
  addBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: colors.primary,
    paddingHorizontal: spacing.lg,
    height: 44,
    borderRadius: radius.md,
  },
  addText: { color: colors.onPrimary, fontWeight: "700", fontSize: 14 },
  tab: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  tabActive: { backgroundColor: colors.inverse, borderColor: colors.inverse },
  tabText: { fontSize: 14, fontWeight: "600", color: colors.inkSoft },
  count: { backgroundColor: colors.background, borderRadius: radius.pill, paddingHorizontal: 7, paddingVertical: 1 },
  countText: { fontSize: 12, fontWeight: "700", color: colors.inkSoft },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    padding: spacing.lg,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderTopWidth: 0,
    borderColor: colors.border,
  },
  rowFirst: { borderTopWidth: 1, borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg },
  rowLast: { borderBottomLeftRadius: radius.lg, borderBottomRightRadius: radius.lg },
  unblockBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    minWidth: 92,
    justifyContent: "center",
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.success,
    backgroundColor: colors.successSoft,
  },
  unblockText: { color: colors.success, fontWeight: "700", fontSize: 12 },
  manageBtn: { padding: 6, borderRadius: radius.pill },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.primarySoft,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: { color: colors.primaryDark, fontWeight: "800", fontSize: 15 },
  role: { borderRadius: radius.pill, paddingHorizontal: 8, paddingVertical: 2 },
  roleText: { fontSize: 11, fontWeight: "700" },
  empty: { alignItems: "center", paddingVertical: spacing.xxl },
  backdrop: { flex: 1, backgroundColor: colors.overlay, justifyContent: "center", alignItems: "center", padding: spacing.lg },
  sheet: {
    width: "100%",
    maxWidth: 480,
    maxHeight: "90%",
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.xl,
  },
  sheetHead: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: spacing.lg },
  roleChoice: {
    flex: 1,
    alignItems: "center",
    paddingVertical: 10,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  roleChoiceActive: { borderColor: colors.primary, backgroundColor: colors.primarySoft },
  error: { color: colors.danger, fontSize: 14 },
});
