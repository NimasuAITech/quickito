import { View, Text, TouchableOpacity } from "react-native";
import type { ReactNode } from "react";
import { ChevronRight } from "lucide-react-native";

interface SectionHeaderProps {
  title: string;
  actionLabel?: string;
  onAction?: () => void;
  right?: ReactNode;
}

export function SectionHeader({ title, actionLabel, onAction, right }: SectionHeaderProps) {
  return (
    <View className="flex-row items-center justify-between mb-3">
      <Text className="text-lg font-semibold text-foreground">{title}</Text>
      {right}
      {actionLabel ? (
        <TouchableOpacity onPress={onAction} activeOpacity={0.7} className="flex-row items-center">
          <Text className="text-sm font-medium text-primary">{actionLabel}</Text>
          <ChevronRight size={16} color="#6366f1" />
        </TouchableOpacity>
      ) : null}
    </View>
  );
}

