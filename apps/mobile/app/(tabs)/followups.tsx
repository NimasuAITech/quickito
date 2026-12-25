import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useState } from "react";
import { BellRing, CheckCircle2 } from "lucide-react-native";
import {
  useFollowups,
  useCompleteFollowup,
  type Followup,
  type FollowupBucket,
} from "@nimasu/qk-api-client";

const BUCKETS: Array<{ key: FollowupBucket; label: string; color: string }> = [
  { key: "overdue", label: "Overdue", color: "#ef4444" },
  { key: "today", label: "Today", color: "#f59e0b" },
  { key: "upcoming", label: "Upcoming", color: "#6366f1" },
  { key: "done", label: "Done", color: "#10b981" },
];

export default function FollowupsScreen() {
  const [bucket, setBucket] = useState<FollowupBucket>("today");
  const { data, isLoading } = useFollowups({ bucket });
  const complete = useCompleteFollowup();
  const items: Followup[] = data?.data ?? [];

  return (
    <SafeAreaView className="flex-1 bg-background">
      <View className="px-5 pt-6 pb-3">
        <Text className="text-2xl font-bold text-foreground">Follow-ups</Text>
      </View>

      <View className="flex-row px-5 mb-2" style={{ flexWrap: "wrap", gap: 8 }}>
        {BUCKETS.map((b) => (
          <TouchableOpacity
            key={b.key}
            activeOpacity={0.7}
            className="rounded-full px-3 py-1.5"
            onPress={() => setBucket(b.key)}
            style={{
              backgroundColor: bucket === b.key ? b.color : "#f1f5f9",
            }}
          >
            <Text
              className="text-xs font-medium"
              style={{ color: bucket === b.key ? "#fff" : "#334155" }}
            >
              {b.label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {isLoading ? (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator />
        </View>
      ) : (
        <FlatList
          data={items}
          keyExtractor={(item) => item.id}
          contentContainerStyle={{ padding: 20, paddingTop: 8 }}
          ListEmptyComponent={
            <View className="items-center justify-center py-20">
              <BellRing size={40} color="#cbd5e1" />
              <Text className="text-muted-foreground mt-3">
                Nothing here — go build a factory 🏭
              </Text>
            </View>
          }
          renderItem={({ item }) => {
            const done = !!item.doneAt;
            return (
              <View
                className="bg-card border border-border/50 rounded-2xl p-5 mb-3"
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
                    {item.enquiry ? (
                      <Text className="text-xs text-muted-foreground">
                        {item.enquiry.enquiryNo} · {item.enquiry.subject}
                      </Text>
                    ) : null}
                    <Text
                      className="font-medium text-foreground mt-1"
                      numberOfLines={3}
                    >
                      {item.note}
                    </Text>
                    {item.dueAt && (
                      <Text className="text-xs text-muted-foreground mt-2">
                        Due{" "}
                        {new Date(item.dueAt).toLocaleString("en-US", {
                          month: "short",
                          day: "numeric",
                          hour: "numeric",
                          minute: "2-digit",
                        })}
                      </Text>
                    )}
                  </View>
                  {!done && (
                    <TouchableOpacity
                      className="w-10 h-10 rounded-full items-center justify-center"
                      style={{ backgroundColor: "#ecfdf5" }}
                      onPress={() => complete.mutate(item.id)}
                      disabled={complete.isPending}
                      activeOpacity={0.7}
                    >
                      <CheckCircle2 size={20} color="#10b981" />
                    </TouchableOpacity>
                  )}
                </View>
              </View>
            );
          }}
        />
      )}
    </SafeAreaView>
  );
}

