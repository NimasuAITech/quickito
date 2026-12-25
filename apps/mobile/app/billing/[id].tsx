import { View, Text, ScrollView, TouchableOpacity, Alert } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useInvoice, useEinvoiceLog, useGenerateIrn, useGenerateEway, useCancelIrn, type InvoiceItem } from "@nimasu/qk-api-client";
import { Receipt, ArrowLeft, CheckCircle2, Truck } from "lucide-react-native";

const ACTION_LABEL: Record<string, string> = {
  generate_irn: "Generate IRN",
  cancel_irn: "Cancel IRN",
  generate_eway: "Generate E-way",
  cancel_eway: "Cancel E-way",
  get_einvoice: "Fetch E-invoice",
};

export default function InvoiceDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { data: invData, isLoading } = useInvoice(id);
  const { data: complianceData } = useEinvoiceLog(id);
  const genIrn = useGenerateIrn(id);
  const genEway = useGenerateEway(id);
  const cancelIrn = useCancelIrn(id);

  const invoiceData = invData?.data;
  const invoice = invoiceData?.invoice;
  const items = invoiceData?.items ?? [];
  const compLog = complianceData?.data?.log ?? [];
  const status = complianceData?.data?.status;

  if (isLoading || !invoice) {
    return (
      <SafeAreaView className="flex-1 bg-background items-center justify-center">
        <Text className="text-muted-foreground">Loading…</Text>
      </SafeAreaView>
    );
  }

  const outstanding = Math.max(0, Number(invoice.grandTotal) - Number(invoice.amountPaid));

  function handleGenIrn() {
    Alert.alert("Generate IRN?", `Generate IRN for ${invoice!.invoiceNo}?`, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Generate",
        onPress: () => genIrn.mutate(undefined, {
          onSuccess: () => Alert.alert("Success", "IRN generated successfully."),
          onError: (e) => Alert.alert("Error", e.message),
        }),
      },
    ]);
  }

  function handleGenEway() {
    genEway.mutate(undefined, {
      onSuccess: () => Alert.alert("Success", "E-way bill generated."),
      onError: (e) => Alert.alert("Error", e.message),
    });
  }

  function handleCancelIrn() {
    Alert.alert("Cancel IRN?", "This will cancel the IRN for this invoice.", [
      { text: "No", style: "cancel" },
      {
        text: "Cancel IRN", style: "destructive",
        onPress: () => cancelIrn.mutate({ cancelReason: "Cancelled from mobile" }, {
          onSuccess: () => Alert.alert("Cancelled", "IRN cancelled."),
          onError: (e) => Alert.alert("Error", e.message),
        }),
      },
    ]);
  }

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
              <Receipt size={22} color="#6366f1" />
            </View>
            <View className="flex-1">
              <Text className="text-xl font-bold font-mono text-foreground">{invoice.invoiceNo}</Text>
              <View className="flex-row items-center gap-2 mt-0.5">
                <View className="px-2 py-0.5 rounded-full" style={{
                  backgroundColor: invoice.status === "finalised" ? "#d1fae5" : invoice.status === "cancelled" ? "#fee2e2" : "#f1f5f9"
                }}>
                  <Text style={{ fontSize: 11, fontWeight: "600", color: invoice.status === "finalised" ? "#065f46" : invoice.status === "cancelled" ? "#b91c1c" : "#475569" }}>
                    {invoice.status}
                  </Text>
                </View>
                {invoice.irn && (
                  <View className="flex-row items-center gap-0.5">
                    <CheckCircle2 size={12} color="#2563eb" />
                    <Text className="text-xs text-blue-600 font-medium">IRN</Text>
                  </View>
                )}
                {invoice.ewayBillNo && (
                  <View className="flex-row items-center gap-0.5">
                    <Truck size={12} color="#7c3aed" />
                    <Text className="text-xs font-medium" style={{ color: "#7c3aed" }}>E-way</Text>
                  </View>
                )}
              </View>
            </View>
          </View>
        </View>

        {/* Details */}
        <View className="bg-card border border-border/50 rounded-2xl p-4 mb-4">
          <View className="flex-row justify-between mb-2">
            <Text className="text-xs text-muted-foreground">Invoice Date</Text>
            <Text className="text-sm text-foreground">{new Date(invoice.invoiceDate).toLocaleDateString("en-IN")}</Text>
          </View>
          {invoice.dueDate && (
            <View className="flex-row justify-between mb-2">
              <Text className="text-xs text-muted-foreground">Due Date</Text>
              <Text className="text-sm text-foreground">{new Date(invoice.dueDate).toLocaleDateString("en-IN")}</Text>
            </View>
          )}
          <View className="flex-row justify-between mb-2">
            <Text className="text-xs text-muted-foreground">Tax</Text>
            <Text className="text-sm tabular-nums text-foreground">₹{Number(invoice.taxTotal).toLocaleString("en-IN")}</Text>
          </View>
          <View className="flex-row justify-between mb-2">
            <Text className="text-sm font-semibold text-foreground">Grand Total</Text>
            <Text className="text-xl font-bold tabular-nums text-foreground">₹{Number(invoice.grandTotal).toLocaleString("en-IN")}</Text>
          </View>
          {outstanding > 0 && invoice.status !== "cancelled" && (
            <View className="flex-row justify-between border-t border-border/30 pt-2 mt-1">
              <Text className="text-xs text-muted-foreground">Outstanding</Text>
              <Text className="text-sm font-semibold tabular-nums text-amber-600">₹{outstanding.toLocaleString("en-IN")}</Text>
            </View>
          )}
        </View>

        {/* Compliance actions */}
        {invoice.status === "finalised" && (
          <View className="gap-2 mb-4">
            {!invoice.irn && (
              <TouchableOpacity
                onPress={handleGenIrn}
                disabled={genIrn.isPending}
                className="h-12 rounded-xl items-center justify-center"
                style={{ backgroundColor: "#2563eb" }}
              >
                <Text className="text-white font-semibold">{genIrn.isPending ? "Generating…" : "Generate IRN"}</Text>
              </TouchableOpacity>
            )}
            {invoice.irn && !invoice.ewayBillNo && (
              <TouchableOpacity
                onPress={handleGenEway}
                disabled={genEway.isPending}
                className="h-12 rounded-xl items-center justify-center"
                style={{ backgroundColor: "#7c3aed" }}
              >
                <Text className="text-white font-semibold">{genEway.isPending ? "Generating…" : "Generate E-way Bill"}</Text>
              </TouchableOpacity>
            )}
            {invoice.irn && (
              <TouchableOpacity
                onPress={handleCancelIrn}
                disabled={cancelIrn.isPending}
                className="h-12 rounded-xl border items-center justify-center"
                style={{ borderColor: "#fca5a5" }}
              >
                <Text className="font-semibold text-red-500">{cancelIrn.isPending ? "Cancelling…" : "Cancel IRN"}</Text>
              </TouchableOpacity>
            )}
          </View>
        )}

        {/* IRN info */}
        {status && (invoice.irn || invoice.ewayBillNo) && (
          <View className="bg-card border border-border/50 rounded-2xl p-4 mb-4">
            <Text className="text-sm font-semibold text-foreground mb-3">E-invoice Details</Text>
            {invoice.irn && (
              <View className="mb-2">
                <Text className="text-xs text-muted-foreground">IRN</Text>
                <Text className="text-xs font-mono text-foreground mt-0.5" numberOfLines={2}>{invoice.irn}</Text>
              </View>
            )}
            {status.ackNo && (
              <View className="mb-2">
                <Text className="text-xs text-muted-foreground">ACK No</Text>
                <Text className="text-xs font-mono text-foreground mt-0.5">{status.ackNo}</Text>
              </View>
            )}
            {invoice.ewayBillNo && (
              <View>
                <Text className="text-xs text-muted-foreground">E-way Bill No</Text>
                <Text className="text-xs font-mono text-foreground mt-0.5">{invoice.ewayBillNo}</Text>
              </View>
            )}
          </View>
        )}

        {/* Line items */}
        {items.length > 0 && (
          <View className="bg-card border border-border/50 rounded-2xl overflow-hidden mb-4">
            <View className="px-4 py-3 border-b border-border/30">
              <Text className="text-sm font-semibold text-foreground">Line Items</Text>
            </View>
            {(items as InvoiceItem[]).map((item, i) => (
              <View key={item.id} className={`px-4 py-3 ${i < items.length - 1 ? "border-b border-border/20" : ""}`}>
                <View className="flex-row justify-between">
                  <Text className="flex-1 text-sm text-foreground" numberOfLines={2}>{item.description}</Text>
                  <Text className="text-sm tabular-nums font-medium text-foreground ml-3">₹{Number(item.lineTotal).toLocaleString("en-IN")}</Text>
                </View>
                <Text className="text-xs text-muted-foreground mt-0.5">
                  {Number(item.qty)} {item.uom ?? ""} × ₹{Number(item.rate).toLocaleString("en-IN")} · {Number(item.taxRate)}% GST
                  {item.hsn ? ` · HSN ${item.hsn}` : ""}
                </Text>
              </View>
            ))}
          </View>
        )}

        {/* Compliance log */}
        {compLog.length > 0 && (
          <View className="bg-card border border-border/50 rounded-2xl overflow-hidden">
            <View className="px-4 py-3 border-b border-border/30">
              <Text className="text-sm font-semibold text-foreground">E-invoice Log</Text>
            </View>
            {compLog.map((entry, i) => (
              <View key={entry.id} className={`px-4 py-3 ${i < compLog.length - 1 ? "border-b border-border/20" : ""}`}>
                <View className="flex-row justify-between">
                  <Text className="text-sm text-foreground">{ACTION_LABEL[entry.action] ?? entry.action}</Text>
                  <View className="px-2 py-0.5 rounded-full" style={{
                    backgroundColor: entry.status === "success" ? "#d1fae5" : entry.status === "failed" ? "#fee2e2" : "#fef3c7"
                  }}>
                    <Text style={{ fontSize: 10, fontWeight: "600", color: entry.status === "success" ? "#065f46" : entry.status === "failed" ? "#b91c1c" : "#b45309" }}>
                      {entry.status}
                    </Text>
                  </View>
                </View>
                <Text className="text-xs text-muted-foreground mt-0.5">{new Date(entry.createdAt).toLocaleString("en-IN")}</Text>
                {entry.errorCode && (
                  <Text className="text-xs text-red-600 mt-0.5">{entry.errorCode}: {entry.errorMessage}</Text>
                )}
              </View>
            ))}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

