import { View, Text, FlatList, TouchableOpacity, TextInput } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useState } from "react";
import { useRouter } from "expo-router";
import { useSalesOrders, type SalesOrder, type SoStatus } from "@nimasu/qk-api-client";
import { Search, ShoppingCart } from "lucide-react-native";

const STATUS_BADGE: Record<SoStatus, { bg: string; text: string; label: string }> = {
  draft:         { bg: "#f1f5f9", text: "#475569", label: "Draft" },
  confirmed:     { bg: "#dbeafe", text: "#1d4ed8", label: "Confirmed" },
  in_production: { bg: "#fef3c7", text: "#b45309", label: "In Production" },
  ready:         { bg: "#d1fae5", text: "#065f46", label: "Ready" },
  dispatched:    { bg: "#ede9fe", text: "#6d28d9", label: "Dispatched" },
  cancelled:     { bg: "#fee2e2", text: "#b91c1c", label: "Cancelled" },
};

const FILTERS: Array<{ key: "all" | SoStatus; label: string }> = [
  { key: "all", label: "All" },
  { key: "confirmed", label: "Confirmed" },
  { key: "in_production", label: "In Prod" },
  { key: "ready", label: "Ready" },
  { key: "dispatched", label: "Dispatched" },
];

export default function SalesOrdersScreen() {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<"all" | SoStatus>("all");
  const { data, isLoading } = useSalesOrders(filter === "all" ? undefined : { status: filter });

  const orders = (data?.data ?? []).filter((o: SalesOrder) =>
    o.soNo.toLowerCase().includes(query.toLowerCase()) ||
    (o.party?.name ?? "").toLowerCase().includes(query.toLowerCase()),
  );

  return (
    <SafeAreaView className="flex-1 bg-background">
      <View className="px-5 pt-6 pb-3">
        <Text className="text-2xl font-bold text-foreground mb-4">Sales Orders</Text>
        <View className="flex-row items-center bg-muted rounded-xl px-4 h-11 mb-3">
          <Search size={16} color="#94a3b8" />
          <TextInput
            className="flex-1 ml-3 text-foreground text-sm"
            placeholder="Search orders..."
            placeholderTextColor="#94a3b8"
            value={query}
            onChangeText={setQuery}
          />
        </View>
        <View className="flex-row gap-2 flex-wrap">
          {FILTERS.map((f) => (
            <TouchableOpacity
              key={f.key}
              onPress={() => setFilter(f.key)}
              className="px-3 h-8 rounded-full items-center justify-center"
              style={{ backgroundColor: filter === f.key ? "#6366f1" : "#f1f5f9" }}
            >
              <Text style={{ color: filter === f.key ? "#fff" : "#64748b", fontSize: 13, fontWeight: "500" }}>
                {f.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      <FlatList
        data={orders}
        keyExtractor={(o) => o.id}
        contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 24 }}
        ListEmptyComponent={
          <Text className="text-muted-foreground text-sm text-center py-8">
            {isLoading ? "Loading…" : "No orders found."}
          </Text>
        }
        renderItem={({ item: o }) => {
          const badge = STATUS_BADGE[o.status as SoStatus] ?? STATUS_BADGE.draft;
          return (
            <TouchableOpacity
              className="bg-card border border-border/50 rounded-2xl p-4 mb-3"
              activeOpacity={0.7}
              onPress={() => router.push(`/sales-orders/${o.id}` as any)}
            >
              <View className="flex-row items-start justify-between mb-2">
                <View className="flex-row items-center gap-2">
                  <ShoppingCart size={16} color="#6366f1" />
                  <Text className="font-mono text-xs text-muted-foreground">{o.soNo}</Text>
                </View>
                <View className="px-2 py-0.5 rounded-full" style={{ backgroundColor: badge.bg }}>
                  <Text style={{ color: badge.text, fontSize: 11, fontWeight: "600" }}>{badge.label}</Text>
                </View>
              </View>
              <Text className="font-semibold text-foreground" numberOfLines={1}>{o.party?.name ?? "—"}</Text>
              <View className="flex-row justify-between mt-1">
                <Text className="text-xs text-muted-foreground">{new Date(o.orderDate).toLocaleDateString("en-IN")}</Text>
                <Text className="text-sm font-semibold tabular-nums text-foreground">
                  ₹{Number(o.grandTotal).toLocaleString("en-IN")}
                </Text>
              </View>
            </TouchableOpacity>
          );
        }}
      />
    </SafeAreaView>
  );
}

