import { palette } from '@/constants/palette';
import { useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';

import {
  StyleSheet,
  View,
} from 'react-native';

import {
  NavigationCard,
  NavigationScreen,
} from '@/components/navigation-screen';

import { PageHeader, ScreenMessage, StatusBadge } from '@/components/page-elements';
import { useTheme } from '@/hooks/use-theme';
import { ThemedText } from '@/components/themed-text';
import { useAuthSession } from '@/features/auth/session';
import {
  getMyRequest,
  isStudentRequestUnavailable,
  type StudentRequest,
} from '@/features/requests/student-request-api';
import { StudentReplies } from '@/features/staff/student-replies';
import type { RequestStatus } from '@/features/staff/types';

const stages: RequestStatus[] = [
  'Submitted',
  'Assigned',
  'In Progress',
  'Resolved',
];

function formatDate(timestamp: number | null) {
  if (timestamp === null) return 'Date unavailable';

  return new Date(timestamp).toLocaleString('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function RequestDetailsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();

  const session = useAuthSession();
  const styles = createStyles(useTheme());

  const userId =
    session.status === 'ready'
      ? session.user?.uid
      : undefined;

  const [result, setResult] = useState<{
    id: string;
    userId: string;
    request: StudentRequest | null;
    error: string;
  } | null>(null);

  const currentResult =
    result?.id === id && result?.userId === userId
      ? result
      : null;

  const request = currentResult?.request ?? null;

  const loading = !!id && !!userId && !currentResult;

  const error = currentResult?.error ?? '';

  const currentStage = request ? stages.indexOf(request.status) : -1;

  useFocusEffect(
    useCallback(() => {
      if (!id || !userId) return;

      let active = true;
      void getMyRequest(id).then(
        (request) => {
          if (active) setResult({ id, userId, request, error: '' });
        },
        (failure: unknown) => {
          if (active) {
            const error = isStudentRequestUnavailable(failure)
              ? 'Request unavailable.'
              : 'Unable to load request details.';
            setResult({ id, userId, request: null, error });
          }
        },
      );

      return () => { active = false; };
    }, [id, userId]),
  );

  return (
    <NavigationScreen>

      {session.status === 'restoring' ? (

        <ScreenMessage loading>Checking your session…</ScreenMessage>

      ) : !userId ? (

        <ThemedText>
          Please sign in first.
        </ThemedText>

      ) : loading ? (

        <ScreenMessage loading>Loading request details…</ScreenMessage>

      ) : error || !request ? (

        <ScreenMessage error>{error || 'Request unavailable.'}</ScreenMessage>

      ) : (

        <>

          <PageHeader title={request.title} />
          <StatusBadge status={request.status} />

          <View style={styles.card}>

            <ThemedText style={styles.label}>
              Request ID
            </ThemedText>

            <ThemedText style={styles.value}>
              {id}
            </ThemedText>

            <View style={styles.divider} />

            <ThemedText style={styles.label}>
              Request Type
            </ThemedText>

            <ThemedText style={styles.value}>
              {request.requestType ?? 'Not specified'}
            </ThemedText>

            <View style={styles.divider} />

            <ThemedText style={styles.label}>
              Category
            </ThemedText>

            <ThemedText style={styles.value}>
              {request.category}
            </ThemedText>

            <View style={styles.divider} />

            <ThemedText style={styles.label}>
              Submitted Date
            </ThemedText>

            <ThemedText style={styles.value}>
              {formatDate(request.createdAt)}
            </ThemedText>

          </View>

          <View style={styles.card}>

            <ThemedText style={styles.sectionTitle}>
              Description
            </ThemedText>

            <ThemedText style={styles.description}>
              {request.description}
            </ThemedText>

          </View>

          <View style={styles.card}>

            <ThemedText style={styles.sectionTitle}>
              Request Timeline
            </ThemedText>

            {stages.map((stage, index) => {
              const completed = index < currentStage;
              const active = index === currentStage;

              return (
                <View
                  key={stage}
                  style={styles.timelineRow}
                >

                  <View
                    style={[
                      styles.timelineCircle,
                      (completed || active) &&
                        styles.activeCircle,
                    ]}
                  >
                    <ThemedText style={styles.circleText}>
                      {completed ? '✓' : index + 1}
                    </ThemedText>
                  </View>

                  <View style={styles.timelineContent}>

                    <ThemedText
                      style={[
                        styles.timelineTitle,
                        active && styles.activeText,
                      ]}
                    >
                      {stage}
                    </ThemedText>

                    <ThemedText style={styles.timelineCaption}>
                      {active
                        ? 'Current status'
                        : completed
                        ? 'Previous stage'
                        : currentStage === -1
                        ? 'Status unavailable'
                        : 'Pending'}
                    </ThemedText>

                  </View>

                </View>
              );
            })}

          </View>

          <StudentReplies key={`${userId}:${id}`} requestId={id} />

        </>

      )}

      <NavigationCard
        href="/my-requests"
        title="Back to My Requests"
        description="View all your submitted requests."
      />

    </NavigationScreen>
  );
}

const createStyles = (theme: ReturnType<typeof useTheme>) => StyleSheet.create({

  card: {
    backgroundColor: theme.backgroundElement,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: theme.border,
    padding: 16,
    gap: 10,
  },

  label: {
    color: theme.textSecondary,
    fontSize: 13,
  },

  value: {
    color: theme.text,
    fontSize: 16,
  },

  divider: {
    height: 1,
    backgroundColor: theme.border,
    marginVertical: 5,
  },

  sectionTitle: {
    color: theme.text,
    fontSize: 19,
    fontWeight: 'bold',
    marginBottom: 8,
  },

  description: {
    color: theme.text,
    fontSize: 16,
    lineHeight: 25,
  },

  timelineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingVertical: 8,
  },

  timelineCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: palette.line,
    alignItems: 'center',
    justifyContent: 'center',
  },

  activeCircle: {
    backgroundColor: palette.brand,
  },

  circleText: {
    color: '#ffffff',
    fontWeight: 'bold',
  },

  timelineContent: {
    flex: 1,
    gap: 3,
  },

  timelineTitle: {
    color: theme.text,
    fontSize: 16,
    fontWeight: 'bold',
  },

  activeText: {
    color: theme.accent,
  },

  timelineCaption: {
    color: theme.textSecondary,
    fontSize: 13,
  },

});
