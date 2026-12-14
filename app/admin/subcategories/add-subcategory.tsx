import { router } from "expo-router";
import { addDoc, collection, serverTimestamp } from "firebase/firestore";
import { useState } from "react";
import {
  View,
  Text,
  TextInput,
  Button,
  ScrollView,
  StyleSheet,
} from "react-native";

import AdminHeader from "../../../src/components/admin/AdminHeader";
import CategoryDropdown from "../../../src/components/admin/CategoryDropdown";
import { db } from "../../../src/services/firebase";

import { tr } from "@/src/i18n/phrases";
import { colors as tc } from "@/src/theme";
export default function AddSubcategoryPage() {
  const [name, setName] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [saving, setSaving] = useState(false);

  async function save() {
    if (!name.trim()) return alert(tr("Name required"));
    if (!categoryId) return alert(tr("Category required"));

    try {
      setSaving(true);

      await addDoc(collection(db, "subcategories"), {
        name,
        categoryId,
        createdAt: serverTimestamp(),
      });

      alert(tr("Subcategory created!"));
      router.back();
    } catch (err) {
      console.error(err);
      alert(tr("Failed to create subcategory"));
    } finally {
      setSaving(false);
    }
  }

  return (
    <View style={styles.page}>
      {/* ✅ ADMIN HEADER */}
      <AdminHeader title={tr("Add Subcategory")} />

      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.label}>{tr("Name")}</Text>
        <TextInput
          value={name}
          onChangeText={setName}
          placeholder={tr("Men")}
          style={styles.input}
        />

        <CategoryDropdown value={categoryId} onChange={setCategoryId} />

        <View style={{ marginTop: 24 }}>
          <Button
            title={saving ? "Saving..." : "💾 Save"}
            onPress={save}
            disabled={saving}
          />
        </View>
      </ScrollView>
    </View>
  );
}

/* --------------------------------------------------
   STYLES
-------------------------------------------------- */
const styles = StyleSheet.create({
  page: {
    flex: 1,
    backgroundColor: tc.background,
  },
  content: {
    padding: 20,
  },
  title: {
    fontSize: 22,
    fontWeight: "800",
    marginBottom: 20,
  },
  label: {
    fontSize: 13,
    fontWeight: "600",
    marginTop: 16,
  },
  input: {
    borderWidth: 1,
    borderColor: tc.border,
    padding: 12,
    borderRadius: 10,
    marginTop: 6,
    backgroundColor: tc.surface,
  },
});
