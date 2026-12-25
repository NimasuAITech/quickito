import { View, Text } from "react-native";
import type { ComponentType } from "react";
import { TrendPill } from "./TrendPill";

export const ACCENTS = {
  indigo: { fg: "#6366f1", bg: "#eef2ff" },
  emerald: { fg: "#10b981", bg: "#ecfdf5" },
  sky: { fg: "#0ea5e9", bg: "#e0f2fe" },
  amber: { fg: "#f59e0b", bg: "#fffbeb" },
  pink: { fg: "#ec4899", bg: "#fce7f3" },
  violet: { fg: "#8b5cf6", bg: "#f5f3ff" },
} as const;

export type Accent = keyof typeof ACCENTS;

interface StatCardProps {
  icon: ComponentType<any>;
  label: string;
  value: string;
  accent?: Accent;
  trend?: number;
}

export function StatCard({ icon: Icon, label, value, accent = "indigo", trend }: StatCardProps) {
  const a = ACCENTS[accent];
  return (
    <View className="flex-1 rounded-2xl bg-card border border-border/50 p-4 mx-1.5" style={{ shadowColor: "#000", shadowOpacity: 0.05, shadowRadius: 6, shadowOffset: { width: 0, height: 2 }, elevation: 1 }}>
      <View className="flex-row items-start justify-between">
        <View className="w-10 h-10 rounded-xl items-center justify-center" style={{ backgroundColor: a.bg }}>
          <Icon size={20} color={a.fg} />
        </View>
        {typeof trend === "number" ? <TrendPill value={trend} /> : null}
      </View>
      <Text className="text-2xl font-bold text-foreground mt-3">{value}</Text>
      <Text className="text-xs text-muted-foreground mt-0.5">{label}</Text>
    </View>
  );
}

