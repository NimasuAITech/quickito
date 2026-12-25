import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { FileText, IndianRupee } from "lucide-react-native";
import {
  useQuotations,
  type Quotation,
  type QuotationStatus,
} from "@nimasu/qk-api-client";

const STATUS_CONFIG: Record<
  QuotationStatus,
  { label: string; bg: string; text: string }
> = {
  draft: {
    label: "Draft",
    bg: "bg-slate-100 dark:bg-slate-500/15",
    text: "text-slate-700 dark:text-slate-400",
  },
  sent: {
    label: "Sent",
    bg: "bg-sky-100 dark:bg-sky-500/15",
    text: "text-sky-700 dark:text-sky-400",
  },
  accepted: {
    label: "Accepted",
    bg: "bg-emerald-100 dark:bg-emerald-500/15",
    text: "text-emerald-700 dark:text-emerald-400",
  },
  rejected: {
    label: "Rejected",
    bg: "bg-red-100 dark:bg-red-500/15",
    text: "text-red-700 dark:text-red-400",
  },
  expired: {
    label: "Expired",
    bg: "bg-amber-100 dark:bg-amber-500/15",
    text: "text-amber-700 dark:text-amber-400",
  },
};

function fmtMoney(v: string | null): string {
  const n = Number(v ?? 0);
  if (!isFinite(n)) return "—";
  return n.toLocaleString("en-IN", { maximumFractionDigits: 0 });
}

export default function QuotationsScreen() {
  const { data, isLoading } = useQuotations();
  const quotations: Quotation[] = data?.data ?? [];
  const sentCount = quotations.filter((q) => q.status === "sent").length;

  return (
    <SafeAreaView className="flex-1 bg-background">
      <View className="px-5 pt-6 pb-3">
        <Text className="text-2xl font-bold text-foreground">Quotations</Text>
        <Text className="text-muted-foreground mt-1">
          {sentCount} awaiting response
        </Text>
      </View>

      {isLoading ? (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator />
        </View>
      ) : (
        <FlatList
          data={quotations}
          keyExtractor={(item) => item.id}
          contentContainerStyle={{ padding: 20, paddingTop: 8 }}
          ListEmptyComponent={
            <View className="items-center justify-center py-20">
              <FileText size={40} color="#cbd5e1" />
              <Text className="text-muted-foreground mt-3">
                No quotations yet
              </Text>
            </View>
          }
          renderItem={({ item }) => {
            const cfg = STATUS_CONFIG[item.status];
            return (
              <TouchableOpacity
                className="bg-card border border-border/50 rounded-2xl p-5 mb-3"
                activeOpacity={0.7}
                style={{
                  shadowColor: "#000",
                  shadowOpacity: 0.05,
                  shadowRadius: 6,
                  shadowOffset: { width: 0, height: 2 },
                  elevation: 1,
                }}
              >
                <View className="flex-row items-start justify-between">
                  <View className="flex-1 mr-3">
                    <Text className="text-xs text-muted-foreground">
                      {item.quotationNo}
                      {item.version > 1 ? ` · v${item.version}` : ""}
                    </Text>
                    <Text
                      className="font-semibold text-foreground mt-0.5"
                      numberOfLines={1}
                    >
                      {item.party?.name ?? "—"}
                    </Text>
                    <View className="flex-row items-center mt-1">
                      <IndianRupee size={12} color="#94a3b8" />
                      <Text className="text-sm text-muted-foreground ml-0.5">
                        {fmtMoney(item.grandTotal)}
                      </Text>
                    </View>
                  </View>
                  <View className={`px-2.5 py-1 rounded-full ${cfg.bg}`}>
                    <Text className={`text-xs font-medium ${cfg.text}`}>
                      {cfg.label}
                    </Text>
                  </View>
                </View>
                {item.validTill && (
                  <View className="mt-3 pt-3 border-t border-border/50">
                    <Text className="text-xs text-muted-foreground">
                      Valid till{" "}
                      {new Date(item.validTill).toLocaleDateString("en-US", {
                        month: "short",
                        day: "numeric",
                        year: "numeric",
                      })}
                    </Text>
                  </View>
                )}
              </TouchableOpacity>
            );
          }}
        />
      )}
    </SafeAreaView>
  );
}

