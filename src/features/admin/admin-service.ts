import { httpsCallable } from "firebase/functions";
import { getFirebaseFunctions } from "@/lib/firebase";
import type { AdminDashboardData, AdminRequest, AdminRequestHistory } from "./admin-types";

function call<TRequest, TResponse>(name: string, data: TRequest) {
  return httpsCallable<TRequest, TResponse>(getFirebaseFunctions(), name)(data).then((result) => result.data);
}

export function createAdminEventId(): string {
  return `adm-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 14)}`;
}

export async function verifyAdminRole(): Promise<boolean> {
  const result = await call<Record<string, never>, { isAdmin: boolean }>("verifyAdminRole", {});
  return result.isAdmin === true;
}

export function getAdminDashboard() {
  return call<Record<string, never>, AdminDashboardData>("getAdminDashboard", {});
}

export function getAdminRequests(filters: { search?: string; status?: string; category?: string } = {}) {
  return call<typeof filters, { requests: AdminRequest[]; hasMore: boolean }>("getAdminRequests", filters);
}

export function getAdminRequest(requestId: string) {
  return call<{ requestId: string }, { request: AdminRequest; history: AdminRequestHistory[] }>("getAdminRequest", { requestId });
}

export function assignAdminRequest(requestId: string, teamId: string) {
  return call<{ requestId: string; teamId: string; eventId: string }, { success: boolean }>(
    "assignAdminRequest",
    { requestId, teamId, eventId: createAdminEventId() }
  );
}

export function updateAdminRequestStatus(requestId: string, status: string) {
  return call<{ requestId: string; status: string; eventId: string }, { success: boolean }>(
    "updateAdminRequestStatus",
    { requestId, status, eventId: createAdminEventId() }
  );
}
