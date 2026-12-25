import { View, Text, FlatList, TouchableOpacity, TextInput } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useState } from "react";
import { useRouter } from "expo-router";
import { useStock, type StockItem } from "@nimasu/qk-api-client";
import { Search, Package, AlertTriangle } from "lucide-react-native";

export default function StockScreen() {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const { data, isLoading } = useStock();

  const items = (data?.data ?? []).filter(
    (i: StockItem) =>
      i.itemName.toLowerCase().includes(query.toLowerCase()) ||
      i.itemCode.toLowerCase().includes(query.toLowerCase()),
  );

  return (
    <SafeAreaView className="flex-1 bg-background">
      <View className="px-5 pt-6 pb-3">
        <Text className="text-2xl font-bold text-foreground mb-4">Stock</Text>
        <View className="flex-row items-center bg-muted rounded-xl px-4 h-11 mb-2">
          <Search size={16} color="#94a3b8" />
          <TextInput
            className="flex-1 ml-3 text-foreground text-sm"
            placeholder="Search items..."
            placeholderTextColor="#94a3b8"
            value={query}
            onChangeText={setQuery}
          />
        </View>
      </View>

      <FlatList
        data={items}
        keyExtractor={(i) => i.id}
        contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 24 }}
        ListEmptyComponent={
          <Text className="text-muted-foreground text-sm text-center py-8">
            {isLoading ? "Loading…" : "No items found."}
          </Text>
        }
        renderItem={({ item }) => {
          const avail = Number(item.availableStock);
          const reorder = Number(item.reorderLevel ?? 0);
          const low = reorder > 0 && avail <= reorder;
          return (
            <TouchableOpacity
              className="bg-card border border-border/50 rounded-2xl p-4 mb-3"
              activeOpacity={0.7}
              onPress={() => router.push(`/stock/${item.id}` as any)}
            >
              <View className="flex-row items-start justify-between">
                <View className="flex-row items-center gap-2 flex-1">
                  <View className="w-8 h-8 rounded-lg items-center justify-center" style={{ backgroundColor: low ? "#fef9c3" : "#f0fdf4" }}>
                    {low ? <AlertTriangle size={16} color="#ca8a04" /> : <Package size={16} color="#16a34a" />}
                  </View>
                  <View className="flex-1">
                    <Text className="font-semibold text-foreground" numberOfLines={1}>{item.itemName}</Text>
                    <Text className="text-xs text-muted-foreground font-mono">{item.itemCode}</Text>
                  </View>
                </View>
                <View className="items-end">
                  <Text className="text-lg font-bold tabular-nums" style={{ color: low ? "#b45309" : "#166534" }}>
                    {Number(item.availableStock).toLocaleString("en-IN")}
                  </Text>
                  <Text className="text-xs text-muted-foreground">{item.uom ?? "units"}</Text>
                </View>
              </View>
              {low && (
                <Text className="text-xs text-amber-600 mt-2">Below reorder level ({reorder})</Text>
              )}
            </TouchableOpacity>
          );
        }}
      />
    </SafeAreaView>
  );
}

