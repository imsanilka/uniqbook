import { useCallback, useState } from 'react';
import { useFocusEffect } from 'expo-router';

import { NavigationCard, NavigationScreen } from '@/components/navigation-screen';
import { PageHeader, ScreenMessage, StatusBadge, SummaryCounts } from '@/components/page-elements';
import { ThemedText } from '@/components/themed-text';
import { AuthButton } from '@/features/auth/auth-button';
import { fetchStaffQueue } from '@/features/staff/staff-api';
import type { RequestStatus, StaffRequest } from '@/features/staff/types';

const statuses: RequestStatus[] = ['Assigned', 'In Progress', 'Resolved'];

export default function StaffQueueScreen() {
  const [result, setResult] = useState<{ attempt: number; requests: StaffRequest[] | null } | null>(null);
  const [attempt, setAttempt] = useState(0);

  const current = result?.attempt === attempt ? result : null;
  const requests = current?.requests;
  const error = current?.requests === null;

  useFocusEffect(useCallback(() => {
    let active = true;
    setResult(null);
    void fetchStaffQueue().then(
      (queue) => { if (active) setResult({ attempt, requests: queue }); },
      () => { if (active) setResult({ attempt, requests: null }); },
    );
    return () => { active = false; };
  }, [attempt]));

  return (
    <NavigationScreen home>
      <PageHeader title="Staff Queue" description="Requests assigned to your team" account />
      {error ? (
        <>
          <ScreenMessage error>Unable to load your team’s requests.</ScreenMessage>
          <AuthButton label="Retry" pending={false} onPress={() => setAttempt((value) => value + 1)} />
        </>
      ) : !requests ? (
        <ScreenMessage loading>Loading team requests…</ScreenMessage>
      ) : (
        <>
          <SummaryCounts items={statuses.map((label) => ({
            label,
            count: requests.filter((request) => request.status === label).length,
          }))} />
          <ThemedText type="smallBold" accessibilityRole="header">Team requests</ThemedText>
          {requests.length === 0 && <ScreenMessage>No requests are assigned to your team.</ScreenMessage>}
          {requests.map((request) => (
            <NavigationCard
              key={request.id}
              href={{ pathname: '/staff-queue/[id]', params: { id: request.id } }}
              title={request.title}
              description={request.anonymous ? request.category + ' · Anonymous' : request.category}
              badge={<StatusBadge status={request.status} />}
            />
          ))}
        </>
      )}
    </NavigationScreen>
  );
}
