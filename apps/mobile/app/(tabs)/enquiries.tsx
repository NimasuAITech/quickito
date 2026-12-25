import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  TextInput,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useState } from "react";
import {
  useEnquiries,
  type Enquiry,
  type EnquiryStatus,
} from "@nimasu/qk-api-client";
import { Search, FileSearch } from "lucide-react-native";

const STATUS_CONFIG: Record<
  EnquiryStatus,
  { label: string; bg: string; text: string }
> = {
  new: {
    label: "New",
    bg: "bg-sky-100 dark:bg-sky-500/15",
    text: "text-sky-700 dark:text-sky-400",
  },
  in_progress: {
    label: "In progress",
    bg: "bg-amber-100 dark:bg-amber-500/15",
    text: "text-amber-700 dark:text-amber-400",
  },
  quoted: {
    label: "Quoted",
    bg: "bg-indigo-100 dark:bg-indigo-500/15",
    text: "text-indigo-700 dark:text-indigo-400",
  },
  won: {
    label: "Won",
    bg: "bg-emerald-100 dark:bg-emerald-500/15",
    text: "text-emerald-700 dark:text-emerald-400",
  },
  lost: {
    label: "Lost",
    bg: "bg-red-100 dark:bg-red-500/15",
    text: "text-red-700 dark:text-red-400",
  },
};

const FILTERS: Array<{ key: "all" | EnquiryStatus; label: string }> = [
  { key: "all", label: "All" },
  { key: "new", label: "New" },
  { key: "in_progress", label: "In progress" },
  { key: "quoted", label: "Quoted" },
  { key: "won", label: "Won" },
];

export default function EnquiriesScreen() {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<"all" | EnquiryStatus>("all");
  const { data, isLoading } = useEnquiries(
    filter === "all" ? undefined : { status: filter },
  );

  const enquiries = (data?.data ?? []).filter(
    (e: Enquiry) =>
      e.subject.toLowerCase().includes(query.toLowerCase()) ||
      e.enquiryNo.toLowerCase().includes(query.toLowerCase()),
  );

  return (
    <SafeAreaView className="flex-1 bg-background">
      <View className="px-5 pt-6 pb-3">
        <Text className="text-2xl font-bold text-foreground mb-4">
          Enquiries
        </Text>
        <View className="flex-row items-center bg-muted rounded-xl px-4 h-11">
          <Search size={16} color="#94a3b8" />
          <TextInput
            className="flex-1 ml-3 text-foreground text-sm"
            placeholder="Search enquiries..."
            placeholderTextColor="#94a3b8"
            value={query}
            onChangeText={setQuery}
          />
        </View>
      </View>

      <View className="flex-row px-5 mb-2" style={{ flexWrap: "wrap", gap: 8 }}>
        {FILTERS.map((f) => (
          <TouchableOpacity
            key={f.key}
            activeOpacity={0.7}
            className="rounded-full px-3 py-1.5"
            onPress={() => setFilter(f.key)}
            style={{
              backgroundColor: filter === f.key ? "#6366f1" : "#f1f5f9",
            }}
          >
            <Text
              className="text-xs font-medium"
              style={{ color: filter === f.key ? "#fff" : "#334155" }}
            >
              {f.label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {isLoading ? (
        <View className="flex-1 items-center justify-center">
          <Text className="text-muted-foreground">Loading enquiries...</Text>
        </View>
      ) : (
        <FlatList
          data={enquiries}
          keyExtractor={(item) => item.id}
          contentContainerStyle={{ padding: 20, paddingTop: 8 }}
          ListEmptyComponent={
            <View className="items-center justify-center py-20">
              <FileSearch size={40} color="#cbd5e1" />
              <Text className="text-muted-foreground mt-3">
                No enquiries found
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
                      {item.enquiryNo}
                    </Text>
                    <Text
                      className="font-semibold text-foreground mt-0.5"
                      numberOfLines={2}
                    >
                      {item.subject}
                    </Text>
                    <Text
                      className="text-sm text-muted-foreground mt-1"
                      numberOfLines={1}
                    >
                      {item.party?.name ?? item.contactName ?? "—"}
                    </Text>
                  </View>
                  <View className={`px-2.5 py-1 rounded-full ${cfg.bg}`}>
                    <Text className={`text-xs font-medium ${cfg.text}`}>
                      {cfg.label}
                    </Text>
                  </View>
                </View>
                {item.nextFollowUpAt && (
                  <View className="mt-3 pt-3 border-t border-border/50">
                    <Text className="text-xs text-muted-foreground">
                      Next follow-up{" "}
                      {new Date(item.nextFollowUpAt).toLocaleDateString(
                        "en-US",
                        {
                          month: "short",
                          day: "numeric",
                        },
                      )}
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

