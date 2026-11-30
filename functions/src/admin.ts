import { createHash } from "node:crypto";
import {
  FieldValue,
  getFirestore,
  type DocumentData,
  type QueryDocumentSnapshot,
} from "firebase-admin/firestore";
import { onCall, HttpsError } from "firebase-functions/v2/https";

import { requireAdmin } from "./auth";
import { queueStatusEmail } from "./email-outbox";

const STATUSES = ["Submitted", "Assigned", "In Progress", "Resolved"] as const;
const CATEGORIES = ["Academic", "IT Support", "Facilities", "Administration", "Other"] as const;
const TRANSITIONS: Record<string, string[]> = {
  Submitted: [],
  Assigned: ["In Progress"],
  "In Progress": ["Resolved"],
  Resolved: [],
};

function requireId(value: unknown, label: string): string {
  if (typeof value !== "string" || !value.trim() || value.includes("/") || value === "." || value === "..") {
    throw new HttpsError("invalid-argument", `Invalid ${label}.`);
  }
  return value.trim();
}

function toMillis(value: unknown): number | null {
  if (value && typeof value === "object" && "toMillis" in value && typeof value.toMillis === "function") {
    return value.toMillis();
  }
  return null;
}

function safeRequest(id: string, data: DocumentData) {
  return {
    id,
    title: typeof data.title === "string" ? data.title : "",
    description: typeof data.description === "string" ? data.description : "",
    category: typeof data.category === "string" ? data.category : "Other",
    requestType: typeof data.requestType === "string" ? data.requestType : "Request",
    status: typeof data.status === "string" ? data.status : "Submitted",
    assignedTeamId: typeof data.assignedTeamId === "string" ? data.assignedTeamId : null,
    anonymous: data.anonymous === true || data.isAnonymous === true,
    createdAt: toMillis(data.createdAt),
    updatedAt: toMillis(data.updatedAt),
  };
}

function requireOwnerUid(owner: DocumentData | undefined, request: DocumentData): string {
  // Compatibility for older identified requests created before requestOwners was added.
  const ownerUid = typeof owner?.ownerUid === "string" ? owner.ownerUid : request.userId;
  if (typeof ownerUid !== "string" || !ownerUid.trim() || ownerUid.includes("/")) {
    throw new HttpsError("failed-precondition", "Request owner record is unavailable.");
  }
  return ownerUid;
}

function notificationId(requestId: string, eventId: string): string {
  return createHash("sha256").update(JSON.stringify(["admin-status", requestId, eventId])).digest("hex");
}

export const verifyAdminRole = onCall(async (call) => {
  await requireAdmin(call.auth?.uid);
  return { isAdmin: true };
});

export const getAdminDashboard = onCall(async (call) => {
  await requireAdmin(call.auth?.uid);
  const db = getFirestore();
  const requests = db.collection("requests");

  const [totalSnapshot, ...statusSnapshots] = await Promise.all([
    requests.count().get(),
    ...STATUSES.map((status) => requests.where("status", "==", status).count().get()),
  ]);

  const categorySnapshots = await Promise.all(
    CATEGORIES.map((category) => requests.where("category", "==", category).count().get())
  );

  const teamSnapshot = await db.collection("teams").get();
  const activeTeams = teamSnapshot.docs
    .filter((document) => document.data().active === true)
    .map((document) => ({
      id: document.id,
      name: typeof document.data().name === "string" ? document.data().name : document.id,
    }));

  const teamCounts = await Promise.all(
    activeTeams.map(async (team) => ({
      ...team,
      requestCount: (await requests.where("assignedTeamId", "==", team.id).count().get()).data().count,
    }))
  );

  const statusCounts = Object.fromEntries(
    STATUSES.map((status, index) => [status, statusSnapshots[index].data().count])
  );
  const categoryCounts = Object.fromEntries(
    CATEGORIES.map((category, index) => [category, categorySnapshots[index].data().count])
  );
  const groupSnapshot = await db.collection("issueGroups").orderBy("requestCount", "desc").limit(10).get();

  return {
    totalRequests: totalSnapshot.data().count,
    statuses: statusCounts,
    categories: categoryCounts,
    teams: teamCounts,
    issueGroups: groupSnapshot.docs.map((group) => ({
      id: group.id,
      category: group.get("category") as string,
      requestCount: group.get("requestCount") as number,
    })),
  };
});

export const getAdminRequests = onCall(async (call) => {
  await requireAdmin(call.auth?.uid);
  const status = call.data?.status;
  const category = call.data?.category;
  const search = typeof call.data?.search === "string" ? call.data.search.trim().toLowerCase() : "";

  if (status && status !== "All" && !STATUSES.includes(status)) {
    throw new HttpsError("invalid-argument", "Invalid status filter.");
  }
  if (category && category !== "All" && !CATEGORIES.includes(category)) {
    throw new HttpsError("invalid-argument", "Invalid category filter.");
  }

  const snapshot = await getFirestore()
    .collection("requests")
    .orderBy("createdAt", "desc")
    .limit(500)
    .get();

  const filtered = snapshot.docs
    .map((document: QueryDocumentSnapshot<DocumentData>) => safeRequest(document.id, document.data()))
    .filter((request) => (!status || status === "All" || request.status === status))
    .filter((request) => (!category || category === "All" || request.category === category))
    .filter((request) => !search || request.id.toLowerCase().includes(search) || request.title.toLowerCase().includes(search));

  return { requests: filtered.slice(0, 200), hasMore: snapshot.size === 500 };
});

export const getAdminRequest = onCall(async (call) => {
  await requireAdmin(call.auth?.uid);
  const requestId = requireId(call.data?.requestId, "request ID");
  const db = getFirestore();
  const requestRef = db.collection("requests").doc(requestId);
  const [request, history] = await Promise.all([
    requestRef.get(),
    requestRef.collection("statusEvents").orderBy("createdAt", "desc").limit(30).get(),
  ]);

  if (!request.exists) throw new HttpsError("not-found", "Request not found.");
  return {
    request: safeRequest(request.id, request.data() ?? {}),
    history: history.docs.map((document) => ({
      id: document.id,
      previousStatus: document.data().previousStatus ?? null,
      newStatus: document.data().newStatus ?? null,
      assignedTeamId: document.data().assignedTeamId ?? null,
      createdAt: toMillis(document.data().createdAt),
    })),
  };
});

export const assignAdminRequest = onCall(async (call) => {
  const admin = await requireAdmin(call.auth?.uid);
  const requestId = requireId(call.data?.requestId, "request ID");
  const teamId = requireId(call.data?.teamId, "team ID");
  const eventId = requireId(call.data?.eventId, "event ID");
  if (!/^[a-zA-Z0-9_-]{16,100}$/.test(eventId)) {
    throw new HttpsError("invalid-argument", "Invalid event ID.");
  }

  const db = getFirestore();
  const requestRef = db.collection("requests").doc(requestId);
  const ownerRef = db.collection("requestOwners").doc(requestId);
  const teamRef = db.collection("teams").doc(teamId);
  const profileRef = db.collection("profiles").doc(admin.uid);
  const eventRef = requestRef.collection("statusEvents").doc(eventId);

  const status = await db.runTransaction(async (transaction) => {
    const [profile, team, request, owner, existingEvent] = await Promise.all([
      transaction.get(profileRef),
      transaction.get(teamRef),
      transaction.get(requestRef),
      transaction.get(ownerRef),
      transaction.get(eventRef),
    ]);

    if (profile.data()?.role !== "admin") throw new HttpsError("permission-denied", "Administrator access required.");
    if (!request.exists) throw new HttpsError("not-found", "Request not found.");
    if (existingEvent.exists) {
      const event = existingEvent.data();
      if (
        event?.action !== "assignment" ||
        event.actorId !== admin.uid ||
        event.assignedTeamId !== teamId ||
        (event.newStatus !== "Assigned" && event.newStatus !== "In Progress")
      ) {
        throw new HttpsError("already-exists", "Event ID is already in use.");
      }
      return event.newStatus;
    }
    if (!team.exists || team.data()?.active !== true) throw new HttpsError("failed-precondition", "Selected team is not active.");

    const data = request.data() ?? {};
    const previousStatus = typeof data.status === "string" ? data.status : null;
    const currentStatus = previousStatus ?? "Submitted";
    if (currentStatus !== "Submitted" && currentStatus !== "Assigned" && currentStatus !== "In Progress") {
      throw new HttpsError("failed-precondition", "Only submitted, assigned, or in-progress requests can be assigned or rerouted.");
    }
    const newStatus = currentStatus === "Submitted" ? "Assigned" : currentStatus;
    const ownerUid = requireOwnerUid(owner.data(), data);
    if (!owner.exists) {
      transaction.create(ownerRef, { ownerUid, createdAt: FieldValue.serverTimestamp() });
    }
    const previousTeamId = typeof data.assignedTeamId === "string" ? data.assignedTeamId : null;

    transaction.update(requestRef, {
      assignedTeamId: teamId,
      status: newStatus,
      updatedAt: FieldValue.serverTimestamp(),
    });
    transaction.create(eventRef, {
      actorId: admin.uid,
      actorRole: "admin",
      action: "assignment",
      previousStatus,
      newStatus,
      previousTeamId,
      assignedTeamId: teamId,
      createdAt: FieldValue.serverTimestamp(),
    });

    const noticeRef = db.collection("users").doc(ownerUid).collection("notifications").doc(notificationId(requestId, eventId));
    transaction.create(noticeRef, {
      requestId,
      title: currentStatus === "Submitted" ? "Request Assigned" : "Request Reassigned",
      message: currentStatus === "Submitted"
        ? "Your request has been assigned to a support team."
        : "Your request has been reassigned to a support team.",
      type: "status",
      createdAt: FieldValue.serverTimestamp(),
      readAt: null,
    });
    queueStatusEmail(transaction, { requestId, ownerUid, eventId, status: newStatus });
    return newStatus;
  });

  return { success: true, requestId, teamId, status, eventId };
});

export const updateAdminRequestStatus = onCall(async (call) => {
  const admin = await requireAdmin(call.auth?.uid);
  const requestId = requireId(call.data?.requestId, "request ID");
  const newStatus = call.data?.status;
  const eventId = requireId(call.data?.eventId, "event ID");
  if (!/^[a-zA-Z0-9_-]{16,100}$/.test(eventId)) throw new HttpsError("invalid-argument", "Invalid event ID.");
  if (typeof newStatus !== "string" || !STATUSES.includes(newStatus as (typeof STATUSES)[number])) {
    throw new HttpsError("invalid-argument", "Invalid status.");
  }

  const db = getFirestore();
  const requestRef = db.collection("requests").doc(requestId);
  const ownerRef = db.collection("requestOwners").doc(requestId);
  const profileRef = db.collection("profiles").doc(admin.uid);
  const eventRef = requestRef.collection("statusEvents").doc(eventId);

  await db.runTransaction(async (transaction) => {
    const [profile, request, owner, existingEvent] = await Promise.all([
      transaction.get(profileRef),
      transaction.get(requestRef),
      transaction.get(ownerRef),
      transaction.get(eventRef),
    ]);
    if (profile.data()?.role !== "admin") throw new HttpsError("permission-denied", "Administrator access required.");
    if (!request.exists) throw new HttpsError("not-found", "Request not found.");
    if (existingEvent.exists) return;

    const data = request.data() ?? {};
    const previousStatus = typeof data.status === "string" ? data.status : "Submitted";
    if (!TRANSITIONS[previousStatus]?.includes(newStatus)) {
      throw new HttpsError("failed-precondition", "That status transition is not allowed.");
    }
    const ownerUid = requireOwnerUid(owner.data(), data);
    if (!owner.exists) {
      transaction.create(ownerRef, { ownerUid, createdAt: FieldValue.serverTimestamp() });
    }

    transaction.update(requestRef, {
      status: newStatus,
      updatedAt: FieldValue.serverTimestamp(),
    });
    transaction.create(eventRef, {
      actorId: admin.uid,
      actorRole: "admin",
      action: "status-update",
      previousStatus,
      newStatus,
      createdAt: FieldValue.serverTimestamp(),
    });

    const noticeRef = db.collection("users").doc(ownerUid).collection("notifications").doc(notificationId(requestId, eventId));
    transaction.create(noticeRef, {
      requestId,
      title: "Request Status Updated",
      message: `Your request status has changed to ${newStatus}.`,
      type: "status",
      createdAt: FieldValue.serverTimestamp(),
      readAt: null,
    });
    queueStatusEmail(transaction, { requestId, ownerUid, eventId, status: newStatus });
  });

  return { success: true, requestId, status: newStatus, eventId };
});
