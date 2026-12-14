import React from "react";
import { View, Text, FlatList, StyleSheet } from "react-native";
import ReviewItem from "./ReviewItem";
import { useBlockedUsers } from "@/src/store/blockedUsers";
import { useTranslation } from "react-i18next";
import { colors as tc } from "@/src/theme";

type Review = {
  id: string;
  userId: string;
  userName: string;
  rating: number;
  comment: string;
  images?: string[];
  verified?: boolean;
  createdAt?: any;
  likes?: number;
  likedBy?: string[];
  sellerReply?: {
    text: string;
    createdAt?: any;
  } | null;
};

type Props = {
  productId: string;
  user: any;
  reviews: Review[];
  reloadReviews: () => Promise<void>;
};

export default function ReviewList({
  productId,
  user,
  reviews,
  reloadReviews,
}: Props) {
  const { t } = useTranslation();
  const blocked = useBlockedUsers();
  // Hidden by an admin (or auto-hidden after reports), or written by someone this customer blocked.
  const visible = reviews.filter((r: any) => !r.hidden && !blocked.includes(r.userId));
  return (
    <View style={styles.container}>
      {/* The product page shows the title and the write form above this list. */}
      <FlatList
        data={visible}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <ReviewItem
            review={item}
            currentUser={user}
            onUpdated={reloadReviews}
          />
        )}
        ListEmptyComponent={
          <Text style={styles.empty}>{t("reviews.empty")}</Text>
        }
        scrollEnabled={false}
        nestedScrollEnabled
        contentContainerStyle={{ paddingBottom: 20 }}
      />
    </View>
  );
}

/* ---------------------------- STYLES ---------------------------- */
const styles = StyleSheet.create({
  container: {
    marginTop: 20,
  },
  title: {
    fontSize: 22,
    fontWeight: "700",
    marginBottom: 10,
  },
  empty: {
    textAlign: "center",
    paddingVertical: 20,
    color: tc.inkSoft,
  },
});
