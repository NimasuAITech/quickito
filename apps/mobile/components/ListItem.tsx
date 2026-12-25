import { View, Text, TouchableOpacity } from "react-native";
import type { ComponentType, ReactNode } from "react";

interface ListItemProps {
  icon?: ComponentType<any>;
  iconColor?: string;
  iconBg?: string;
  leading?: ReactNode;
  title: string;
  subtitle?: string;
  value?: string;
  valueColor?: string;
  onPress?: () => void;
}

export function ListItem({
  icon: Icon,
  iconColor = "#6366f1",
  iconBg = "#eef2ff",
  leading,
  title,
  subtitle,
  value,
  valueColor,
  onPress,
}: ListItemProps) {
  const Wrapper: any = onPress ? TouchableOpacity : View;
  return (
    <Wrapper
      {...(onPress ? { onPress, activeOpacity: 0.7 } : {})}
      className="flex-row items-center bg-card border border-border/50 rounded-2xl p-4 mb-3"
    >
      {leading}
      {!leading && Icon ? (
        <View className="w-10 h-10 rounded-xl items-center justify-center mr-3" style={{ backgroundColor: iconBg }}>
          <Icon size={20} color={iconColor} />
        </View>
      ) : null}
      <View className="flex-1">
        <Text className="font-semibold text-foreground" numberOfLines={1}>{title}</Text>
        {subtitle ? (
          <Text className="text-xs text-muted-foreground mt-0.5" numberOfLines={1}>{subtitle}</Text>
        ) : null}
      </View>
      {value ? (
        <Text className="text-sm font-semibold" style={valueColor ? { color: valueColor } : undefined}>{value}</Text>
      ) : null}
    </Wrapper>
  );
}

