import { View, Text, TouchableOpacity, ScrollView, Alert } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import {
  User,
  FileSearch,
  Bell,
  HelpCircle,
  LogOut,
  ChevronRight,
} from "lucide-react-native";
import { getCurrentUser, signOut } from "../../lib/auth";
import { useAuth } from "../../lib/auth-context";

interface MenuItemProps {
  icon: React.ComponentType<any>;
  label: string;
  onPress: () => void;
  destructive?: boolean;
}

function MenuItem({ icon: Icon, label, onPress, destructive }: MenuItemProps) {
  return (
    <TouchableOpacity
      className="flex-row items-center px-5 py-4 border-b border-border/50"
      onPress={onPress}
      activeOpacity={0.7}
    >
      <View
        className={`w-9 h-9 rounded-xl items-center justify-center mr-4 ${
          destructive ? "bg-red-100 dark:bg-red-500/15" : "bg-secondary"
        }`}
      >
        <Icon size={18} color={destructive ? "#ef4444" : "#6366f1"} />
      </View>
      <Text
        className={`flex-1 font-medium ${
          destructive ? "text-destructive" : "text-foreground"
        }`}
      >
        {label}
      </Text>
      {!destructive && <ChevronRight size={16} color="#94a3b8" />}
    </TouchableOpacity>
  );
}

export default function ProfileScreen() {
  const { setAuthed } = useAuth();
  const { data: user } = useQuery({
    queryKey: ["current-user"],
    queryFn: getCurrentUser,
  });

  function handleSignOut() {
    Alert.alert("Sign out", "Are you sure you want to sign out?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Sign out",
        style: "destructive",
        onPress: async () => {
          await signOut();
          setAuthed(false);
        },
      },
    ]);
  }

  return (
    <SafeAreaView className="flex-1 bg-background">
      <ScrollView>
        <View className="px-5 pt-6 pb-8 items-center">
          <View className="w-20 h-20 rounded-full bg-primary/10 dark:bg-primary/20 items-center justify-center mb-3">
            <User size={36} color="#6366f1" />
          </View>
          <Text className="text-xl font-bold text-foreground">
            {user?.name ?? "—"}
          </Text>
          <Text className="text-muted-foreground mt-1">
            {user?.email ?? ""}
          </Text>
        </View>

        <View className="bg-card border-y border-border/50">
          <MenuItem icon={User} label="My profile" onPress={() => {}} />
          <MenuItem
            icon={FileSearch}
            label="My enquiries"
            onPress={() => router.push("/(tabs)/enquiries")}
          />
          <MenuItem icon={Bell} label="Notifications" onPress={() => {}} />
          <MenuItem
            icon={HelpCircle}
            label="Help & support"
            onPress={() => {}}
          />
          <MenuItem
            icon={LogOut}
            label="Sign out"
            onPress={handleSignOut}
            destructive
          />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

