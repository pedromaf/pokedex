import "@/i18n";

import { QueryClientProvider } from "@tanstack/react-query";
import { Stack, ThemeProvider } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { StyleSheet, View } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";

import "@/data/device-data";
import { queryClient } from "@/data/query-client";
import { localMode } from "@/features/auth/local-mode";
import { SessionProvider, useSession } from "@/features/auth/session-provider";
import { SplashScreenController } from "@/features/auth/splash-screen-controller";
import { colors, navigationTheme, useAppFonts } from "@/theme";

export { RouteErrorScreen as ErrorBoundary } from "@/features/navigation/fallback-screens";

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={styles.root}>
      <QueryClientProvider client={queryClient}>
        <SessionProvider>
          <SplashScreenController />
          <ThemeProvider value={navigationTheme}>
            <StatusBar style="light" />
            <RootNavigator />
          </ThemeProvider>
        </SessionProvider>
      </QueryClientProvider>
    </GestureHandlerRootView>
  );
}

function RootNavigator() {
  const { session, isLoading } = useSession();
  const fontsReady = useAppFonts();

  if (isLoading || !fontsReady) return <View style={styles.loading} />;

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.background },
      }}
    >
      <Stack.Protected guard={!!session || localMode} redirectTo="sign-in">
        <Stack.Screen name="(tabs)" />
      </Stack.Protected>
      <Stack.Protected guard={!session && !localMode} redirectTo="(tabs)">
        <Stack.Screen name="sign-in" />
      </Stack.Protected>
    </Stack>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.background,
  },
  loading: {
    flex: 1,
    backgroundColor: colors.background,
  },
});
