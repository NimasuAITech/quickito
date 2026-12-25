import { View, Text, ScrollView, TouchableOpacity } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { useEnquiries, useQuotations, useFollowups } from "@nimasu/qk-api-client";
import { FileSearch, FileText, BellRing, TrendingUp, Factory } from "lucide-react-native";
import { StatCard } from "../../components/StatCard";
import { SectionHeader } from "../../components/SectionHeader";
import { MiniChart } from "../../components/MiniChart";

export default function DashboardScreen() {
  const router = useRouter();
  const { data: enquiriesData } = useEnquiries();
  const { data: quotationsData } = useQuotations();
  const { data: overdueData } = useFollowups({ bucket: "overdue" });
  const { data: todayData } = useFollowups({ bucket: "today" });

  const enquiries = enquiriesData?.data ?? [];
  const quotations = quotationsData?.data ?? [];
  const overdue = overdueData?.data ?? [];
  const today = todayData?.data ?? [];

  const openEnquiries = enquiries.filter((e) => e.status === "new" || e.status === "in_progress").length;
  const sentQuotations = quotations.filter((q) => q.status === "sent").length;
  const accepted = quotations.filter((q) => q.status === "accepted").length;

  // Simple weekly-ish trend from enquiry status distribution.
  const chartData = [
    enquiries.filter((e) => e.status === "new").length,
    enquiries.filter((e) => e.status === "in_progress").length,
    enquiries.filter((e) => e.status === "quoted").length,
    enquiries.filter((e) => e.status === "won").length,
    Math.max(1, accepted),
  ];

  return (
    <SafeAreaView className="flex-1 bg-background">
      <ScrollView
        className="flex-1"
        contentContainerStyle={{ paddingBottom: 24 }}
        showsVerticalScrollIndicator={false}
      >
        <View className="px-5 pt-6 pb-4">
          <Text className="text-2xl font-bold text-foreground">Good morning 👋</Text>
          <Text className="text-muted-foreground mt-1">Here's what's on the shop floor today</Text>
        </View>

        {/* Promo banner */}
        <View className="mx-5 mb-6 rounded-2xl overflow-hidden">
          <View className="p-5" style={{ backgroundColor: "#6366f1" }}>
            <View className="flex-row items-center mb-1">
              <Factory size={16} color="#fff" />
              <Text className="text-white/90 text-xs font-medium ml-1.5">QUICKITO</Text>
            </View>
            <Text className="text-white text-lg font-bold" numberOfLines={2}>
              {openEnquiries} open enquiries · {sentQuotations} quotes out
            </Text>
            <Text className="text-white/80 text-sm mt-1">
              {overdue.length > 0
                ? `${overdue.length} follow-up${overdue.length === 1 ? "" : "s"} overdue`
                : "All follow-ups on track"}
            </Text>
          </View>
        </View>

        {/* Stats row */}
        <View className="flex-row px-3.5 mb-6">
          <StatCard icon={FileSearch} label="Enquiries" value={String(openEnquiries)} accent="indigo" />
          <StatCard icon={FileText} label="Quotes sent" value={String(sentQuotations)} accent="sky" />
          <StatCard icon={BellRing} label="Due today" value={String(today.length)} accent="amber" />
        </View>

        {/* Recent enquiries */}
        <View className="px-5 mb-6">
          <SectionHeader
            title="Recent enquiries"
            actionLabel="See all"
            onAction={() => router.push("/(tabs)/enquiries")}
          />
          {enquiries.slice(0, 3).map((e) => (
            <TouchableOpacity
              key={e.id}
              className="bg-card border border-border/50 rounded-2xl p-4 mb-3"
              activeOpacity={0.7}
              onPress={() => router.push("/(tabs)/enquiries")}
            >
              <View className="flex-row items-center justify-between">
                <Text className="font-semibold text-foreground flex-1" numberOfLines={1}>
                  {e.subject}
                </Text>
                <Text className="text-xs text-muted-foreground">{e.enquiryNo}</Text>
              </View>
              <Text className="text-xs text-muted-foreground mt-1" numberOfLines={1}>
                {e.party?.name ?? e.contactName ?? "—"} · {e.status.replace("_", " ")}
              </Text>
            </TouchableOpacity>
          ))}
          {enquiries.length === 0 && (
            <Text className="text-muted-foreground text-sm">No enquiries yet.</Text>
          )}
        </View>

        {/* Pipeline sparkline */}
        <View className="mx-5 rounded-2xl bg-card border border-border/50 p-5">
          <View className="flex-row items-center mb-3">
            <View className="w-9 h-9 rounded-xl items-center justify-center mr-2" style={{ backgroundColor: "#eef2ff" }}>
              <TrendingUp size={18} color="#6366f1" />
            </View>
            <View>
              <Text className="text-foreground font-semibold">Enquiry pipeline</Text>
              <Text className="text-muted-foreground text-xs">New · In progress · Quoted · Won</Text>
            </View>
          </View>
          <MiniChart data={chartData} color="#6366f1" height={72} />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

