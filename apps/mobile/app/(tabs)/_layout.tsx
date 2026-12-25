import { Tabs } from "expo-router";
import { LayoutDashboard, FileSearch, FileText, BellRing, User, Package, ShoppingCart, ShoppingBag, Receipt } from "lucide-react-native";
import { View } from "react-native";

function TabBarIcon({
  Icon,
  color,
  focused,
}: {
  Icon: React.ComponentType<any>;
  color: string;
  focused: boolean;
}) {
  return (
    <View
      className="items-center justify-center rounded-xl px-3.5 py-1"
      style={focused ? { backgroundColor: "#eef2ff" } : undefined}
    >
      <Icon size={22} color={color} />
    </View>
  );
}

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: "#6366f1",
        tabBarInactiveTintColor: "#94a3b8",
        tabBarStyle: {
          borderTopWidth: 1,
          borderTopColor: "#e2e8f0",
          paddingBottom: 6,
          paddingTop: 6,
          height: 64,
        },
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: "500",
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: "Dashboard",
          tabBarIcon: ({ color, focused }) => (
            <TabBarIcon Icon={LayoutDashboard} color={color} focused={focused} />
          ),
        }}
      />
      <Tabs.Screen
        name="enquiries"
        options={{
          title: "Enquiries",
          tabBarIcon: ({ color, focused }) => (
            <TabBarIcon Icon={FileSearch} color={color} focused={focused} />
          ),
        }}
      />
      <Tabs.Screen
        name="quotations"
        options={{
          title: "Quotations",
          tabBarIcon: ({ color, focused }) => (
            <TabBarIcon Icon={FileText} color={color} focused={focused} />
          ),
        }}
      />
      <Tabs.Screen
        name="followups"
        options={{
          title: "Follow-ups",
          tabBarIcon: ({ color, focused }) => (
            <TabBarIcon Icon={BellRing} color={color} focused={focused} />
          ),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: "Profile",
          tabBarIcon: ({ color, focused }) => (
            <TabBarIcon Icon={User} color={color} focused={focused} />
          ),
        }}
      />
      <Tabs.Screen
        name="stock"
        options={{
          title: "Stock",
          tabBarIcon: ({ color, focused }) => (
            <TabBarIcon Icon={Package} color={color} focused={focused} />
          ),
        }}
      />
      <Tabs.Screen
        name="sales-orders"
        options={{
          title: "Orders",
          tabBarIcon: ({ color, focused }) => (
            <TabBarIcon Icon={ShoppingCart} color={color} focused={focused} />
          ),
        }}
      />
      <Tabs.Screen
        name="purchase"
        options={{
          title: "Purchase",
          tabBarIcon: ({ color, focused }) => (
            <TabBarIcon Icon={ShoppingBag} color={color} focused={focused} />
          ),
        }}
      />
      <Tabs.Screen
        name="billing"
        options={{
          title: "Billing",
          tabBarIcon: ({ color, focused }) => (
            <TabBarIcon Icon={Receipt} color={color} focused={focused} />
          ),
        }}
      />
    </Tabs>
  );
}

