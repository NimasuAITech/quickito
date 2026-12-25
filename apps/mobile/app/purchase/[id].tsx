import { View, Text, ScrollView, TouchableOpacity, Alert } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter } from "expo-router";
import { usePurchaseOrder, usePoItems, useSubmitPo, useDecidePo, type PoItem } from "@nimasu/qk-api-client";
import { ShoppingBag, ArrowLeft } from "lucide-react-native";

export default function PurchaseOrderDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { data: poData, isLoading } = usePurchaseOrder(id);
  const { data: itemsData } = usePoItems(id);
  const submitPo = useSubmitPo(id);
  const decidePo = useDecidePo(id);

  const po = poData?.data;
  const items = itemsData?.data ?? [];

  if (isLoading || !po) {
    return (
      <SafeAreaView className="flex-1 bg-background items-center justify-center">
        <Text className="text-muted-foreground">Loading…</Text>
      </SafeAreaView>
    );
  }

  const canSubmit = po.status === "draft" || po.status === "rejected";
  const canApprove = po.status === "pending";

  function handleDecision(decision: "approved" | "rejected") {
    Alert.alert(
      decision === "approved" ? "Approve PO?" : "Reject PO?",
      `${decision === "approved" ? "Approve" : "Reject"} ${po!.poNo}?`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: decision === "approved" ? "Approve" : "Reject",
          style: decision === "rejected" ? "destructive" : "default",
          onPress: () => decidePo.mutate({ decision }, {
            onSuccess: () => router.back(),
            onError: (e) => Alert.alert("Error", e.message),
          }),
        },
      ],
    );
  }

  return (
    <SafeAreaView className="flex-1 bg-background">
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 40 }}>
        <TouchableOpacity onPress={() => router.back()} className="flex-row items-center gap-1 mb-4">
          <ArrowLeft size={16} color="#6366f1" />
          <Text className="text-indigo-600 text-sm">Back</Text>
        </TouchableOpacity>

        <View className="flex-row items-center gap-3 mb-6">
          <View className="w-12 h-12 rounded-2xl items-center justify-center" style={{ backgroundColor: "#eef2ff" }}>
            <ShoppingBag size={22} color="#6366f1" />
          </View>
          <View className="flex-1">
            <Text className="text-xl font-bold font-mono text-foreground">{po.poNo}</Text>
            <Text className="text-sm text-muted-foreground">{po.party?.name ?? "—"} · {po.status.replace(/_/g, " ")}</Text>
          </View>
        </View>

        {/* Summary */}
        <View className="bg-card border border-border/50 rounded-2xl p-4 mb-4">
          <View className="flex-row justify-between mb-2">
            <Text className="text-xs text-muted-foreground">Order Date</Text>
            <Text className="text-sm text-foreground">{new Date(po.orderDate).toLocaleDateString("en-IN")}</Text>
          </View>
          {po.expectedDelivery && (
            <View className="flex-row justify-between mb-2">
              <Text className="text-xs text-muted-foreground">Expected Delivery</Text>
              <Text className="text-sm text-foreground">{new Date(po.expectedDelivery).toLocaleDateString("en-IN")}</Text>
            </View>
          )}
          <View className="flex-row justify-between border-t border-border/30 pt-3 mt-1">
            <Text className="text-sm font-semibold text-foreground">Grand Total</Text>
            <Text className="text-lg font-bold tabular-nums text-foreground">₹{Number(po.grandTotal).toLocaleString("en-IN")}</Text>
          </View>
        </View>

        {/* Items */}
        {items.length > 0 && (
          <View className="bg-card border border-border/50 rounded-2xl overflow-hidden mb-4">
            <View className="px-4 py-3 border-b border-border/30">
              <Text className="text-sm font-semibold text-foreground">Line Items</Text>
            </View>
            {(items as PoItem[]).map((item, i) => (
              <View key={item.id} className={`px-4 py-3 ${i < items.length - 1 ? "border-b border-border/20" : ""}`}>
                <View className="flex-row justify-between">
                  <Text className="flex-1 text-sm text-foreground" numberOfLines={2}>{item.description}</Text>
                  <Text className="text-sm tabular-nums font-medium text-foreground ml-3">₹{Number(item.lineTotal).toLocaleString("en-IN")}</Text>
                </View>
                <Text className="text-xs text-muted-foreground mt-0.5">
                  {Number(item.qty)} {item.uom ?? "units"} × ₹{Number(item.rate).toLocaleString("en-IN")}
                  {Number(item.qtyReceived) > 0 ? ` · ${Number(item.qtyReceived)} received` : ""}
                </Text>
              </View>
            ))}
          </View>
        )}

        {/* Actions */}
        {(canSubmit || canApprove) && (
          <View className="gap-2">
            {canSubmit && (
              <TouchableOpacity
                onPress={() => submitPo.mutate(undefined, {
                  onSuccess: () => router.back(),
                  onError: (e) => Alert.alert("Error", e.message),
                })}
                disabled={submitPo.isPending}
                className="h-12 rounded-xl items-center justify-center"
                style={{ backgroundColor: "#6366f1" }}
              >
                <Text className="text-white font-semibold">{submitPo.isPending ? "Submitting…" : "Submit for Approval"}</Text>
              </TouchableOpacity>
            )}
            {canApprove && (
              <View className="flex-row gap-2">
                <TouchableOpacity
                  onPress={() => handleDecision("approved")}
                  disabled={decidePo.isPending}
                  className="flex-1 h-12 rounded-xl items-center justify-center"
                  style={{ backgroundColor: "#d1fae5" }}
                >
                  <Text style={{ color: "#065f46", fontWeight: "600" }}>Approve</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => handleDecision("rejected")}
                  disabled={decidePo.isPending}
                  className="flex-1 h-12 rounded-xl items-center justify-center"
                  style={{ backgroundColor: "#fee2e2" }}
                >
                  <Text style={{ color: "#b91c1c", fontWeight: "600" }}>Reject</Text>
                </TouchableOpacity>
              </View>
            )}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

