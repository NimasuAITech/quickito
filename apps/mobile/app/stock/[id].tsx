import { View, Text, ScrollView, TouchableOpacity, Alert } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useStockItem, useStockMovements, useStockAdjust } from "@nimasu/qk-api-client";
import { Package, ArrowDown, ArrowUp, ArrowLeft } from "lucide-react-native";
import { useState } from "react";
import { TextInput } from "react-native";

export default function StockDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { data: itemData, isLoading } = useStockItem(id);
  const { data: movData } = useStockMovements(id);
  const adjust = useStockAdjust();

  const [adjQty, setAdjQty] = useState("");
  const [adjNote, setAdjNote] = useState("");
  const [adjType, setAdjType] = useState<"in" | "out">("in");

  const item = itemData?.data;
  const movements = movData?.data ?? [];

  if (isLoading || !item) {
    return (
      <SafeAreaView className="flex-1 bg-background items-center justify-center">
        <Text className="text-muted-foreground">Loading…</Text>
      </SafeAreaView>
    );
  }

  function handleAdjust() {
    const qty = parseFloat(adjQty);
    if (!qty || isNaN(qty) || qty <= 0) {
      Alert.alert("Invalid quantity", "Enter a positive number.");
      return;
    }
    adjust.mutate(
      { itemId: id, qty, ...(adjNote ? { note: adjNote } : {}), movementType: adjType },
      {
        onSuccess: () => {
          setAdjQty(""); setAdjNote("");
          Alert.alert("Done", `Stock ${adjType === "in" ? "added" : "removed"} successfully.`);
        },
        onError: (e) => Alert.alert("Error", e.message),
      },
    );
  }

  return (
    <SafeAreaView className="flex-1 bg-background">
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 40 }}>
        {/* Header */}
        <TouchableOpacity onPress={() => router.back()} className="flex-row items-center gap-1 mb-4">
          <ArrowLeft size={16} color="#6366f1" />
          <Text className="text-indigo-600 text-sm">Back</Text>
        </TouchableOpacity>

        <View className="flex-row items-center gap-3 mb-6">
          <View className="w-12 h-12 rounded-2xl items-center justify-center" style={{ backgroundColor: "#eef2ff" }}>
            <Package size={22} color="#6366f1" />
          </View>
          <View className="flex-1">
            <Text className="text-xl font-bold text-foreground">{item.itemName}</Text>
            <Text className="text-xs font-mono text-muted-foreground">{item.itemCode} · {item.uom ?? "units"}</Text>
          </View>
        </View>

        {/* Stock summary */}
        <View className="flex-row gap-3 mb-6">
          {[
            { label: "Current", value: Number(item.currentStock) },
            { label: "Reserved", value: Number(item.reservedStock) },
            { label: "Available", value: Number(item.availableStock) },
          ].map((s) => (
            <View key={s.label} className="flex-1 bg-card border border-border/50 rounded-2xl p-3 items-center">
              <Text className="text-2xl font-bold tabular-nums text-foreground">{s.value.toLocaleString("en-IN")}</Text>
              <Text className="text-xs text-muted-foreground mt-0.5">{s.label}</Text>
            </View>
          ))}
        </View>

        {/* Quick adjustment */}
        <View className="bg-card border border-border/50 rounded-2xl p-4 mb-6">
          <Text className="text-sm font-semibold text-foreground mb-3">Quick Adjustment</Text>
          <View className="flex-row gap-2 mb-3">
            {(["in", "out"] as const).map((t) => (
              <TouchableOpacity
                key={t}
                onPress={() => setAdjType(t)}
                className="flex-1 flex-row items-center justify-center gap-1.5 h-10 rounded-xl"
                style={{ backgroundColor: adjType === t ? (t === "in" ? "#d1fae5" : "#fee2e2") : "#f1f5f9" }}
              >
                {t === "in" ? <ArrowDown size={14} color={adjType === t ? "#065f46" : "#94a3b8"} /> : <ArrowUp size={14} color={adjType === t ? "#b91c1c" : "#94a3b8"} />}
                <Text style={{ color: adjType === t ? (t === "in" ? "#065f46" : "#b91c1c") : "#64748b", fontWeight: "600", fontSize: 13 }}>
                  {t === "in" ? "Stock In" : "Stock Out"}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
          <TextInput
            className="bg-muted rounded-xl px-4 h-11 text-foreground text-sm mb-2"
            placeholder="Quantity"
            placeholderTextColor="#94a3b8"
            keyboardType="numeric"
            value={adjQty}
            onChangeText={setAdjQty}
          />
          <TextInput
            className="bg-muted rounded-xl px-4 h-11 text-foreground text-sm mb-3"
            placeholder="Note (optional)"
            placeholderTextColor="#94a3b8"
            value={adjNote}
            onChangeText={setAdjNote}
          />
          <TouchableOpacity
            onPress={handleAdjust}
            disabled={adjust.isPending}
            className="h-11 rounded-xl items-center justify-center"
            style={{ backgroundColor: "#6366f1" }}
          >
            <Text className="text-white font-semibold">{adjust.isPending ? "Saving…" : "Apply"}</Text>
          </TouchableOpacity>
        </View>

        {/* Movement history */}
        <Text className="text-sm font-semibold text-foreground mb-3">Recent Movements</Text>
        {movements.length === 0 ? (
          <Text className="text-muted-foreground text-sm text-center py-6">No movements recorded.</Text>
        ) : (
          movements.slice(0, 20).map((m) => (
            <View key={m.id} className="flex-row items-center justify-between py-3 border-b border-border/30">
              <View>
                <Text className="text-sm text-foreground capitalize">{m.movementType.replace("_", " ")}</Text>
                <Text className="text-xs text-muted-foreground">{new Date(m.createdAt).toLocaleString("en-IN")}</Text>
                {m.note && <Text className="text-xs text-muted-foreground">{m.note}</Text>}
              </View>
              <Text className={`text-sm font-semibold tabular-nums ${m.movementType === "out" ? "text-red-600" : "text-green-600"}`}>
                {m.movementType === "out" ? "-" : "+"}{Number(m.qty).toLocaleString("en-IN")}
              </Text>
            </View>
          ))
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

