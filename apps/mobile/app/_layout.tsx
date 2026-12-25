import { Stack, useRouter, useSegments } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { useEffect, useState } from "react";
import { useFonts } from "expo-font";
import * as SplashScreen from "expo-splash-screen";
import { getToken, getTenantSlug } from "../lib/auth-store";
import { applyClientConfig } from "../lib/auth";
import { AuthContext } from "../lib/auth-context";
import "../global.css";

SplashScreen.preventAutoHideAsync();

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60 * 5,
      retry: 2,
    },
  },
});

export default function RootLayout() {
  const [loaded] = useFonts({});
  const [authed, setAuthed] = useState<boolean | null>(null);
  const router = useRouter();
  const segments = useSegments();

  // Restore session from secure store on cold start and configure the shared
  // api-client so every request carries the tenant slug + bearer token.
  useEffect(() => {
    (async () => {
      const [token, slug] = await Promise.all([getToken(), getTenantSlug()]);
      if (token && slug) {
        applyClientConfig(slug, token);
        setAuthed(true);
      } else {
        setAuthed(false);
      }
    })();
  }, []);

  useEffect(() => {
    if (loaded && authed !== null) {
      SplashScreen.hideAsync();
    }
  }, [loaded, authed]);

  useEffect(() => {
    if (authed === null) return;
    const inAuthGroup = segments[0] === "(auth)";
    if (!authed && !inAuthGroup) {
      router.replace("/(auth)/sign-in");
    } else if (authed && inAuthGroup) {
      router.replace("/(tabs)");
    }
  }, [authed, segments, router]);

  if (!loaded || authed === null) return null;

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <QueryClientProvider client={queryClient}>
          <AuthContext.Provider value={{ authed: authed === true, setAuthed }}>
            <StatusBar style="auto" />
            <Stack screenOptions={{ headerShown: false }}>
              <Stack.Screen name="(auth)" />
              <Stack.Screen name="(tabs)" />
              <Stack.Screen name="stock/[id]" options={{ headerShown: true, title: "Item Detail" }} />
              <Stack.Screen name="sales-orders/[id]" options={{ headerShown: true, title: "Sales Order" }} />
              <Stack.Screen name="purchase/[id]" options={{ headerShown: true, title: "Purchase Order" }} />
              <Stack.Screen name="billing/[id]" options={{ headerShown: true, title: "Invoice" }} />
              <Stack.Screen name="+not-found" />
            </Stack>
          </AuthContext.Provider>
        </QueryClientProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

