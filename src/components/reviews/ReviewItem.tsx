import React, { useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Image,
  ScrollView,
  Modal,
  Pressable,
} from "react-native";
import { addDoc, collection, serverTimestamp } from "firebase/firestore";
import { auth, db } from "@/src/services/firebase";
import { blockUser } from "@/src/store/blockedUsers";
import { Icon } from "@/src/components/icons/Icon";
import ReviewStars from "./ReviewStars";
import { likeReview } from "../../services/reviews/reviewLikeService";
import { useTranslation } from "react-i18next";
import { colors as tc } from "@/src/theme";

export default function ReviewItem({ review }: any) {
  const { t } = useTranslation();
  const [likes, setLikes] = useState(review.likes ?? 0);
  const [liked, setLiked] = useState(false);
  const [menu, setMenu] = useState<null | "menu" | "report" | "done" | "blocked" | "signin">(null);
  const me = auth.currentUser?.uid;
  const mine = !!me && me === review.userId;

  const REASONS = ["spam", "offensive", "fake", "other"] as const;

  async function report(reason: string) {
    if (!me) {
      setMenu("signin");
      return;
    }
    try {
      await addDoc(collection(db, "reviewReports"), {
        reviewId: review.id,
        productId: review.productId ?? null,
        reviewUserId: review.userId ?? null,
        reporterId: me,
        reason,
        createdAt: serverTimestamp(),
      });
    } catch (e) {
      console.log("Report error:", e);
    }
    setMenu("done");
  }

  async function handleLike() {
    try {
      const result = await likeReview(review.id);

      if (result.alreadyLiked) {
        setLiked(true);
        return;
      }

      setLikes((prev: number) => prev + 1);
      setLiked(true);
    } catch (err) {
      console.log("Like error:", err);
    }
  }

  return (
    <View style={styles.card}>
      {/* top row */}
      <View style={styles.row}>
        <ReviewStars rating={review.rating} size={18} />
        <Text style={styles.author}>{review.userName}</Text>
        {!mine ? (
          <TouchableOpacity
            onPress={() => setMenu("menu")}
            style={styles.more}
            accessibilityRole="button"
            accessibilityLabel={t("reviews.options")}
            hitSlop={10}
          >
            <Icon name="ellipsis-horizontal" size={18} color={tc.muted} />
          </TouchableOpacity>
        ) : null}
      </View>

      {/* comment */}
      <Text style={styles.comment}>{review.comment}</Text>

      {/* images */}
      {review.images?.length > 0 && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          {review.images.map((img: string, i: number) => (
            <Image key={i} source={{ uri: img }} style={styles.img} />
          ))}
        </ScrollView>
      )}

      {/* like button */}
      <TouchableOpacity
        style={styles.likeButton}
        disabled={liked}
        onPress={handleLike}
      >
        <Text style={[styles.likeIcon, liked && styles.likeIconActive]}>♥</Text>
        <Text style={styles.likeCount}>{likes}</Text>
      </TouchableOpacity>

      <Modal visible={!!menu} transparent animationType="fade" onRequestClose={() => setMenu(null)}>
        <Pressable style={styles.backdrop} onPress={() => setMenu(null)}>
          <Pressable style={styles.sheet} onPress={() => {}}>
            {menu === "menu" ? (
              <>
                <TouchableOpacity style={styles.option} onPress={() => setMenu("report")}>
                  <Icon name="flag-outline" size={20} color={tc.danger} />
                  <Text style={[styles.optionTxt, { color: tc.danger }]}>{t("reviews.report")}</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.option}
                  onPress={() => {
                    blockUser(review.userId);
                    setMenu("blocked");
                  }}
                >
                  <Icon name="ban-outline" size={20} color={tc.ink} />
                  <Text style={styles.optionTxt}>{t("reviews.block", { name: review.userName || "" })}</Text>
                </TouchableOpacity>
              </>
            ) : null}
            {menu === "report" ? (
              <>
                <Text style={styles.sheetTitle}>{t("reviews.reportWhy")}</Text>
                {REASONS.map((r) => (
                  <TouchableOpacity key={r} style={styles.option} onPress={() => report(r)}>
                    <Text style={styles.optionTxt}>{t(`reviews.reasons.${r}`)}</Text>
                  </TouchableOpacity>
                ))}
              </>
            ) : null}
            {menu === "done" || menu === "blocked" || menu === "signin" ? (
              <Text style={styles.sheetMsg}>
                {menu === "done" ? t("reviews.reported") : menu === "blocked" ? t("reviews.blocked") : t("reviews.signInToReport")}
              </Text>
            ) : null}
            <TouchableOpacity style={[styles.option, styles.cancel]} onPress={() => setMenu(null)}>
              <Text style={[styles.optionTxt, { textAlign: "center", flex: 1 }]}>
                {menu === "menu" || menu === "report" ? t("common.cancel") : t("common.ok")}
              </Text>
            </TouchableOpacity>
          </Pressable>
        </Pressable>
      </Modal>

      {/* seller reply */}
      {review.sellerReply && (
        <View style={styles.replyBox}>
          <Text style={styles.replyLabel}>{t("reviews.sellerReply")}</Text>
          <Text style={styles.replyText}>{review.sellerReply.text}</Text>

          {review.sellerReply.createdAt?.toMillis && (
            <Text style={styles.replyDate}>
              {new Date(review.sellerReply.createdAt.toMillis()).toDateString()}
            </Text>
          )}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: 14,
    backgroundColor: tc.surface,
    borderRadius: 10,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: tc.border,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
  },
  author: {
    marginLeft: 8,
    fontWeight: "600",
    color: tc.ink,
    flex: 1,
  },
  more: { paddingHorizontal: 4, paddingVertical: 2 },
  backdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.45)", justifyContent: "flex-end", alignItems: "center" },
  sheet: {
    width: "100%",
    maxWidth: 520,
    backgroundColor: tc.surface,
    borderTopLeftRadius: 18,
    borderTopRightRadius: 18,
    padding: 12,
    paddingBottom: 28,
    gap: 4,
  },
  sheetTitle: { fontSize: 16, fontWeight: "700", color: tc.ink, padding: 12 },
  sheetMsg: { fontSize: 15, color: tc.ink, padding: 14, lineHeight: 21 },
  option: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 14, paddingHorizontal: 12, borderRadius: 10 },
  optionTxt: { fontSize: 16, color: tc.ink, fontWeight: "600" },
  cancel: { marginTop: 6, backgroundColor: tc.background },
  comment: {
    marginTop: 8,
    fontSize: 14,
    color: tc.ink,
  },
  img: {
    width: 80,
    height: 80,
    marginRight: 8,
    borderRadius: 8,
    marginTop: 8,
  },

  /* like button */
  likeButton: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 8,
  },
  likeIcon: {
    fontSize: 20,
    color: tc.muted,
    marginRight: 6,
  },
  likeIconActive: {
    color: "red",
  },
  likeCount: {
    fontSize: 15,
    fontWeight: "600",
    color: tc.ink,
  },

  /* seller reply box */
  replyBox: {
    marginTop: 10,
    backgroundColor: tc.primarySoft,
    padding: 10,
    borderRadius: 8,
  },
  replyLabel: {
    fontWeight: "700",
    marginBottom: 4,
  },
  replyText: {
    color: tc.inkSoft,
  },
  replyDate: {
    marginTop: 4,
    fontSize: 12,
    color: tc.muted,
  },
});
