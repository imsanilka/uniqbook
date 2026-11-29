import { useRouter } from "expo-router";
import { useState } from "react";
import {
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    View,
} from "react-native";

import { mockAnalytics, mockRequests } from "@/features/admin/mock-data";

export default function AdminDashboardScreen() {
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [categoryFilter, setCategoryFilter] = useState("All");
  const router = useRouter();
  const analytics = mockAnalytics;

  const stats = [
    { label: "Total Requests", value: analytics.totalRequests },
    { label: "Submitted", value: analytics.submitted },
    { label: "Assigned", value: analytics.assigned },
    { label: "In Progress", value: analytics.inProgress },
    { label: "Resolved", value: analytics.resolved },
  ];

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.eyebrow}>ADMINISTRATION</Text>
      <Text style={styles.title}>Admin Dashboard</Text>
      <Text style={styles.subtitle}>
        Overview of student requests and their current status.
      </Text>

      <View style={styles.notice}>
        <Text style={styles.noticeText}>
          Development Preview · Using mock data only
        </Text>
      </View>

      <View style={styles.statsGrid}>
        {stats.map((item) => (
          <View key={item.label} style={styles.statCard}>
            <Text style={styles.statValue}>{item.value}</Text>
            <Text style={styles.statLabel}>{item.label}</Text>
          </View>
        ))}
      </View>
      <Text style={styles.sectionTitle}>Request Status Overview</Text>

      <View style={styles.chartCard}>
        {[
          { label: "Submitted", value: analytics.submitted },
          { label: "Assigned", value: analytics.assigned },
          { label: "In Progress", value: analytics.inProgress },
          { label: "Resolved", value: analytics.resolved },
        ].map((item) => (
          <View key={item.label} style={styles.chartItem}>
            <View style={styles.chartHeader}>
              <Text style={styles.chartLabel}>{item.label}</Text>
              <Text style={styles.chartValue}>{item.value}</Text>
            </View>

            <View style={styles.barBackground}>
              <View
                style={[
                  styles.barFill,
                  {
                    width: `${
                      analytics.totalRequests > 0
                        ? (item.value / analytics.totalRequests) * 100
                        : 0
                    }%`,
                  },
                ]}
              />
            </View>
          </View>
        ))}
      </View>
      <Text style={styles.sectionTitle}>Category Analytics</Text>

      <View style={styles.chartCard}>
        {(
          [
            "Academic",
            "IT Support",
            "Facilities",
            "Administration",
            "Other",
          ] as const
        ).map((category) => {
          const count = mockRequests.filter(
            (request) => request.category === category,
          ).length;

          return (
            <View key={category} style={styles.chartItem}>
              <View style={styles.chartHeader}>
                <Text style={styles.chartLabel}>{category}</Text>
                <Text style={styles.chartValue}>{count}</Text>
              </View>

              <View style={styles.barBackground}>
                <View
                  style={[
                    styles.barFill,
                    {
                      width: `${
                        mockRequests.length > 0
                          ? (count / mockRequests.length) * 100
                          : 0
                      }%`,
                    },
                  ]}
                />
              </View>
            </View>
          );
        })}
      </View>
      <TextInput
        style={styles.searchInput}
        placeholder="Search by request ID or title..."
        value={searchQuery}
        onChangeText={setSearchQuery}
        autoCapitalize="none"
      />
      <Text style={styles.sectionTitle}>Filter by Category</Text>

      <View style={styles.filterContainer}>
        {[
          "All",
          "Academic",
          "IT Support",
          "Facilities",
          "Administration",
          "Other",
        ].map((category) => (
          <Pressable
            key={category}
            onPress={() => setCategoryFilter(category)}
            style={[
              styles.filterButton,
              categoryFilter === category && styles.activeFilterButton,
            ]}
          >
            <Text
              style={[
                styles.filterButtonText,
                categoryFilter === category && styles.activeFilterButtonText,
              ]}
            >
              {category}
            </Text>
          </Pressable>
        ))}
      </View>

      <Text style={styles.sectionTitle}>Filter by Status</Text>

      <View style={styles.filterContainer}>
        {["All", "Submitted", "Assigned", "In Progress", "Resolved"].map(
          (status) => (
            <Pressable
              key={status}
              onPress={() => setStatusFilter(status)}
              style={[
                styles.filterButton,
                statusFilter === status && styles.activeFilterButton,
              ]}
            >
              <Text
                style={[
                  styles.filterButtonText,
                  statusFilter === status && styles.activeFilterButtonText,
                ]}
              >
                {status}
              </Text>
            </Pressable>
          ),
        )}
      </View>
      <Text style={styles.sectionTitle}>Recent Requests</Text>
      {mockRequests.filter((request) => {
        const query = searchQuery.toLowerCase().trim();

        const matchesSearch =
          request.id.toLowerCase().includes(query) ||
          request.title.toLowerCase().includes(query);

        const matchesStatus =
          statusFilter === "All" || request.status === statusFilter;

        const matchesCategory =
          categoryFilter === "All" || request.category === categoryFilter;

        return matchesSearch && matchesStatus && matchesCategory;
      }).length === 0 ? (
        <View style={styles.requestCard}>
          <Text style={styles.description}>No requests found.</Text>
        </View>
      ) : (
        mockRequests
          .filter((request) => {
            const query = searchQuery.toLowerCase().trim();

            const matchesSearch =
              request.id.toLowerCase().includes(query) ||
              request.title.toLowerCase().includes(query);

            const matchesStatus =
              statusFilter === "All" || request.status === statusFilter;

            const matchesCategory =
              categoryFilter === "All" || request.category === categoryFilter;

            return matchesSearch && matchesStatus && matchesCategory;
          })
          .map((request) => (
            <Pressable
              key={request.id}
              style={styles.requestCard}
              onPress={() => router.push(`/admin/${request.id}`)}
            >
              <View style={styles.requestHeader}>
                <Text style={styles.requestId}>{request.id}</Text>
                <Text style={styles.status}>{request.status}</Text>
              </View>

              <Text style={styles.requestTitle}>{request.title}</Text>
              <Text style={styles.description}>{request.description}</Text>

              <View style={styles.metaRow}>
                <Text style={styles.meta}>Category: {request.category}</Text>
                <Text style={styles.meta}>
                  {request.anonymous ? "Anonymous" : "Identified"}
                </Text>
              </View>

              <View style={styles.metaRow}>
                <Text style={styles.meta}>
                  Team: {request.assignedTeamId ?? "Unassigned"}
                </Text>
                <Text style={styles.date}>{request.createdAt}</Text>
              </View>
            </Pressable>
          ))
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F4F8F9",
  },
  content: {
    padding: 20,
    paddingTop: 40,
    paddingBottom: 50,
  },
  eyebrow: {
    color: "#0D5664",
    fontSize: 12,
    fontWeight: "700",
    letterSpacing: 2,
  },
  title: {
    color: "#041A29",
    fontSize: 30,
    fontWeight: "800",
    marginTop: 8,
  },
  subtitle: {
    color: "#64748B",
    fontSize: 14,
    marginTop: 8,
    lineHeight: 21,
  },
  notice: {
    backgroundColor: "#FFF3E8",
    borderRadius: 10,
    padding: 12,
    marginTop: 22,
  },
  noticeText: {
    color: "#A34F20",
    fontSize: 12,
    fontWeight: "700",
  },
  sectionTitle: {
    color: "#041A29",
    fontSize: 19,
    fontWeight: "700",
    marginTop: 28,
    marginBottom: 14,
  },
  statsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
  },
  statCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 14,
    padding: 16,
    width: "47%",
    minHeight: 100,
    justifyContent: "center",
  },
  statValue: {
    color: "#0D5664",
    fontSize: 28,
    fontWeight: "800",
  },
  statLabel: {
    color: "#64748B",
    fontSize: 12,
    marginTop: 5,
  },
  requestCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 14,
    padding: 16,
    marginBottom: 12,
  },
  requestHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  requestId: {
    color: "#0D5664",
    fontSize: 12,
    fontWeight: "700",
  },
  status: {
    color: "#A34F20",
    fontSize: 11,
    fontWeight: "700",
  },
  requestTitle: {
    color: "#041A29",
    fontSize: 16,
    fontWeight: "700",
    marginTop: 12,
  },
  description: {
    color: "#64748B",
    fontSize: 13,
    marginTop: 6,
    lineHeight: 19,
  },
  metaRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 14,
  },
  meta: {
    color: "#0D5664",
    fontSize: 12,
    fontWeight: "600",
  },
  date: {
    color: "#94A3B8",
    fontSize: 11,
    marginTop: 12,
  },
  chartCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 14,
    padding: 18,
    gap: 20,
  },
  chartItem: {
    gap: 9,
  },
  chartHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
  chartLabel: {
    color: "#041A29",
    fontSize: 13,
    fontWeight: "600",
  },
  chartValue: {
    color: "#0D5664",
    fontSize: 13,
    fontWeight: "700",
  },
  barBackground: {
    height: 10,
    backgroundColor: "#EAF2F4",
    borderRadius: 10,
    overflow: "hidden",
  },
  barFill: {
    height: "100%",
    backgroundColor: "#0D5664",
    borderRadius: 10,
  },
  searchInput: {
    backgroundColor: "#FFFFFF",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#D5E1E5",
    padding: 14,
    fontSize: 14,
    marginBottom: 16,
    color: "#041A29",
  },
  filterContainer: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginBottom: 16,
  },
  filterButton: {
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#D5E1E5",
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 9,
  },
  activeFilterButton: {
    backgroundColor: "#0D5664",
    borderColor: "#0D5664",
  },
  filterButtonText: {
    color: "#041A29",
    fontSize: 12,
    fontWeight: "600",
  },
  activeFilterButtonText: {
    color: "#FFFFFF",
  },
});
