import { useCallback, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { httpsCallable } from 'firebase/functions';
import { View, StyleSheet } from 'react-native';

import { ScreenMessage, Surface } from '@/components/page-elements';
import { ThemedText } from '@/components/themed-text';
import { getFirebaseFunctions } from '@/lib/firebase';
import type { StaffReplyRecord } from './staff-api';

export function StudentReplies({
  requestId,
}: {
  requestId: string;
}) {
  const [replies, setReplies] = useState<StaffReplyRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useFocusEffect(
    useCallback(() => {
      let active = true;

      setLoading(true);
      setReplies([]);
      setError('');

      async function loadReplies() {
        try {
          const callable = httpsCallable<
            { requestId: string },
            { replies: StaffReplyRecord[] }
          >(
            getFirebaseFunctions(),
            'getStudentReplyHistory'
          );

          const result = await callable({ requestId });

          if (active) {
            setReplies(result.data.replies);
          }
        } catch {
          if (active) {
            setError('Unable to load staff replies.');
          }
        } finally {
          if (active) setLoading(false);
        }
      }

      void loadReplies();

      return () => {
        active = false;
      };
    }, [requestId])
  );

  return (
    <View style={styles.container}>
      <ThemedText type="smallBold" accessibilityRole="header">
        Staff Replies
      </ThemedText>

      {loading && (
        <ScreenMessage loading>Loading replies…</ScreenMessage>
      )}

      {!!error && (
        <ScreenMessage error>{error}</ScreenMessage>
      )}

      {!loading && !error && replies.length === 0 && (
        <ScreenMessage>No replies yet.</ScreenMessage>
      )}

      {replies.map((reply) => (
        <Surface key={reply.id}>
          <ThemedText type="smallBold">
            {reply.authorLabel}
          </ThemedText>

          <ThemedText>{reply.message}</ThemedText>

          {reply.createdAt !== null && (
            <ThemedText themeColor="textSecondary">
              {new Date(reply.createdAt).toLocaleString()}
            </ThemedText>
          )}
        </Surface>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 12,
    marginVertical: 16,
  },
});
