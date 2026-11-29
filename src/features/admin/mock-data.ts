import type { AdminRequest, AdminAnalytics } from "./admin-types";

export const mockRequests: AdminRequest[] = [
  {
    id: "REQ-001",
    title: "Wi-Fi connection issue",
    description: "Unable to connect to campus Wi-Fi.",
    category: "IT Support",
    status: "Submitted",
    assignedTeamId: null,
    anonymous: false,
    createdAt: "2026-11-28",
  },
  {
    id: "REQ-002",
    title: "Lecture hall maintenance",
    description: "Projector needs maintenance.",
    category: "Facilities",
    status: "Submitted",
    assignedTeamId: null,
    anonymous: true,
    createdAt: "2026-11-27",
  },
  {
    id: "REQ-003",
    title: "Assignment clarification",
    description: "Need clarification about an assignment.",
    category: "Academic",
    status: "Assigned",
    assignedTeamId: "team-academic",
    anonymous: false,
    createdAt: "2026-11-26",
  },
  {
    id: "REQ-004",
    title: "Student portal access",
    description: "Unable to access the student portal.",
    category: "IT Support",
    status: "In Progress",
    assignedTeamId: "team-it",
    anonymous: true,
    createdAt: "2026-11-25",
  },
  {
    id: "REQ-005",
    title: "Registration inquiry",
    description: "Question about course registration.",
    category: "Administration",
    status: "Resolved",
    assignedTeamId: "team-admin",
    anonymous: false,
    createdAt: "2026-11-24",
  },
];

export const mockAnalytics: AdminAnalytics = {
  totalRequests: 5,
  submitted: 2,
  assigned: 1,
  inProgress: 1,
  resolved: 1,
};
