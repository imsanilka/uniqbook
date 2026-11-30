import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';

import {
  NavigationCard,
  NavigationScreen,
} from '@/components/navigation-screen';

import { PageHeader, ScreenMessage, StatusBadge } from '@/components/page-elements';
import { AuthButton } from '@/features/auth/auth-button';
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
    attempt: number;
    items: StudentRequest[];
    error: string;
  } | null>(null);

  const [attempt, setAttempt] = useState(0);
  const currentResult =
    result?.userId === userId && result?.attempt === attempt ? result : null;

  const requests = currentResult?.items ?? [];

  const loading = !!userId && !currentResult;

  const error = currentResult?.error ?? '';

  useFocusEffect(
    useCallback(() => {
      if (!userId) return;

      let active = true;
      void listMyRequests().then(
        (items) => {
          if (active) setResult({ userId, attempt, items, error: '' });
        },
        () => {
          if (active) {
            setResult({ userId, attempt, items: [], error: 'Unable to load requests. Please try again.' });
          }
        },
      );

      return () => { active = false; };
    }, [userId, attempt]),
  );

  return (
    <NavigationScreen>
      <PageHeader title="My Requests" description="Track your requests and read staff replies." />
      {loading && <ScreenMessage loading>Loading requests…</ScreenMessage>}
      {!!error && (
        <>
          <ScreenMessage error>{error}</ScreenMessage>
          <AuthButton label="Retry" pending={false} onPress={() => {
            setResult(null);
            setAttempt((value) => value + 1);
          }} />
        </>
      )}
      {!loading && !error && requests.length === 0 && (
        <>
          <ScreenMessage>No requests submitted yet.</ScreenMessage>
          <NavigationCard href="/submit-request" title="Submit Request" description="Ask a question or report an issue." primary />
        </>
      )}
      {requests.length > 0 && (
        <>
          <ThemedText type="smallBold">{requests.length} {requests.length === 1 ? 'request' : 'requests'}</ThemedText>
          {requests.map((request) => (
            <NavigationCard
              key={request.id}
              href={{ pathname: '/my-requests/[id]', params: { id: request.id } }}
              title={request.title}
              description={`${request.category} · ${formatDate(request.createdAt)}`}
              badge={<StatusBadge status={request.status} />}
            />
          ))}
        </>
      )}
    </NavigationScreen>
  );
}
