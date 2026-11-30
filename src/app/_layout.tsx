import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { ActivityIndicator } from 'react-native';
import { doc, onSnapshot } from 'firebase/firestore';
import { createContext, useEffect, useState } from 'react';

import { NavigationScreen } from '@/components/navigation-screen';
import { ThemedText } from '@/components/themed-text';
import { verifyAdminRole } from '@/features/admin/admin-service';
import { AuthProvider, useAuthSession } from '@/features/auth/session';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { getFirebaseAuth, getFirebaseDb } from '@/lib/firebase';

export const unstable_settings = { anchor: 'index' };

export const RouteAccessContext = createContext({ isAdmin: false, isStaff: false });

function RootStack() {
  const session = useAuthSession();
  const [adminSession, setAdminSession] = useState<typeof session | null>(null);
  const [staffSession, setStaffSession] = useState<typeof session | null>(null);

  useEffect(() => {
    if (session.status !== 'ready' || !session.user) return;

    const { user } = session;
    const auth = getFirebaseAuth();
    if (auth.currentUser !== user) return;

    let active = true;
    void verifyAdminRole().then(
      (allowed) => {
        if (active && auth.currentUser === user) {
          setAdminSession(allowed ? session : null);
        }
      },
      () => {
        if (active) setAdminSession(null);
      },
    );

    const unsubscribe = onSnapshot(
      doc(getFirebaseDb(), 'profiles', user.uid),
      (snapshot) => {
        if (!active || auth.currentUser !== user) return;

        const profile = snapshot.data();
        const eligible =
          profile?.role === 'staff' &&
          typeof profile.teamId === 'string' &&
          profile.teamId.trim().length > 0;

        setStaffSession(eligible ? session : null);
      },
      () => {
        if (active) setStaffSession(null);
      },
    );

    return () => {
      active = false;
      unsubscribe();
    };
  }, [session]);

  const isAdmin = adminSession === session;
  const isStaff = staffSession === session;

  if (session.status === 'restoring') {
    return <NavigationScreen home><ActivityIndicator /><ThemedText accessibilityLiveRegion="polite">Restoring your session…</ThemedText></NavigationScreen>;
  }
  if (session.status === 'error') {
    return <NavigationScreen home><ThemedText type="subtitle" accessibilityRole="header">Authentication unavailable</ThemedText><ThemedText accessibilityRole="alert">{session.message}</ThemedText></NavigationScreen>;
  }

  return (
    <RouteAccessContext.Provider value={{ isAdmin, isStaff }}>
      <Stack screenOptions={{ headerBackButtonDisplayMode: 'minimal', headerShadowVisible: false }}>
        <Stack.Protected guard={!session.user}>
          <Stack.Screen name="login" options={{ headerShown: false }} />
          <Stack.Screen name="register" options={{ headerShown: false }} />
        </Stack.Protected>
        <Stack.Protected guard={!!session.user}>
          <Stack.Screen name="index" options={{ title: 'Home', headerShown: false }} />
          <Stack.Screen name="submit-request" options={{ title: 'Submit Request' }} />
          <Stack.Screen name="my-requests/index" options={{ title: 'My Requests' }} />
          <Stack.Screen name="my-requests/[id]" options={{ title: 'Request Details' }} />
          <Stack.Screen name="knowledge-base" options={{ title: 'Knowledge Base' }} />
          <Stack.Screen name="clubs-events" options={{ title: 'Clubs & Events' }} />
          <Stack.Screen name="notifications" options={{ title: 'Notifications' }} />
          <Stack.Screen name="explore" options={{ title: 'Explore' }} />
        </Stack.Protected>
        <Stack.Protected guard={isAdmin}>
          <Stack.Screen name="admin" options={{ title: 'Admin Dashboard' }} />
          <Stack.Screen name="admin/[id]" options={{ title: 'Admin Request' }} />
        </Stack.Protected>
        <Stack.Protected guard={isStaff}>
          <Stack.Screen name="staff-queue/index" options={{ title: 'Staff Queue' }} />
          <Stack.Screen name="staff-queue/[id]" options={{ title: 'Staff Request Details' }} />
        </Stack.Protected>
      </Stack>
    </RouteAccessContext.Provider>
  );
}

export default function RootLayout() {
  const colorScheme = useColorScheme();
  return <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}><StatusBar style="auto" /><AuthProvider><RootStack /></AuthProvider></ThemeProvider>;
}
