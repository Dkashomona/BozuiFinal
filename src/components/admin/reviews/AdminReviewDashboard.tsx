import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  TextInput,
  ActivityIndicator,
  Image,
  Alert,
} from "react-native";
import {
  collection,
  query,
  getDocs,
  updateDoc,
  deleteDoc,
  doc,
  orderBy,
} from "firebase/firestore";
import { auth, db } from "../../../../src/services/firebase";


import { tr } from "@/src/i18n/phrases";
import { colors as tc } from "@/src/theme";
/* ----------------------------------------------------------
   TYPES
---------------------------------------------------------- */
type Review = {
  id: string;
  productId: string;
  userName: string;
  userId: string;
  comment: string;
  rating: number;
  images?: string[];
  createdAt?: any;
  sellerReply?: string | null;
  approved?: boolean;
  hidden?: boolean;
  reportCount?: number;
};

/* ----------------------------------------------------------
   ADMIN REVIEW DASHBOARD
---------------------------------------------------------- */
export default function AdminReviewDashboard() {
  const [reviews, setReviews] = useState<Review[]>([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState("");
  const [filterRating, setFilterRating] = useState<number | null>(null);
  const [filterNoReply, setFilterNoReply] = useState(false);
  const [filterHidden, setFilterHidden] = useState(false);
  const [filterReported, setFilterReported] = useState(false);

  const [selectedReview, setSelectedReview] = useState<Review | null>(null);
  const [replyText, setReplyText] = useState("");

  /* ----------------------------------------------------------
     LOAD REVIEWS
  ---------------------------------------------------------- */
  async function loadReviews() {
    setLoading(true);

    const q = query(collection(db, "reviews"), orderBy("createdAt", "desc"));
    const snap = await getDocs(q);

    const list: Review[] = snap.docs.map((d) => ({
      id: d.id,
      ...d.data(),
    })) as Review[];

    setReviews(list);
    setLoading(false);
  }

  useEffect(() => {
    loadReviews();
  }, []);

  /* ----------------------------------------------------------
     FILTERED LIST
  ---------------------------------------------------------- */
  const filtered = reviews.filter((rev) => {
    if (search && !rev.comment.toLowerCase().includes(search.toLowerCase()))
      return false;

    if (filterRating && rev.rating !== filterRating) return false;

    if (filterNoReply && rev.sellerReply) return false;

    if (filterHidden && !rev.hidden) return false;

    if (filterReported && !rev.reportCount) return false;

    return true;
  });

  /* ----------------------------------------------------------
     DELETE REVIEW
  ---------------------------------------------------------- */
  async function deleteReview(id: string) {
    Alert.alert(tr("Delete Review"), tr("Are you sure?"), [
      { text: tr("Cancel"), style: "cancel" },
      {
        text: tr("Delete"),
        style: "destructive",
        onPress: async () => {
          await deleteDoc(doc(db, "reviews", id));
          loadReviews();
        },
      },
    ]);
  }

  /* ----------------------------------------------------------
     HIDE / UNHIDE REVIEW
  ---------------------------------------------------------- */
  async function toggleHidden(id: string, value: boolean) {
    await updateDoc(doc(db, "reviews", id), { hidden: value });
    loadReviews();
  }

  /* ----------------------------------------------------------
     APPROVE REVIEW
  ---------------------------------------------------------- */
  async function approveReview(id: string) {
    Alert.alert(tr("Approve Review"), tr("Approve this review?"), [
      { text: tr("Cancel"), style: "cancel" },
      {
        text: tr("Approve"),
        onPress: async () => {
          await updateDoc(doc(db, "reviews", id), { approved: true });
          loadReviews();
        },
      },
    ]);
  }

  /* ----------------------------------------------------------
     SEND ADMIN REPLY (Fixed for Web)
  ---------------------------------------------------------- */
  async function sendReplyRequest(reviewId: string, replyText: string) {
    const user = auth.currentUser;
    if (!user) {
      Alert.alert(tr("Authentication required"), tr("Please log in again."));
      throw new Error("Not authenticated");
    }

    const token = await user.getIdToken(true);

    const res = await fetch(
      "https://us-central1-bozuishopworld.cloudfunctions.net/replyToReview",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ reviewId, replyText }),
      }
    );

    if (!res.ok) {
      const errorText = await res.text();
      console.error("Reply error:", errorText);
      throw new Error(errorText || "Failed to reply");
    }

    return res.json();
  }

  async function sendReply() {
    if (!selectedReview || !replyText.trim()) {
      Alert.alert(tr("Reply required"), tr("Please write a reply first."));
      return;
    }

    try {
      await sendReplyRequest(selectedReview.id, replyText.trim());

      setReplyText("");
      setSelectedReview(null);
      loadReviews();
    } catch (err: any) {
      Alert.alert(tr("Reply failed"), err.message || "Something went wrong");
    }
  }

  /* ----------------------------------------------------------
     UI
  ---------------------------------------------------------- */
  return (
    <ScrollView style={styles.page} contentContainerStyle={{ padding: 16 }}>
      {/* SEARCH */}
      <TextInput
        placeholder={tr("Search reviews...")}
        value={search}
        onChangeText={setSearch}
        style={styles.search}
      />

      {/* FILTERS */}
      <View style={styles.filterRow}>
        {[1, 2, 3, 4, 5].map((n) => (
          <TouchableOpacity
            key={n}
            style={[
              styles.filterBtn,
              filterRating === n && styles.filterBtnActive,
            ]}
            onPress={() => setFilterRating(filterRating === n ? null : n)}
          >
            <Text
              style={[
                styles.filterBtnTxt,
                filterRating === n && styles.filterBtnTxtActive,
              ]}
            >
              {n}★
            </Text>
          </TouchableOpacity>
        ))}

        <TouchableOpacity
          style={[styles.filterBtn, filterNoReply && styles.filterBtnActive]}
          onPress={() => setFilterNoReply(!filterNoReply)}
        >
          <Text
            style={[
              styles.filterBtnTxt,
              filterNoReply && styles.filterBtnTxtActive,
            ]}
          >
            No Reply
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.filterBtn, filterHidden && styles.filterBtnActive]}
          onPress={() => setFilterHidden(!filterHidden)}
        >
          <Text
            style={[
              styles.filterBtnTxt,
              filterHidden && styles.filterBtnTxtActive,
            ]}
          >
            Hidden
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.filterBtn, filterReported && styles.filterBtnActive]}
          onPress={() => setFilterReported(!filterReported)}
        >
          <Text style={[styles.filterBtnTxt, filterReported && styles.filterBtnTxtActive]}>
            {tr("Reported")} ({reviews.filter((r) => r.reportCount).length})
          </Text>
        </TouchableOpacity>
      </View>

      {loading && <ActivityIndicator size="large" color={tc.ink} />}

      {/* REVIEW CARDS */}
      {filtered.map((rev) => (
        <View key={rev.id} style={styles.card}>
          <View style={styles.row}>
            <Text style={styles.user}>{rev.userName}</Text>
            <Text style={styles.rating}>⭐ {rev.rating}</Text>
          </View>
          {rev.reportCount ? (
            <Text style={{ color: tc.danger, fontWeight: "700", marginTop: 4 }}>
              ⚑ {tr("Reported")} ×{rev.reportCount}
              {rev.hidden ? ` · ${tr("Hidden")}` : ""}
            </Text>
          ) : null}

          <Text style={styles.comment}>{rev.comment}</Text>

          {(rev.images?.length ?? 0) > 0 && (
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              {rev.images?.map((img, i) => (
                <Image key={i} source={{ uri: img }} style={styles.img} />
              ))}
            </ScrollView>
          )}

          {rev.sellerReply && (
            <View style={styles.replyBox}>
              <Text style={styles.replyLabel}>{tr("Admin Reply:")}</Text>
              <Text style={styles.replyText}>{rev.sellerReply}</Text>
            </View>
          )}

          <View style={styles.actions}>
            <TouchableOpacity
              style={styles.actionBtn}
              onPress={() => approveReview(rev.id)}
            >
              <Text style={styles.actionTxt}>{tr("Approve")}</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.actionBtn}
              onPress={() => toggleHidden(rev.id, !rev.hidden)}
            >
              <Text style={styles.actionTxt}>
                {rev.hidden ? "Unhide" : "Hide"}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.actionBtn}
              onPress={() => {
                setSelectedReview(rev);
                setReplyText(rev.sellerReply || "");
              }}
            >
              <Text style={styles.actionTxt}>{tr("Reply")}</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.actionBtn, { backgroundColor: "#ff4d4d" }]}
              onPress={() => deleteReview(rev.id)}
            >
              <Text style={styles.actionTxt}>{tr("Delete")}</Text>
            </TouchableOpacity>
          </View>
        </View>
      ))}

      {/* REPLY EDITOR */}
      {selectedReview && (
        <View style={styles.replyEditor}>
          <Text style={styles.replyEditorTitle}>
            Reply to {selectedReview.userName}
          </Text>

          <TextInput
            placeholder={tr("Write your reply...")}
            value={replyText}
            onChangeText={setReplyText}
            multiline
            style={styles.replyInput}
          />

          <TouchableOpacity style={styles.sendBtn} onPress={sendReply}>
            <Text style={styles.sendTxt}>{tr("Send Reply")}</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.cancelBtn}
            onPress={() => setSelectedReview(null)}
          >
            <Text style={styles.cancelTxt}>{tr("Cancel")}</Text>
          </TouchableOpacity>
        </View>
      )}
    </ScrollView>
  );
}

/* ----------------------------------------------------------
   STYLES
---------------------------------------------------------- */
const styles = StyleSheet.create({
  page: { backgroundColor: tc.background },
  header: { fontSize: 26, fontWeight: "700", marginBottom: 16 },
  search: {
    backgroundColor: tc.surface,
    padding: 10,
    borderRadius: 8,
    marginBottom: 12,
  },
  filterRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    marginBottom: 12,
  },
  filterBtn: {
    paddingVertical: 6,
    paddingHorizontal: 12,
    backgroundColor: tc.border,
    borderRadius: 6,
    marginRight: 6,
    marginBottom: 6,
  },
  filterBtnActive: { backgroundColor: "#222" },
  filterBtnTxt: { color: tc.ink },
  filterBtnTxtActive: { color: "#fff", fontWeight: "700" },
  card: {
    backgroundColor: tc.surface,
    padding: 14,
    borderRadius: 10,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: tc.border,
  },
  row: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
  user: { fontWeight: "700" },
  rating: { fontWeight: "700", color: "#f39c12" },
  comment: { marginTop: 6, marginBottom: 12, color: tc.ink },
  img: {
    width: 80,
    height: 80,
    borderRadius: 8,
    marginRight: 8,
  },
  replyBox: {
    backgroundColor: tc.primarySoft,
    padding: 10,
    borderRadius: 8,
    marginTop: 10,
  },
  replyLabel: { fontWeight: "700" },
  replyText: { marginTop: 4 },
  actions: {
    flexDirection: "row",
    marginTop: 14,
  },
  actionBtn: {
    flex: 1,
    backgroundColor: "#222",
    padding: 10,
    borderRadius: 6,
    marginHorizontal: 4,
  },
  actionTxt: {
    color: "#fff",
    textAlign: "center",
    fontWeight: "700",
  },
  replyEditor: {
    backgroundColor: tc.surface,
    padding: 16,
    borderRadius: 10,
    marginTop: 20,
  },
  replyEditorTitle: { fontSize: 18, fontWeight: "700", marginBottom: 10 },
  replyInput: {
    minHeight: 90,
    backgroundColor: tc.background,
    padding: 10,
    borderRadius: 8,
    marginBottom: 10,
  },
  sendBtn: {
    backgroundColor: "#27ae60",
    padding: 12,
    borderRadius: 8,
    marginBottom: 10,
  },
  sendTxt: { color: "#fff", textAlign: "center", fontWeight: "700" },
  cancelBtn: { backgroundColor: tc.border, padding: 12, borderRadius: 8 },
  cancelTxt: { textAlign: "center", fontWeight: "700" },
});
