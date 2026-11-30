import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';

import {
  NavigationCard,
  NavigationScreen,
} from '@/components/navigation-screen';

import { ThemedText } from '@/components/themed-text';
import { useAuthSession } from '@/features/auth/session';
import { listMyRequests, type StudentRequest } from '@/features/requests/student-request-api';

function formatDate(timestamp: number | null) {
  if (timestamp === null) {
    return 'Date unavailable';
  }

  return new Date(timestamp).toLocaleString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function MyRequestsScreen() {
  const session = useAuthSession();

  const userId =
    session.status === 'ready'
      ? session.user?.uid
      : undefined;

  const [result, setResult] = useState<{
    userId: string;
    items: StudentRequest[];
    error: string;
  } | null>(null);

  const currentResult =
    result?.userId === userId ? result : null;

  const requests = currentResult?.items ?? [];

  const loading = !!userId && !currentResult;

  const error = currentResult?.error ?? '';

  useFocusEffect(
    useCallback(() => {
      if (!userId) return;

      let active = true;
      void listMyRequests().then(
        (items) => {
          if (active) setResult({ userId, items, error: '' });
        },
        () => {
          if (active) {
            setResult({ userId, items: [], error: 'Unable to load requests. Please try again.' });
          }
        },
      );

      return () => { active = false; };
    }, [userId]),
  );

  return (
    <NavigationScreen>

      <ThemedText
        type="subtitle"
        accessibilityRole="header"
      >
        My Requests
      </ThemedText>

      <ThemedText>
        View and track your submitted requests.
      </ThemedText>

      {session.status === 'restoring' ? (

        <ThemedText>
          Loading session...
        </ThemedText>

      ) : !userId ? (

        <ThemedText>
          Please sign in first.
        </ThemedText>

      ) : loading ? (

        <ThemedText>
          Loading requests...
        </ThemedText>

      ) : error ? (

        <ThemedText>
          {error}
        </ThemedText>

      ) : requests.length === 0 ? (

        <ThemedText>
          No requests submitted yet.
        </ThemedText>

      ) : (

        <>
          <ThemedText type="smallBold">
            Total Requests: {requests.length}
          </ThemedText>

          {requests.map((request) => (

            <NavigationCard
              key={request.id}
              href={{
                pathname: '/my-requests/[id]',
                params: {
                  id: request.id,
                },
              }}
              title={request.title}
              description={
                `${request.requestType ?? 'Request'} | ` +
                `${request.category}\n` +
                `Status: ${request.status}\n` +
                `${formatDate(request.createdAt)}`
              }
            />

          ))}
        </>

      )}

    </NavigationScreen>
  );
}
