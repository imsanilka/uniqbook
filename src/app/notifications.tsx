import { NavigationScreen } from '@/components/navigation-screen';
import { PageHeader, ScreenMessage } from '@/components/page-elements';
import { useTheme } from '@/hooks/use-theme';

import { useCallback, useState } from 'react';
import { useFocusEffect, useRouter } from 'expo-router';

import {
  StyleSheet,
  Text,
  View,
  Pressable,
} from 'react-native';

import {
  fetchStudentNotifications,
  readStudentNotification,
} from '@/features/staff/staff-api';

import type {
  StudentNotification,
} from '@/features/staff/types';

export default function NotificationsScreen() {
  const theme = useTheme();
  const styles = createStyles(theme);
  const router = useRouter();

  const [notifications, setNotifications] =
    useState<StudentNotification[]>([]);

  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useFocusEffect(
    useCallback(() => {
      let active = true;

      setLoading(true);
      setError('');
      setNotifications([]);

      fetchStudentNotifications()
        .then((data) => {
          if (active) setNotifications(data);
        })
        .catch((err) => {
          if (active) {
            setError(
              err instanceof Error
                ? err.message
                : 'Unable to load notifications.'
            );
          }
        })
        .finally(() => {
          if (active) setLoading(false);
        });

      return () => {
        active = false;
      };
    }, [])
  );

  async function markRead(item: StudentNotification) {
    if (item.read) return;

    await readStudentNotification(item.id);

    setNotifications((previous) =>
      previous.map((notification) =>
        notification.id === item.id
          ? { ...notification, read: true }
          : notification
      )
    );
  }

  async function handleNotification(
    item: StudentNotification,
    openRequest: boolean
  ) {
    if (busy) return;

    setBusy(true);
    setError('');

    try {
      await markRead(item);

      if (openRequest) {
        router.push({
          pathname: '/my-requests/[id]',
          params: { id: item.requestId },
        });
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to update notification.'
      );
    } finally {
      setBusy(false);
    }
  }

  const unreadCount = notifications.filter(
    (item) => !item.read
  ).length;

  return (
    <NavigationScreen>
      <PageHeader title="Notifications" description={loading ? undefined : unreadCount + ' unread'} />

      {loading && <ScreenMessage loading>Loading…</ScreenMessage>}

      {!!error && (
        <ScreenMessage error>{error}</ScreenMessage>
      )}

      {!loading && !error && notifications.length === 0 && (
        <ScreenMessage>No notifications yet.</ScreenMessage>
      )}

      {notifications.map((item) => (
        <View key={item.id} style={styles.card}>
          <Text style={styles.label}>
            {item.read ? 'Read' : 'New Notification'}
          </Text>

          <Text style={styles.title}>{item.title}</Text>
          <Text style={styles.message}>{item.message}</Text>

          {!item.read && (
            <Pressable
              accessibilityRole="button"
              disabled={busy}
              style={styles.button}
              onPress={() =>
                void handleNotification(item, false)
              }
            >
              <Text style={styles.buttonText}>
                Mark as Read
              </Text>
            </Pressable>
          )}

          <Pressable
            accessibilityRole="button"
            disabled={busy}
            style={styles.button}
            onPress={() =>
              void handleNotification(item, true)
            }
          >
            <Text style={styles.buttonText}>
              Open Request
            </Text>
          </Pressable>
        </View>
      ))}
    </NavigationScreen>
  );
}

const createStyles = (theme: ReturnType<typeof useTheme>) => StyleSheet.create({
  label: {
    color: theme.accent,
    fontSize: 14,
  },
  card: {
    backgroundColor: theme.backgroundElement,
    padding: 16,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: theme.border,
    gap: 12,
  },
  title: {
    color: theme.text,
    fontSize: 20,
    fontWeight: 'bold',
  },
  message: {
    color: theme.textSecondary,
    fontSize: 16,
  },
  button: {
    backgroundColor: theme.backgroundSelected,
    padding: 15,
    borderRadius: 12,
    alignItems: 'center',
  },
  buttonText: {
    color: theme.text,
    fontWeight: 'bold',
  },
});
