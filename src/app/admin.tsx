import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { FormInput } from '@/components/form-input';
import { NavigationCard, NavigationScreen } from '@/components/navigation-screen';
import { PageHeader, ScreenMessage, StatusBadge, SummaryCounts, Surface } from '@/components/page-elements';
import { ThemedText } from '@/components/themed-text';
import { palette } from '@/constants/palette';
import { getAdminDashboard, getAdminRequests } from '@/features/admin/admin-service';
import type { AdminDashboardData, AdminRequest } from '@/features/admin/admin-types';
import { AuthButton } from '@/features/auth/auth-button';
import { useTheme } from '@/hooks/use-theme';

const statuses = ['Submitted', 'Assigned', 'In Progress', 'Resolved'] as const;
const categories = ['Academic', 'IT Support', 'Facilities', 'Administration', 'Other'] as const;

function Filters({ label, choices, value, onChange }: {
  label: string;
  choices: readonly string[];
  value: string;
  onChange: (value: string) => void;
}) {
  const theme = useTheme();
  return (
    <View style={styles.filters}>
      {['All', ...choices].map((item) => {
        const selected = value === item;
        return (
          <Pressable
            key={item}
            accessibilityRole="button"
            accessibilityLabel={label + ', ' + item}
            accessibilityState={{ selected }}
            onPress={() => onChange(item)}
            style={({ pressed }) => [
              styles.filter,
              {
                backgroundColor: selected ? palette.brand : pressed ? theme.backgroundSelected : theme.backgroundElement,
                borderColor: selected ? palette.brand : theme.border,
              },
            ]}
          >
            <ThemedText type="smallBold" style={selected && styles.selected}>{item}</ThemedText>
          </Pressable>
        );
      })}
    </View>
  );
}

export default function AdminDashboardScreen() {
  const theme = useTheme();
  const [summary, setSummary] = useState<{ attempt: number; data: AdminDashboardData | null } | null>(null);
  const [query, setQuery] = useState<{ attempt: number; data: { requests: AdminRequest[]; hasMore: boolean } | null } | null>(null);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('All');
  const [category, setCategory] = useState('All');
  const [attempt, setAttempt] = useState(0);
  const [showCategories, setShowCategories] = useState(false);
  const [showWorkload, setShowWorkload] = useState(false);
  const dashboard = summary?.attempt === attempt ? summary.data : null;
  const list = query?.attempt === attempt ? query.data : null;
  const summaryError = summary?.attempt === attempt && summary.data === null;
  const listError = query?.attempt === attempt && query.data === null;

  useFocusEffect(useCallback(() => {
    let active = true;
    void getAdminDashboard().then(
      (data) => { if (active) setSummary({ attempt, data }); },
      () => { if (active) setSummary({ attempt, data: null }); },
    );
    return () => { active = false; };
  }, [attempt]));

  useFocusEffect(useCallback(() => {
    let active = true;
    setQuery(null);
    const timeout = setTimeout(() => {
      void getAdminRequests({ search, status, category }).then(
        (data) => { if (active) setQuery({ attempt, data }); },
        () => { if (active) setQuery({ attempt, data: null }); },
      );
    }, search ? 220 : 0);
    return () => {
      active = false;
      clearTimeout(timeout);
    };
  }, [search, status, category, attempt]));

  return (
    <NavigationScreen home>
      <PageHeader title="Admin Dashboard" description="Request triage and team workload" account />
      {dashboard && <SummaryCounts items={[
        { label: 'Total requests', count: dashboard.totalRequests },
        ...statuses.map((label) => ({ label, count: dashboard.statuses[label] })),
      ]} />}
      {(summaryError || listError) && (
        <>
          <ScreenMessage error>{summaryError && listError ? 'Unable to load the dashboard.' : summaryError ? 'Unable to load workload and analytics.' : 'Unable to load matching requests.'}</ScreenMessage>
          <AuthButton label="Retry" pending={false} onPress={() => setAttempt((value) => value + 1)} />
        </>
      )}

      {dashboard && (
        <Surface compact>
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ expanded: showWorkload }}
            onPress={() => setShowWorkload((value) => !value)}
            style={styles.disclosure}
          >
            <ThemedText type="smallBold" style={styles.rowLabel}>Team workload</ThemedText>
            <ThemedText type="small" themeColor="textSecondary">{dashboard.teams.length} active teams</ThemedText>
            <ThemedText type="smallBold" themeColor="accent" aria-hidden>{showWorkload ? '−' : '+'}</ThemedText>
          </Pressable>
          {showWorkload && (dashboard.teams.length ? dashboard.teams.map((team) => (
            <View key={team.id} style={styles.row}>
              <ThemedText type="smallBold" style={styles.rowLabel}>{team.name}</ThemedText>
              <ThemedText type="small" themeColor="textSecondary">{team.requestCount} requests</ThemedText>
            </View>
          )) : <ThemedText type="small" themeColor="textSecondary">No active teams configured.</ThemedText>)}
        </Surface>
      )}

      <ThemedText type="smallBold" accessibilityRole="header">Request triage</ThemedText>
      <Surface>
        <FormInput
          accessibilityLabel="Search by request ID or title"
          placeholder="Search by request ID or title"
          value={search}
          onChangeText={setSearch}
          autoCapitalize="none"
          style={{ backgroundColor: theme.background }}
        />
        <ThemedText type="smallBold">Status</ThemedText>
        <Filters label="Status" choices={statuses} value={status} onChange={setStatus} />
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ expanded: showCategories }}
          onPress={() => setShowCategories((value) => !value)}
          style={[styles.disclosure, { borderTopWidth: 1, borderTopColor: theme.border }]}
        >
          <ThemedText type="smallBold" style={styles.rowLabel}>Category</ThemedText>
          <ThemedText type="small" themeColor="textSecondary">{category}</ThemedText>
          <ThemedText type="smallBold" themeColor="accent" aria-hidden>{showCategories ? '−' : '+'}</ThemedText>
        </Pressable>
        {showCategories && <Filters label="Category" choices={categories} value={category} onChange={setCategory} />}
      </Surface>

      {!list && !listError && <ScreenMessage loading>Loading requests…</ScreenMessage>}
      {list?.hasMore && <ThemedText type="small" themeColor="textSecondary">Showing recent requests. Refine your filters to narrow the results.</ThemedText>}
      {list?.requests.length === 0 && <ScreenMessage>No requests match these filters.</ScreenMessage>}
      {list?.requests.map((request) => {
        const team = dashboard?.teams.find((item) => item.id === request.assignedTeamId)?.name;
        const assignment = team ?? request.assignedTeamId ?? 'Unassigned';
        const details = [request.category, assignment === request.category ? null : assignment];
        if (request.anonymous) details.push('Anonymous');
        return (
          <NavigationCard
            key={request.id}
            href={{ pathname: '/admin/[id]', params: { id: request.id } }}
            title={request.title}
            description={details.filter(Boolean).join(' · ')}
            badge={<StatusBadge status={request.status} />}
          />
        );
      })}

      {dashboard && (
        <>
          <ThemedText type="smallBold" accessibilityRole="header">Category analytics</ThemedText>
          <Surface>
            {categories.map((item) => {
              const count = dashboard.categories[item];
              const ratio = dashboard.totalRequests ? count / dashboard.totalRequests : 0;
              return (
                <View key={item} style={styles.chartItem}>
                  <View style={styles.row}>
                    <ThemedText type="small" style={styles.rowLabel}>{item}</ThemedText>
                    <ThemedText type="smallBold">{count}</ThemedText>
                  </View>
                  <View style={[styles.track, { backgroundColor: theme.backgroundSelected }]}>
                    <View style={[styles.bar, { width: `${ratio * 100}%`, backgroundColor: theme.accent }]} />
                  </View>
                </View>
              );
            })}
          </Surface>

          <ThemedText type="smallBold" accessibilityRole="header">Common issue groups</ThemedText>
          <Surface>
            {dashboard.issueGroups?.length ? dashboard.issueGroups.map((group) => (
              <View key={group.id} style={styles.row}>
                <View style={styles.rowLabel}>
                  <ThemedText type="smallBold">{group.category}</ThemedText>
                  <ThemedText type="small" themeColor="textSecondary">{group.id}</ThemedText>
                </View>
                <ThemedText type="small" themeColor="textSecondary">{group.requestCount} requests</ThemedText>
              </View>
            )) : <ThemedText type="small" themeColor="textSecondary">No similar requests grouped yet.</ThemedText>}
          </Surface>
        </>
      )}
    </NavigationScreen>
  );
}

const styles = StyleSheet.create({
  disclosure: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 44 },
  filters: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  filter: { minHeight: 44, paddingHorizontal: 11, justifyContent: 'center', borderRadius: 10, borderWidth: 1 },
  selected: { color: '#FFFFFF' },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  rowLabel: { flex: 1, minWidth: 0 },
  chartItem: { gap: 3 },
  track: { height: 6, borderRadius: 4, overflow: 'hidden' },
  bar: { height: '100%' },
});
