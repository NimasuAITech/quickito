import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useState } from "react";
import { signInWithPassword } from "../../lib/auth";
import { useAuth } from "../../lib/auth-context";

export default function SignInScreen() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [tenantSlug, setTenantSlug] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { setAuthed } = useAuth();

  async function handleSignIn() {
    if (!email || !password || !tenantSlug) return;
    setError(null);
    setIsLoading(true);
    try {
      await signInWithPassword({
        email: email.trim(),
        password,
        tenantSlug: tenantSlug.trim(),
      });
      setAuthed(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Sign in failed");
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <SafeAreaView className="flex-1 bg-background">
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        className="flex-1"
      >
        <ScrollView
          contentContainerStyle={{ flexGrow: 1 }}
          keyboardShouldPersistTaps="handled"
        >
          <View className="flex-1 px-6 justify-center">
            <View className="mb-10">
              <View className="w-12 h-12 rounded-2xl bg-primary items-center justify-center mb-4">
                <Text className="text-white font-bold text-lg">Q</Text>
              </View>
              <Text className="text-3xl font-bold text-foreground">
                Welcome back
              </Text>
              <Text className="text-muted-foreground mt-2">
                Sign in to your factory workspace
              </Text>
            </View>

            <View className="gap-4">
              <View>
                <Text className="text-sm font-medium text-foreground mb-1.5">
                  Factory / Workspace
                </Text>
                <TextInput
                  className="h-12 rounded-xl border border-border bg-muted px-4 text-foreground"
                  placeholder="acme-mfg"
                  placeholderTextColor="#94a3b8"
                  value={tenantSlug}
                  onChangeText={setTenantSlug}
                  autoCapitalize="none"
                  autoCorrect={false}
                />
              </View>

              <View>
                <Text className="text-sm font-medium text-foreground mb-1.5">
                  Email
                </Text>
                <TextInput
                  className="h-12 rounded-xl border border-border bg-muted px-4 text-foreground"
                  placeholder="you@acme.mfg"
                  placeholderTextColor="#94a3b8"
                  value={email}
                  onChangeText={setEmail}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  autoCorrect={false}
                />
              </View>

              <View>
                <Text className="text-sm font-medium text-foreground mb-1.5">
                  Password
                </Text>
                <TextInput
                  className="h-12 rounded-xl border border-border bg-muted px-4 text-foreground"
                  placeholder="••••••••"
                  placeholderTextColor="#94a3b8"
                  value={password}
                  onChangeText={setPassword}
                  secureTextEntry
                />
              </View>

              <TouchableOpacity
                className={`h-12 rounded-xl items-center justify-center mt-2 ${
                  isLoading ? "bg-primary/60" : "bg-primary"
                }`}
                onPress={handleSignIn}
                disabled={isLoading}
                activeOpacity={0.8}
              >
                <Text className="text-white font-semibold text-base">
                  {isLoading ? "Signing in..." : "Sign in"}
                </Text>
              </TouchableOpacity>

              {error ? (
                <Text className="text-red-500 text-sm text-center mt-1">
                  {error}
                </Text>
              ) : null}
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

