import { NavigationScreen } from '@/components/navigation-screen';
import { PageHeader, ScreenMessage, StatusBadge, Surface } from '@/components/page-elements';
import { useTheme } from '@/hooks/use-theme';
import { palette } from '@/constants/palette';
import { useCallback, useEffect, useRef, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Stack, useLocalSearchParams } from "expo-router";

import { assignAdminRequest, createAdminEventId, getAdminDashboard, getAdminRequest, updateAdminRequestStatus } from "@/features/admin/admin-service";
import type { AdminDashboardData, AdminRequest, AdminRequestHistory } from "@/features/admin/admin-types";

const nextStatuses: Record<string, string[]> = {
  Submitted: [],
  Assigned: ["In Progress"],
  "In Progress": ["Resolved"],
  Resolved: [],
};

export default function AdminRequestDetailsScreen() {
  const theme = useTheme();
  const styles = createStyles(theme);
  const params = useLocalSearchParams<{ id: string }>();
  const requestId = Array.isArray(params.id) ? params.id[0] : params.id;
  const [request, setRequest] = useState<AdminRequest | null>(null);
  const [history, setHistory] = useState<AdminRequestHistory[]>([]);
  const [dashboard, setDashboard] = useState<AdminDashboardData | null>(null);
  const [selectedTeam, setSelectedTeam] = useState("");
  const [selectedStatus, setSelectedStatus] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const assignmentAttempt = useRef<{ requestId: string; teamId: string; eventId: string } | null>(null);
  const canAssign = request?.status === "Submitted" || request?.status === "Assigned" || request?.status === "In Progress";
  const assignmentDisabled = saving || !canAssign || !dashboard?.teams.some((team) => team.id === selectedTeam);

  const load = useCallback(async (successMessage = "") => {
    if (!requestId) return;
    try {
      const [result, summary] = await Promise.all([getAdminRequest(requestId), getAdminDashboard()]);
      setMessage(successMessage);
      setRequest(result.request);
      setHistory(result.history);
      setDashboard(summary);
      setSelectedTeam(result.request.assignedTeamId ?? "");
      setSelectedStatus(result.request.status);
    } catch (error) {
      console.error(error);
      setMessage("Unable to load this request. Check administrator access.");
    } finally {
      setLoading(false);
    }
  }, [requestId]);

  useEffect(() => {
    let active = true;
    // Start the async request after the effect has completed its synchronous phase.
    void Promise.resolve().then(() => {
      if (active) void load();
    });
    return () => {
      active = false;
    };
  }, [load]);

  async function saveAssignment() {
    if (!requestId || assignmentDisabled) return;
    const previousAttempt = assignmentAttempt.current;
    const attempt = previousAttempt && previousAttempt.requestId === requestId && previousAttempt.teamId === selectedTeam
      ? previousAttempt
      : { requestId, teamId: selectedTeam, eventId: createAdminEventId() };
    assignmentAttempt.current = attempt;

    try {
      setSaving(true);
      await assignAdminRequest(attempt.requestId, attempt.teamId, attempt.eventId);
      assignmentAttempt.current = null;
      await load("Team assignment saved.");
    } catch (error) {
      console.error(error);
      setMessage("Unable to assign this request. Check the team and current request status.");
    } finally {
      setSaving(false);
    }
  }

  async function saveStatus() {
    if (!requestId || !selectedStatus || saving || selectedStatus === request?.status) return;
    try {
      setSaving(true);
      await updateAdminRequestStatus(requestId, selectedStatus);
      await load("Request status updated.");
    } catch (error) {
      console.error(error);
      setMessage("That status transition is not allowed or could not be saved.");
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <NavigationScreen><ScreenMessage loading>Loading request…</ScreenMessage></NavigationScreen>;
  if (!request) return <NavigationScreen><PageHeader title="Request unavailable" /><ScreenMessage error>{message || "Request not found."}</ScreenMessage></NavigationScreen>;

  return (
    <>
      <Stack.Screen options={{ title: request.id }} />
      <NavigationScreen>
        <PageHeader title={request.title} />
        <StatusBadge status={request.status} />
        <Surface>
          <Text style={styles.label}>Request ID</Text><Text style={styles.value}>{request.id}</Text>
          <Text style={styles.label}>Description</Text><Text style={styles.value}>{request.description}</Text>
          <Text style={styles.label}>Category and type</Text><Text style={styles.value}>{request.category} · {request.requestType}</Text>
          <Text style={styles.label}>Submission</Text><Text style={styles.value}>{request.anonymous ? "Anonymous" : "Identified"}</Text>
          <Text style={styles.label}>Current team</Text><Text style={styles.value}>{dashboard?.teams.find((team) => team.id === request.assignedTeamId)?.name ?? "Unassigned"}</Text>
        </Surface>

        <Text accessibilityRole="header" style={styles.sectionTitle}>Assign or reroute team</Text>
        <Surface>
          {canAssign ? (
            <>
              {dashboard?.teams.map((team) => (
                <Pressable
                  accessibilityRole="button"
                  accessibilityState={{ selected: selectedTeam === team.id, disabled: saving }}
                  key={team.id}
                  disabled={saving}
                  onPress={() => setSelectedTeam(team.id)}
                  style={[styles.option, selectedTeam === team.id && styles.selected]}
                >
                  <Text style={[styles.optionText, selectedTeam === team.id && styles.selectedText]}>{team.name}</Text>
                  <Text style={styles.muted}>{team.requestCount} requests</Text>
                </Pressable>
              ))}
              {!dashboard?.teams.length ? <Text style={styles.muted}>No active teams are configured in Firestore.</Text> : null}
              <Pressable
                accessibilityRole="button"
                disabled={assignmentDisabled}
                onPress={() => void saveAssignment()}
                style={[styles.button, assignmentDisabled && styles.disabled]}
              >
                <Text style={styles.buttonText}>
                  {saving ? "Saving..." : request.status === "Submitted" ? "Assign Team" : "Reassign Team"}
                </Text>
              </Pressable>
            </>
          ) : (
            <Text style={styles.muted}>Team reassignment is unavailable for this status.</Text>
          )}
        </Surface>

        <Text accessibilityRole="header" style={styles.sectionTitle}>Update status</Text>
        <Surface>
          {[request.status, ...(nextStatuses[request.status] ?? [])].map((status) => <Pressable key={status} accessibilityRole="button" accessibilityState={{ selected: selectedStatus === status, disabled: saving }} disabled={saving} onPress={() => setSelectedStatus(status)} style={[styles.option, selectedStatus === status && styles.selected]}><Text style={[styles.optionText, selectedStatus === status && styles.selectedText]}>{status}</Text></Pressable>)}
          <Pressable accessibilityRole="button" disabled={saving || selectedStatus === request.status || !(nextStatuses[request.status] ?? []).includes(selectedStatus)} onPress={() => void saveStatus()} style={[styles.button, (saving || selectedStatus === request.status || !(nextStatuses[request.status] ?? []).includes(selectedStatus)) && styles.disabled]}><Text style={styles.buttonText}>{saving ? "Saving..." : "Save Status"}</Text></Pressable>
        </Surface>

        <Text accessibilityRole="header" style={styles.sectionTitle}>Status history</Text>
        <Surface>
          {history.length ? history.map((item) => <View key={item.id} style={styles.historyRow}><Text style={styles.optionText}>{item.previousStatus ?? "Created"} → {item.newStatus ?? "Updated"}</Text><Text style={styles.muted}>{item.assignedTeamId ? `Team: ${item.assignedTeamId}` : ""}</Text></View>) : <Text style={styles.muted}>No status events recorded yet.</Text>}
        </Surface>
        {message ? <Text accessibilityLiveRegion="polite" style={styles.feedback}>{message}</Text> : null}
      </NavigationScreen>
    </>
  );
}

const createStyles = (theme: ReturnType<typeof useTheme>) => StyleSheet.create({
  sectionTitle: { color: theme.text, fontSize: 17, fontWeight: '700', marginTop: 6 },
  label: { color: theme.textSecondary, fontSize: 13, fontWeight: '700' },
  value: { color: theme.text, fontSize: 15, lineHeight: 22 },
  option: { borderWidth: 1, borderColor: theme.border, minHeight: 44, borderRadius: 10, padding: 12, gap: 4 },
  selected: { borderColor: theme.accent, backgroundColor: theme.backgroundSelected },
  optionText: { color: theme.text, fontWeight: '600' },
  selectedText: { color: theme.accent },
  muted: { color: theme.textSecondary, fontSize: 13 },
  button: { backgroundColor: palette.brand, minHeight: 48, padding: 14, borderRadius: 12, alignItems: 'center' },
  buttonText: { color: '#FFFFFF', fontWeight: '700' },
  disabled: { opacity: 0.5 },
  historyRow: { paddingVertical: 7, borderBottomWidth: 1, borderBottomColor: theme.border },
  feedback: { color: theme.accent, fontWeight: '600' },
});
