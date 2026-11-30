export type RequestStatus = "Submitted" | "Assigned" | "In Progress" | "Resolved";
export type RequestCategory = "Academic" | "IT Support" | "Facilities" | "Administration" | "Other";

export interface AdminRequest {
  id: string;
  title: string;
  description: string;
  category: string;
  requestType: string;
  status: string;
  assignedTeamId: string | null;
  anonymous: boolean;
  createdAt: number | null;
  updatedAt: number | null;
}

export interface AdminTeam {
  id: string;
  name: string;
  requestCount: number;
}

export interface AdminDashboardData {
  totalRequests: number;
  statuses: Record<RequestStatus, number>;
  categories: Record<RequestCategory, number>;
  teams: AdminTeam[];
  issueGroups: { id: string; category: RequestCategory; requestCount: number }[];
}

export interface AdminRequestHistory {
  id: string;
  previousStatus: string | null;
  newStatus: string | null;
  assignedTeamId: string | null;
  createdAt: number | null;
}
