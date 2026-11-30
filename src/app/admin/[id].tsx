import { useCallback, useEffect, useRef, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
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
      setMessage("Request status updated.");
      await load();
    } catch (error) {
      console.error(error);
      setMessage("That status transition is not allowed or could not be saved.");
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <View style={styles.center}><ActivityIndicator size="large" color="#0D5664" /><Text style={styles.muted}>Loading request...</Text></View>;
  if (!request) return <View style={styles.center}><Text style={styles.title}>Request unavailable</Text><Text style={styles.muted}>{message || "Request not found."}</Text></View>;

  return (
    <>
      <Stack.Screen options={{ title: request.id }} />
      <ScrollView style={styles.container} contentContainerStyle={styles.content}>
        <Text style={styles.eyebrow}>REQUEST DETAILS</Text>
        <Text style={styles.title}>{request.title}</Text>
        <View style={styles.card}>
          <Text style={styles.label}>Request ID</Text><Text style={styles.value}>{request.id}</Text>
          <Text style={styles.label}>Description</Text><Text style={styles.value}>{request.description}</Text>
          <Text style={styles.label}>Category and type</Text><Text style={styles.value}>{request.category} · {request.requestType}</Text>
          <Text style={styles.label}>Submission</Text><Text style={styles.value}>{request.anonymous ? "Anonymous" : "Identified"}</Text>
          <Text style={styles.label}>Current status</Text><Text style={styles.value}>{request.status}</Text>
          <Text style={styles.label}>Current team</Text><Text style={styles.value}>{dashboard?.teams.find((team) => team.id === request.assignedTeamId)?.name ?? "Unassigned"}</Text>
        </View>

        <Text style={styles.sectionTitle}>Assign or reroute team</Text>
        <View style={styles.card}>
          {canAssign ? (
            <>
              {dashboard?.teams.map((team) => (
                <Pressable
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
        </View>

        <Text style={styles.sectionTitle}>Update status</Text>
        <View style={styles.card}>
          {[request.status, ...(nextStatuses[request.status] ?? [])].map((status) => <Pressable key={status} disabled={saving} onPress={() => setSelectedStatus(status)} style={[styles.option, selectedStatus === status && styles.selected]}><Text style={[styles.optionText, selectedStatus === status && styles.selectedText]}>{status}</Text></Pressable>)}
          <Pressable disabled={saving || selectedStatus === request.status || !(nextStatuses[request.status] ?? []).includes(selectedStatus)} onPress={() => void saveStatus()} style={[styles.button, (saving || selectedStatus === request.status || !(nextStatuses[request.status] ?? []).includes(selectedStatus)) && styles.disabled]}><Text style={styles.buttonText}>{saving ? "Saving..." : "Save Status"}</Text></Pressable>
        </View>

        <Text style={styles.sectionTitle}>Status history</Text>
        <View style={styles.card}>
          {history.length ? history.map((item) => <View key={item.id} style={styles.historyRow}><Text style={styles.optionText}>{item.previousStatus ?? "Created"} → {item.newStatus ?? "Updated"}</Text><Text style={styles.muted}>{item.assignedTeamId ? `Team: ${item.assignedTeamId}` : ""}</Text></View>) : <Text style={styles.muted}>No status events recorded yet.</Text>}
        </View>
        {message ? <Text style={styles.feedback}>{message}</Text> : null}
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#F4F8F9" }, content: { padding: 20, paddingBottom: 48 }, center: { flex: 1, justifyContent: "center", alignItems: "center", gap: 12 }, eyebrow: { color: "#0D5664", fontSize: 12, fontWeight: "700", letterSpacing: 2 }, title: { color: "#041A29", fontSize: 25, fontWeight: "800", marginTop: 10 }, sectionTitle: { color: "#041A29", fontSize: 19, fontWeight: "700", marginTop: 24, marginBottom: 12 }, card: { backgroundColor: "#fff", padding: 18, borderRadius: 14, gap: 10 }, label: { color: "#64748B", fontSize: 12, fontWeight: "700", marginTop: 8 }, value: { color: "#041A29", fontSize: 15, lineHeight: 22 }, option: { borderWidth: 1, borderColor: "#D5E1E5", borderRadius: 9, padding: 12, gap: 4 }, selected: { borderColor: "#0D5664", backgroundColor: "#EAF2F4" }, optionText: { color: "#041A29", fontWeight: "600" }, selectedText: { color: "#0D5664" }, muted: { color: "#64748B", fontSize: 12 }, button: { backgroundColor: "#0D5664", padding: 14, borderRadius: 10, alignItems: "center", marginTop: 8 }, buttonText: { color: "#fff", fontWeight: "700" }, disabled: { opacity: 0.5 }, historyRow: { paddingVertical: 7, borderBottomWidth: 1, borderBottomColor: "#EAF2F4" }, feedback: { color: "#0D5664", marginTop: 16, fontWeight: "600" },
});
