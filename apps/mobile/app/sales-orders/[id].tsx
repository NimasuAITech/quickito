import { View, Text, ScrollView, TouchableOpacity } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useSalesOrder, useSoItems, type SoItem, type SoStatus } from "@nimasu/qk-api-client";
import { ShoppingCart, ArrowLeft, Truck } from "lucide-react-native";

const STATUS_LABEL: Record<string, string> = {
  draft: "Draft", confirmed: "Confirmed", in_production: "In Production",
  ready: "Ready to Ship", dispatched: "Dispatched", cancelled: "Cancelled",
};

const STATUS_COLOR: Record<string, { bg: string; text: string }> = {
  draft:         { bg: "#f1f5f9", text: "#475569" },
  confirmed:     { bg: "#dbeafe", text: "#1d4ed8" },
  in_production: { bg: "#fef3c7", text: "#b45309" },
  ready:         { bg: "#d1fae5", text: "#065f46" },
  dispatched:    { bg: "#ede9fe", text: "#6d28d9" },
  cancelled:     { bg: "#fee2e2", text: "#b91c1c" },
};

export default function SalesOrderDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { data: soData, isLoading } = useSalesOrder(id);
  const { data: itemsData } = useSoItems(id);

  const so = soData?.data;
  const items = itemsData?.data ?? [];

  if (isLoading || !so) {
    return (
      <SafeAreaView className="flex-1 bg-background items-center justify-center">
        <Text className="text-muted-foreground">Loading…</Text>
      </SafeAreaView>
    );
  }

  const badge = STATUS_COLOR[so.status as SoStatus] ?? { bg: "#f1f5f9", text: "#475569" };
  const fulfilledItems = (items as SoItem[]).filter((i) => Number(i.qtyFulfilled) >= Number(i.qty));
  const fulfilmentPct = items.length ? Math.round((fulfilledItems.length / items.length) * 100) : 0;

  return (
    <SafeAreaView className="flex-1 bg-background">
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 40 }}>
        <TouchableOpacity onPress={() => router.back()} className="flex-row items-center gap-1 mb-4">
          <ArrowLeft size={16} color="#6366f1" />
          <Text className="text-indigo-600 text-sm">Back</Text>
        </TouchableOpacity>

        {/* Header */}
        <View className="flex-row items-start justify-between mb-6">
          <View className="flex-row items-center gap-3 flex-1">
            <View className="w-12 h-12 rounded-2xl items-center justify-center" style={{ backgroundColor: "#eef2ff" }}>
              <ShoppingCart size={22} color="#6366f1" />
            </View>
            <View className="flex-1">
              <Text className="text-xl font-bold font-mono text-foreground">{so.soNo}</Text>
              <Text className="text-sm text-muted-foreground">{so.party?.name ?? "—"}</Text>
            </View>
          </View>
          <View className="px-2.5 py-1 rounded-full" style={{ backgroundColor: badge.bg }}>
            <Text style={{ color: badge.text, fontSize: 12, fontWeight: "600" }}>{STATUS_LABEL[so.status] ?? so.status}</Text>
          </View>
        </View>

        {/* Details */}
        <View className="bg-card border border-border/50 rounded-2xl p-4 mb-4">
          <View className="flex-row justify-between mb-2">
            <Text className="text-xs text-muted-foreground">Order Date</Text>
            <Text className="text-sm text-foreground">{new Date(so.orderDate).toLocaleDateString("en-IN")}</Text>
          </View>
          {so.expectedDelivery && (
            <View className="flex-row justify-between mb-2">
              <Text className="text-xs text-muted-foreground">Expected Delivery</Text>
              <View className="flex-row items-center gap-1">
                <Truck size={13} color="#6366f1" />
                <Text className="text-sm text-foreground">{new Date(so.expectedDelivery).toLocaleDateString("en-IN")}</Text>
              </View>
            </View>
          )}
          {items.length > 0 && (
            <View className="flex-row justify-between mb-2">
              <Text className="text-xs text-muted-foreground">Fulfilment</Text>
              <Text className="text-sm text-foreground tabular-nums">{fulfilledItems.length}/{items.length} items · {fulfilmentPct}%</Text>
            </View>
          )}
          <View className="flex-row justify-between border-t border-border/30 pt-3 mt-1">
            <Text className="text-sm font-semibold text-foreground">Grand Total</Text>
            <Text className="text-xl font-bold tabular-nums text-foreground">₹{Number(so.grandTotal).toLocaleString("en-IN")}</Text>
          </View>
        </View>

        {/* Items */}
        {items.length > 0 && (
          <View className="bg-card border border-border/50 rounded-2xl overflow-hidden">
            <View className="px-4 py-3 border-b border-border/30">
              <Text className="text-sm font-semibold text-foreground">Line Items</Text>
            </View>
            {(items as SoItem[]).map((item, i) => {
              const fulfilled = Number(item.qtyFulfilled) >= Number(item.qty);
              return (
                <View key={item.id} className={`px-4 py-3 ${i < items.length - 1 ? "border-b border-border/20" : ""}`}>
                  <View className="flex-row justify-between">
                    <Text className="flex-1 text-sm text-foreground" numberOfLines={2}>{item.description}</Text>
                    <Text className={`text-sm tabular-nums font-medium ml-3 ${fulfilled ? "text-green-600" : "text-foreground"}`}>
                      {Number(item.qtyFulfilled)}/{Number(item.qty)} {item.uom ?? ""}
                    </Text>
                  </View>
                  <Text className="text-xs text-muted-foreground mt-0.5">
                    ₹{Number(item.rate).toLocaleString("en-IN")} · ₹{Number(item.lineTotal).toLocaleString("en-IN")}
                  </Text>
                </View>
              );
            })}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

