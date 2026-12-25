import { View, Text, FlatList, TouchableOpacity } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useState } from "react";
import { useRouter } from "expo-router";
import { usePurchaseOrders, type PurchaseOrder, type PoStatus } from "@nimasu/qk-api-client";
import { ShoppingBag, CheckCircle2, Clock } from "lucide-react-native";

const STATUS_BADGE: Record<PoStatus, { bg: string; text: string; label: string }> = {
  draft:     { bg: "#f1f5f9", text: "#475569", label: "Draft" },
  pending:   { bg: "#fef3c7", text: "#b45309", label: "Pending Approval" },
  approved:  { bg: "#d1fae5", text: "#065f46", label: "Approved" },
  rejected:  { bg: "#fee2e2", text: "#b91c1c", label: "Rejected" },
  received:  { bg: "#dbeafe", text: "#1d4ed8", label: "Received" },
  cancelled: { bg: "#f3f4f6", text: "#6b7280", label: "Cancelled" },
};

const FILTERS: Array<{ key: "all" | PoStatus; label: string }> = [
  { key: "all", label: "All" },
  { key: "pending", label: "Pending" },
  { key: "approved", label: "Approved" },
  { key: "received", label: "Received" },
];

export default function PurchaseScreen() {
  const router = useRouter();
  const [filter, setFilter] = useState<"all" | PoStatus>("all");
  const { data, isLoading } = usePurchaseOrders(filter === "all" ? undefined : { status: filter });

  const orders = data?.data ?? [];

  return (
    <SafeAreaView className="flex-1 bg-background">
      <View className="px-5 pt-6 pb-3">
        <Text className="text-2xl font-bold text-foreground mb-4">Purchase Orders</Text>
        <View className="flex-row gap-2 flex-wrap mb-2">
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
        data={orders as PurchaseOrder[]}
        keyExtractor={(o) => o.id}
        contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 24 }}
        ListEmptyComponent={
          <Text className="text-muted-foreground text-sm text-center py-8">
            {isLoading ? "Loading…" : "No purchase orders found."}
          </Text>
        }
        renderItem={({ item: o }) => {
          const badge = STATUS_BADGE[o.status] ?? STATUS_BADGE.draft;
          const isPending = o.status === "pending";
          return (
            <TouchableOpacity
              className="bg-card border border-border/50 rounded-2xl p-4 mb-3"
              activeOpacity={0.7}
              onPress={() => router.push(`/purchase/${o.id}` as any)}
            >
              <View className="flex-row items-start justify-between mb-2">
                <View className="flex-row items-center gap-2">
                  {isPending ? <Clock size={16} color="#b45309" /> : <ShoppingBag size={16} color="#6366f1" />}
                  <Text className="font-mono text-xs text-muted-foreground">{o.poNo}</Text>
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

