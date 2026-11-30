import { DarkTheme, DefaultTheme, Stack, ThemeProvider, usePathname } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator } from 'react-native';

import { NavigationScreen } from '@/components/navigation-screen';
import { ThemedText } from '@/components/themed-text';
import { AuthButton } from '@/features/auth/auth-button';
import { isProtectedPath, LandingContext, mayResumePath, useVerifiedRole } from '@/features/auth/route-access';
import { AuthProvider, useAuthSession } from '@/features/auth/session';
import { SignOutButton } from '@/features/auth/sign-out-button';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useTheme } from '@/hooks/use-theme';

function RootStack() {
  const session = useAuthSession();
  const pathname = usePathname();
  const [attempt, setAttempt] = useState(0);
  const verification = useVerifiedRole(attempt);
  const pendingDestination = useRef<string | null>(null);
  const previousUser = useRef<string | null>(null);
  const user = session.status === 'ready' ? session.user : null;
  const role = verification?.role;

  useEffect(() => {
    if (session.status !== 'ready') return;

    if (session.user) {
      previousUser.current = session.user.uid;
    } else if (previousUser.current) {
      // A sign-out must clear the previous account's destination.
      previousUser.current = null;
      pendingDestination.current = null;
    } else if (isProtectedPath(pathname)) {
      pendingDestination.current = pathname;
    }
  }, [pathname, session]);

  const takeDestination = useCallback(() => {
    const path = pendingDestination.current;
    pendingDestination.current = null;
    return path && role && mayResumePath(path, role) ? path : null;
  }, [role]);

  if (session.status === 'restoring' || (user && !verification)) {
    return (
      <NavigationScreen home compact>
        <ActivityIndicator accessibilityLabel="Loading" />
        <ThemedText accessibilityLiveRegion="polite">Checking your session…</ThemedText>
      </NavigationScreen>
    );
  }

  if (session.status === 'error') {
    return (
      <NavigationScreen home compact>
        <ThemedText type="subtitle" accessibilityRole="header">Authentication unavailable</ThemedText>
        <ThemedText accessibilityRole="alert">{session.message}</ThemedText>
      </NavigationScreen>
    );
  }

  if (user && !role) {
    return (
      <NavigationScreen home compact>
        <ThemedText type="subtitle" accessibilityRole="header">Couldn’t verify your access</ThemedText>
        <ThemedText accessibilityRole="alert">Check your connection. Staff accounts also need an active team.</ThemedText>
        <AuthButton label="Retry" pending={false} onPress={() => setAttempt((value) => value + 1)} />
        <SignOutButton />
      </NavigationScreen>
    );
  }

  return (
    <LandingContext.Provider value={{ role: role ?? 'student', takeDestination }}>
      <Stack screenOptions={{ headerBackButtonDisplayMode: 'minimal', headerShadowVisible: false }}>
        <Stack.Protected guard={!user}>
          <Stack.Screen name="login" options={{ headerShown: false }} />
          <Stack.Screen name="register" options={{ headerShown: false }} />
        </Stack.Protected>
        <Stack.Protected guard={!!user}>
          <Stack.Screen name="index" options={{ title: 'Student Home', headerShown: false }} />
          <Stack.Screen name="submit-request" options={{ title: 'Submit Request' }} />
          <Stack.Screen name="my-requests/index" options={{ title: 'My Requests' }} />
          <Stack.Screen name="my-requests/[id]" options={{ title: 'Request Details' }} />
          <Stack.Screen name="knowledge-base" options={{ title: 'Knowledge Base' }} />
          <Stack.Screen name="clubs-events" options={{ title: 'Clubs & Events' }} />
          <Stack.Screen name="notifications" options={{ title: 'Notifications' }} />
          <Stack.Screen name="explore" options={{ title: 'Explore' }} />
        </Stack.Protected>
        <Stack.Protected guard={role === 'admin'}>
          <Stack.Screen name="admin" options={{ headerShown: false }} />
          <Stack.Screen name="admin/[id]" options={{ title: 'Admin Request' }} />
        </Stack.Protected>
        <Stack.Protected guard={role === 'staff'}>
          <Stack.Screen name="staff-queue/index" options={{ headerShown: false }} />
          <Stack.Screen name="staff-queue/[id]" options={{ title: 'Staff Request Details' }} />
        </Stack.Protected>
      </Stack>
    </LandingContext.Provider>
  );
}

export default function RootLayout() {
  const colorScheme = useColorScheme();
  const colors = useTheme();
  const baseTheme = colorScheme === 'dark' ? DarkTheme : DefaultTheme;
  const theme = {
    ...baseTheme,
    colors: {
      ...baseTheme.colors,
      background: colors.background,
      card: colors.backgroundElement,
      text: colors.text,
      border: colors.border,
      primary: colors.accent,
    },
  };

  return (
    <ThemeProvider value={theme}>
      <StatusBar style={colorScheme === 'dark' ? 'light' : 'dark'} />
      <AuthProvider><RootStack /></AuthProvider>
    </ThemeProvider>
  );
}
