export type RequestStatus =
  | "Submitted"
  | "Assigned"
  | "In Progress"
  | "Resolved";

export type RequestCategory =
  | "Academic"
  | "IT Support"
  | "Facilities"
  | "Administration"
  | "Other";

export interface AdminRequest {
  id: string;
  title: string;
  description: string;
  category: RequestCategory;
  status: RequestStatus;
  assignedTeamId: string | null;
  anonymous: boolean;
  createdAt: string;
}

export interface AdminAnalytics {
  totalRequests: number;
  submitted: number;
  assigned: number;
  inProgress: number;
  resolved: number;
}
