import { View, Text, FlatList, TouchableOpacity } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useState } from "react";
import { useRouter } from "expo-router";
import { useInvoices, type Invoice, type InvoiceStatus } from "@nimasu/qk-api-client";
import { Receipt, CheckCircle2 } from "lucide-react-native";

const STATUS_BADGE: Record<InvoiceStatus, { bg: string; text: string; label: string }> = {
  draft:     { bg: "#f1f5f9", text: "#475569", label: "Draft" },
  finalised: { bg: "#d1fae5", text: "#065f46", label: "Finalised" },
  cancelled: { bg: "#fee2e2", text: "#b91c1c", label: "Cancelled" },
};

const FILTERS: Array<{ key: "all" | InvoiceStatus; label: string }> = [
  { key: "all", label: "All" },
  { key: "draft", label: "Draft" },
  { key: "finalised", label: "Finalised" },
];

export default function BillingScreen() {
  const router = useRouter();
  const [filter, setFilter] = useState<"all" | InvoiceStatus>("all");
  const { data, isLoading } = useInvoices(filter === "all" ? undefined : { status: filter });

  const invoices = data?.data ?? [];

  return (
    <SafeAreaView className="flex-1 bg-background">
      <View className="px-5 pt-6 pb-3">
        <Text className="text-2xl font-bold text-foreground mb-4">Invoices</Text>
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
        data={invoices as Invoice[]}
        keyExtractor={(i) => i.id}
        contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 24 }}
        ListEmptyComponent={
          <Text className="text-muted-foreground text-sm text-center py-8">
            {isLoading ? "Loading…" : "No invoices found."}
          </Text>
        }
        renderItem={({ item: inv }) => {
          const badge = STATUS_BADGE[inv.status] ?? STATUS_BADGE.draft;
          const outstanding = Math.max(0, Number(inv.grandTotal) - Number(inv.amountPaid));
          return (
            <TouchableOpacity
              className="bg-card border border-border/50 rounded-2xl p-4 mb-3"
              activeOpacity={0.7}
              onPress={() => router.push(`/billing/${inv.id}` as any)}
            >
              <View className="flex-row items-start justify-between mb-2">
                <View className="flex-row items-center gap-2">
                  <Receipt size={16} color="#6366f1" />
                  <Text className="font-mono text-xs text-muted-foreground">{inv.invoiceNo}</Text>
                </View>
                <View className="flex-row items-center gap-1.5">
                  {inv.irn && <CheckCircle2 size={13} color="#2563eb" />}
                  <View className="px-2 py-0.5 rounded-full" style={{ backgroundColor: badge.bg }}>
                    <Text style={{ color: badge.text, fontSize: 11, fontWeight: "600" }}>{badge.label}</Text>
                  </View>
                </View>
              </View>
              <Text className="font-semibold text-foreground" numberOfLines={1}>{inv.party?.name ?? "—"}</Text>
              <View className="flex-row justify-between mt-1">
                <Text className="text-xs text-muted-foreground">
                  {new Date(inv.invoiceDate).toLocaleDateString("en-IN")}
                  {inv.dueDate ? ` · due ${new Date(inv.dueDate).toLocaleDateString("en-IN")}` : ""}
                </Text>
                <Text className={`text-sm font-semibold tabular-nums ${outstanding > 0 && inv.status !== "cancelled" ? "text-amber-600" : "text-foreground"}`}>
                  ₹{Number(inv.grandTotal).toLocaleString("en-IN")}
                </Text>
              </View>
            </TouchableOpacity>
          );
        }}
      />
    </SafeAreaView>
  );
}

