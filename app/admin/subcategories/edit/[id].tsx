import { router, useLocalSearchParams } from "expo-router";
import { doc, getDoc, updateDoc } from "firebase/firestore";
import { useEffect, useState } from "react";
import { Button, ScrollView, Text, TextInput, View } from "react-native";
import CategoryDropdown from "../../../../src/components/admin/CategoryDropdown";
import { db } from "../../../../src/services/firebase";

import { tr } from "@/src/i18n/phrases";
import { colors as tc } from "@/src/theme";
export default function EditSubcategoryPage() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [name, setName] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!id) return;

    async function load() {
      const ref = doc(db, "subcategories", id);
      const snap = await getDoc(ref);
      if (!snap.exists()) {
        alert(tr("Subcategory not found"));
        router.back();
        return;
      }

      const data: any = snap.data();
      setName(data.name || "");
      setCategoryId(data.categoryId || "");
      setLoading(false);
    }

    load();
  }, [id]);

  async function save() {
    if (!id) return;
    if (!name.trim()) return alert(tr("Name required"));
    if (!categoryId) return alert(tr("Category required"));

    setSaving(true);
    await updateDoc(doc(db, "subcategories", id), {
      name,
      categoryId,
      updatedAt: new Date(),
    });

    setSaving(false);
    alert(tr("Subcategory updated!"));
    router.back();
  }

  if (loading) return <Text>{tr("Loading…")}</Text>;

  return (
    <ScrollView style={{ padding: 20 }}>
      <Text style={{ fontSize: 22, fontWeight: "bold" }}>
        {tr("Edit Subcategory")}
      </Text>

      <Text style={{ marginTop: 20 }}>{tr("Name")}</Text>
      <TextInput value={name} onChangeText={setName} style={input} />

      <CategoryDropdown value={categoryId} onChange={setCategoryId} />

      <View style={{ marginTop: 20 }}>
        <Button
          title={saving ? "Saving..." : "💾 Save"}
          onPress={save}
          disabled={saving}
        />
      </View>
    </ScrollView>
  );
}

const input = {
  borderWidth: 1,
  borderColor: tc.border,
  padding: 10,
  borderRadius: 8,
  marginVertical: 10,
};
