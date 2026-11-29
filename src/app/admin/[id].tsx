import { mockRequests } from "@/features/admin/mock-data";
import { Stack, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

const teams = [
  { id: "team-academic", name: "Academic Team" },
  { id: "team-it", name: "IT Support Team" },
  { id: "team-admin", name: "Administration Team" },
];
export default function AdminRequestDetailsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();

  const request = mockRequests.find((item) => item.id === id);
  const [selectedTeam, setSelectedTeam] = useState(
    request?.assignedTeamId ?? "",
  );

  const [assignedTeam, setAssignedTeam] = useState(
    request?.assignedTeamId ?? "",
  );
  const assignedTeamName =
    teams.find((team) => team.id === assignedTeam)?.name ?? "Unassigned";
  const [selectedStatus, setSelectedStatus] = useState(
    request?.status ?? "Submitted",
  );
  const [savedStatus, setSavedStatus] = useState(
    request?.status ?? "Submitted",
  );
  if (!request) {
    return (
      <View style={styles.container}>
        <Text style={styles.title}>Request not found</Text>
        <Text style={styles.description}>
          The requested record could not be found.
        </Text>
      </View>
    );
  }

  return (
    <>
      <Stack.Screen options={{ title: request.id }} />
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.content}
      >
        <Text style={styles.eyebrow}>REQUEST DETAILS</Text>
        <Text style={styles.title}>{request.title}</Text>

        <View style={styles.card}>
          <Text style={styles.label}>Request ID</Text>
          <Text style={styles.value}>{request.id}</Text>
          <Text style={styles.label}>Status</Text>
          <Text style={styles.value}>{savedStatus}</Text>
          {["Submitted", "Assigned", "In Progress", "Resolved"].map(
            (status) => (
              <Pressable
                key={status}
                onPress={() =>
                  setSelectedStatus(
                    status as
                      | "Submitted"
                      | "Assigned"
                      | "In Progress"
                      | "Resolved",
                  )
                }
                style={{
                  padding: 12,
                  marginTop: 8,
                  borderRadius: 8,
                  backgroundColor:
                    selectedStatus === status ? "#EAF2F4" : "#FFFFFF",
                  borderWidth: 1,
                  borderColor:
                    selectedStatus === status ? "#0D5664" : "#D5E1E5",
                }}
              >
                <Text>{status}</Text>
              </Pressable>
            ),
          )}
          <Pressable
            onPress={() => setSavedStatus(selectedStatus)}
            style={{
              backgroundColor: "#0D5664",
              padding: 14,
              borderRadius: 10,
              marginTop: 16,
              alignItems: "center",
            }}
          >
            <Text style={{ color: "#FFFFFF", fontWeight: "700" }}>
              Save Status
            </Text>
          </Pressable>
          <Text style={styles.label}>Category</Text>
          <Text style={styles.value}>{request.category}</Text>
          <Text style={styles.label}>Description</Text>
          <Text style={styles.value}>{request.description}</Text>
          <Text style={styles.label}>Submission Type</Text>
          <Text style={styles.value}>
            {request.anonymous ? "Anonymous" : "Identified"}
          </Text>
          <Text style={styles.label}>Assigned Team</Text>
          <Text style={styles.value}>{assignedTeamName}</Text>
          {teams.map((team) => (
            <Pressable
              key={team.id}
              onPress={() => setSelectedTeam(team.id)}
              style={{
                padding: 12,
                marginTop: 8,
                borderRadius: 8,
                backgroundColor:
                  selectedTeam === team.id ? "#EAF2F4" : "#FFFFFF",
                borderWidth: 1,
                borderColor: selectedTeam === team.id ? "#0D5664" : "#D5E1E5",
              }}
            >
              <Text>{team.name}</Text>
            </Pressable>
          ))}
          <Pressable
            onPress={() => setAssignedTeam(selectedTeam)}
            style={{
              backgroundColor: "#0D5664",
              padding: 14,
              borderRadius: 10,
              marginTop: 16,
              alignItems: "center",
            }}
          >
            <Text style={{ color: "#FFFFFF", fontWeight: "700" }}>
              Save Assignment
            </Text>
          </Pressable>
          <Text style={styles.label}>Created Date</Text>
          <Text style={styles.value}>{request.createdAt}</Text>
        </View>
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F4F8F9",
  },
  content: {
    padding: 20,
  },
  eyebrow: {
    color: "#0D5664",
    fontSize: 12,
    fontWeight: "700",
    letterSpacing: 2,
  },
  title: {
    color: "#041A29",
    fontSize: 24,
    fontWeight: "800",
    marginTop: 12,
  },
  card: {
    backgroundColor: "#FFFFFF",
    borderRadius: 14,
    padding: 18,
    marginTop: 22,
  },
  label: {
    color: "#64748B",
    fontSize: 12,
    fontWeight: "700",
    marginTop: 16,
  },
  value: {
    color: "#041A29",
    fontSize: 15,
    marginTop: 5,
    lineHeight: 22,
  },
  description: {
    color: "#64748B",
    marginTop: 10,
  },
});
