import { useCallback, useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { useRouter } from "expo-router";

import { getAdminDashboard, getAdminRequests } from "@/features/admin/admin-service";
import type { AdminDashboardData, AdminRequest } from "@/features/admin/admin-types";

const statuses = ["All", "Submitted", "Assigned", "In Progress", "Resolved"];
const categories = ["All", "Academic", "IT Support", "Facilities", "Administration", "Other"];

export default function AdminDashboardScreen() {
  const router = useRouter();
  const [dashboard, setDashboard] = useState<AdminDashboardData | null>(null);
  const [requests, setRequests] = useState<AdminRequest[]>([]);
  const [hasMore, setHasMore] = useState(false);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("All");
  const [category, setCategory] = useState("All");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      const [summary, list] = await Promise.all([
        getAdminDashboard(),
        getAdminRequests({ search, status, category }),
      ]);
      setError("");
      setDashboard(summary);
      setRequests(list.requests);
      setHasMore(list.hasMore);
    } catch (err) {
      console.error(err);
      setError("Unable to load admin data. Check administrator access and Firebase Functions.");
    } finally {
      setLoading(false);
    }
  }, [search, status, category]);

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

  const stats = useMemo(() => [
    ["Total Requests", dashboard?.totalRequests ?? 0],
    ["Submitted", dashboard?.statuses.Submitted ?? 0],
    ["Assigned", dashboard?.statuses.Assigned ?? 0],
    ["In Progress", dashboard?.statuses["In Progress"] ?? 0],
    ["Resolved", dashboard?.statuses.Resolved ?? 0],
  ], [dashboard]);

  if (loading && !dashboard) {
    return <View style={styles.center}><ActivityIndicator size="large" color="#0D5664" /><Text style={styles.muted}>Loading admin dashboard...</Text></View>;
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.eyebrow}>ADMINISTRATION</Text>
      <Text style={styles.title}>Admin Dashboard</Text>
      <Text style={styles.subtitle}>Current request and team statistics.</Text>
      {error ? <View style={styles.errorBox}><Text style={styles.errorText}>{error}</Text><Pressable onPress={() => { setLoading(true); void load(); }}><Text style={styles.retry}>Retry</Text></Pressable></View> : null}

      <View style={styles.statsGrid}>
        {stats.map(([label, value]) => <View key={String(label)} style={styles.statCard}><Text style={styles.statValue}>{value}</Text><Text style={styles.statLabel}>{label}</Text></View>)}
      </View>

      <Text style={styles.sectionTitle}>Category Analytics</Text>
      <View style={styles.card}>
        {categories.slice(1).map((item) => {
          const count = dashboard?.categories[item as keyof AdminDashboardData["categories"]] ?? 0;
          const total = dashboard?.totalRequests ?? 0;
          return <View key={item} style={styles.chartItem}><View style={styles.chartHeader}><Text style={styles.chartLabel}>{item}</Text><Text style={styles.chartValue}>{count}</Text></View><View style={styles.barBackground}><View style={[styles.barFill, { width: `${total ? count / total * 100 : 0}%` }]} /></View></View>;
        })}
      </View>

      <Text style={styles.sectionTitle}>Team Performance</Text>
      <View style={styles.card}>
        {(dashboard?.teams ?? []).length ? dashboard!.teams.map((team) => <View key={team.id} style={styles.teamRow}><Text style={styles.chartLabel}>{team.name}</Text><Text style={styles.chartValue}>{team.requestCount} requests</Text></View>) : <Text style={styles.muted}>No active teams configured.</Text>}
      </View>

      <Text style={styles.sectionTitle}>Common Issue Groups</Text>
      <View style={styles.card}>
        {dashboard?.issueGroups?.length ? dashboard.issueGroups.map((group) => (
          <View key={group.id} style={styles.teamRow}>
            <View>
              <Text style={styles.chartLabel}>{group.category}</Text>
              <Text style={styles.meta}>{group.id}</Text>
            </View>
            <Text style={styles.chartValue}>{group.requestCount} requests</Text>
          </View>
        )) : <Text style={styles.muted}>No similar requests grouped yet.</Text>}
      </View>

      <Text style={styles.sectionTitle}>Request Management</Text>
      <TextInput style={styles.search} placeholder="Search request ID or title" placeholderTextColor="#82919a" value={search} onChangeText={setSearch} autoCapitalize="none" />
      <Text style={styles.filterHeading}>Status</Text>
      <View style={styles.filters}>{statuses.map((item) => <Pressable key={item} onPress={() => setStatus(item)} style={[styles.filter, status === item && styles.activeFilter]}><Text style={[styles.filterText, status === item && styles.activeFilterText]}>{item}</Text></Pressable>)}</View>
      <Text style={styles.filterHeading}>Category</Text>
      <View style={styles.filters}>{categories.map((item) => <Pressable key={item} onPress={() => setCategory(item)} style={[styles.filter, category === item && styles.activeFilter]}><Text style={[styles.filterText, category === item && styles.activeFilterText]}>{item}</Text></Pressable>)}</View>

      {hasMore ? <Text style={styles.muted}>Showing a limited recent request set. Further pagination is needed for a larger archive.</Text> : null}
      {requests.length ? requests.map((request) => <Pressable key={request.id} style={styles.requestCard} onPress={() => router.push(`/admin/${request.id}`)}><View style={styles.requestHeader}><Text style={styles.requestId}>{request.id}</Text><Text style={styles.status}>{request.status}</Text></View><Text style={styles.requestTitle}>{request.title}</Text><Text style={styles.description}>{request.description}</Text><View style={styles.teamRow}><Text style={styles.meta}>{request.category}</Text><Text style={styles.meta}>{request.anonymous ? "Anonymous" : "Identified"}</Text></View><Text style={styles.meta}>Team: {dashboard?.teams.find((team) => team.id === request.assignedTeamId)?.name ?? "Unassigned"}</Text></Pressable>) : <View style={styles.card}><Text style={styles.muted}>No requests match these filters.</Text></View>}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#F4F8F9" }, content: { padding: 20, paddingTop: 36, paddingBottom: 48 }, center: { flex: 1, alignItems: "center", justifyContent: "center", gap: 12 },
  eyebrow: { color: "#0D5664", fontSize: 12, fontWeight: "700", letterSpacing: 2 }, title: { color: "#041A29", fontSize: 30, fontWeight: "800", marginTop: 8 }, subtitle: { color: "#64748B", marginTop: 8 },
  statsGrid: { flexDirection: "row", flexWrap: "wrap", gap: 12, marginTop: 22 }, statCard: { backgroundColor: "#fff", borderRadius: 14, padding: 16, width: "47%", minHeight: 92, justifyContent: "center" }, statValue: { color: "#0D5664", fontSize: 27, fontWeight: "800" }, statLabel: { color: "#64748B", fontSize: 12, marginTop: 5 },
  sectionTitle: { color: "#041A29", fontSize: 19, fontWeight: "700", marginTop: 28, marginBottom: 14 }, card: { backgroundColor: "#fff", borderRadius: 14, padding: 18, gap: 15 }, chartItem: { gap: 8 }, chartHeader: { flexDirection: "row", justifyContent: "space-between" }, chartLabel: { color: "#041A29", fontSize: 13, fontWeight: "600" }, chartValue: { color: "#0D5664", fontSize: 13, fontWeight: "700" }, barBackground: { height: 9, backgroundColor: "#EAF2F4", borderRadius: 10, overflow: "hidden" }, barFill: { height: "100%", backgroundColor: "#0D5664", borderRadius: 10 },
  teamRow: { flexDirection: "row", justifyContent: "space-between", gap: 12 }, search: { backgroundColor: "#fff", borderRadius: 12, borderWidth: 1, borderColor: "#D5E1E5", padding: 14, color: "#041A29" }, filterHeading: { color: "#041A29", fontWeight: "700", marginTop: 15, marginBottom: 8 }, filters: { flexDirection: "row", flexWrap: "wrap", gap: 8 }, filter: { backgroundColor: "#fff", borderWidth: 1, borderColor: "#D5E1E5", borderRadius: 20, paddingHorizontal: 12, paddingVertical: 8 }, activeFilter: { backgroundColor: "#0D5664", borderColor: "#0D5664" }, filterText: { color: "#041A29", fontSize: 12 }, activeFilterText: { color: "#fff" },
  requestCard: { backgroundColor: "#fff", borderRadius: 14, padding: 16, marginTop: 12, gap: 8 }, requestHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" }, requestId: { color: "#0D5664", fontSize: 12, fontWeight: "700" }, status: { color: "#A34F20", fontSize: 12, fontWeight: "700" }, requestTitle: { color: "#041A29", fontSize: 16, fontWeight: "700" }, description: { color: "#64748B", fontSize: 13, lineHeight: 19 }, meta: { color: "#0D5664", fontSize: 12 }, muted: { color: "#64748B" }, errorBox: { backgroundColor: "#FDECEC", padding: 14, borderRadius: 10, marginTop: 16 }, errorText: { color: "#9B2C2C" }, retry: { color: "#0D5664", fontWeight: "700", marginTop: 8 },
});
