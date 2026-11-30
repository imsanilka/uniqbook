import type { ReactNode } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { palette } from '@/constants/palette';
import { Spacing } from '@/constants/theme';
import { SignOutButton } from '@/features/auth/sign-out-button';
import { useTheme } from '@/hooks/use-theme';

export function PageHeader({ title, description, account = false }: {
  title: string;
  description?: string;
  account?: boolean;
}) {
  const theme = useTheme();
  return (
    <View style={styles.header}>
      <View style={styles.heading}>
        {account && <ThemedText style={[styles.brand, { color: theme.accent }]}>UniQbook</ThemedText>}
        <ThemedText accessibilityRole="header" style={styles.title}>{title}</ThemedText>
        {description && <ThemedText type="small" themeColor="textSecondary">{description}</ThemedText>}
      </View>
      {account && <SignOutButton compact />}
    </View>
  );
}

export function Surface({ children, compact = false }: { children: ReactNode; compact?: boolean }) {
  const theme = useTheme();
  return <View style={[styles.surface, compact && styles.compactSurface, { backgroundColor: theme.backgroundElement, borderColor: theme.border }]}>{children}</View>;
}

export function ScreenMessage({ children, loading = false, error = false }: {
  children: ReactNode;
  loading?: boolean;
  error?: boolean;
}) {
  const theme = useTheme();
  return (
    <Surface>
      <View style={styles.message}>
        {loading && <ActivityIndicator color={theme.accent} />}
        <ThemedText
          type="small"
          accessibilityRole={error ? 'alert' : undefined}
          accessibilityLiveRegion="polite"
          style={[styles.messageText, { color: error ? theme.error : theme.textSecondary }]}
        >
          {children}
        </ThemedText>
      </View>
    </Surface>
  );
}

export function StatusBadge({ status }: { status: string }) {
  const tone = statusColors[status] ?? statusColors.Submitted;
  return <ThemedText type="smallBold" style={[styles.badge, tone]}>{status}</ThemedText>;
}

const statusColors: Record<string, { color: string; backgroundColor: string }> = {
  Submitted: { color: '#753B0B', backgroundColor: '#FCE8C6' },
  Assigned: { color: '#20466C', backgroundColor: '#DFEDFC' },
  'In Progress': { color: '#0F4F50', backgroundColor: '#D5EEEE' },
  Resolved: { color: '#245438', backgroundColor: '#DDF2E4' },
};

export function SummaryCounts({ items }: { items: { label: string; count: number }[] }) {
  const theme = useTheme();
  return (
    <View style={styles.counts}>
      {items.map(({ label, count }) => (
        <View key={label} style={[styles.count, { borderColor: theme.border, backgroundColor: theme.backgroundElement }]}>
          <ThemedText style={[styles.number, { color: theme.accent }]}>{count}</ThemedText>
          <ThemedText type="small" themeColor="textSecondary">{label}</ThemedText>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-start', gap: 8, paddingVertical: 8 },
  heading: { flexGrow: 1, flexBasis: 180, gap: 4 },
  brand: { fontSize: 15, lineHeight: 22, color: palette.brand, fontWeight: '800' },
  title: { fontSize: 29, lineHeight: 36, letterSpacing: -0.55, fontWeight: '800' },
  surface: { borderWidth: 1, borderRadius: 14, padding: Spacing.three, gap: 10 },
  compactSurface: { paddingVertical: 4 },
  message: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  messageText: { flex: 1 },
  badge: { alignSelf: 'flex-start', paddingHorizontal: 9, paddingVertical: 3, borderRadius: 8, fontSize: 12 },
  counts: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  count: { flexGrow: 1, flexBasis: 88, borderWidth: 1, borderRadius: 12, padding: 10, gap: 3 },
  number: { fontSize: 23, lineHeight: 28, fontWeight: '800' },
});
