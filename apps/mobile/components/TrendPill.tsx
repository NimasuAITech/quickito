import { View, Text } from "react-native";
import { ArrowUp, ArrowDown } from "lucide-react-native";

interface TrendPillProps {
  value: number;
  suffix?: string;
}

export function TrendPill({ value, suffix = "%" }: TrendPillProps) {
  const up = value >= 0;
  const Icon = up ? ArrowUp : ArrowDown;
  return (
    <View
      className="flex-row items-center rounded-full px-2 py-0.5"
      style={{ backgroundColor: up ? "#d1fae5" : "#ffe4e6" }}
    >
      <Icon size={11} color={up ? "#047857" : "#be123c"} />
      <Text className="text-[11px] font-semibold ml-0.5" style={{ color: up ? "#047857" : "#be123c" }}>
        {up ? "+" : ""}
        {value}
        {suffix}
      </Text>
    </View>
  );
}

