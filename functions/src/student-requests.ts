import { createHash } from "node:crypto";
import { getFirestore, FieldValue, type Firestore, type Transaction } from "firebase-admin/firestore";
import { onCall, HttpsError } from "firebase-functions/v2/https";

import { queueStatusEmail } from "./email-outbox";
import { groupSimilarRequest } from "./issue-groups";

const categories = ["Academic", "IT Support", "Facilities", "Administration", "Other"] as const;
const requestTypes = ["Question", "Report Issue"] as const;

async function resolveDestination(db: Firestore, transaction: Transaction, category: string) {
  const matches = await transaction.get(db.collection("categories").where("label", "==", category).limit(2));
  if (matches.size !== 1) return null;

  const configuration = matches.docs[0].data();
  const teamId = configuration.destinationTeamId;
  if (
    configuration.active !== true ||
    typeof teamId !== "string" ||
    !teamId ||
    teamId !== teamId.trim() ||
    teamId.includes("/") ||
    teamId === "." ||
    teamId === ".." ||
    /^__.*__$/.test(teamId) ||
    Buffer.byteLength(teamId) > 1500
  ) {
    return null;
  }

  const team = await transaction.get(db.collection("teams").doc(teamId));
  return team.data()?.active === true ? teamId : null;
}

export const submitStudentRequest = onCall(async (call) => {
  const uid = call.auth?.uid;
  if (!uid) {
    throw new HttpsError("unauthenticated", "Please sign in first.");
  }

  const { title, description, requestType, category, anonymous } = call.data ?? {};
  if (typeof title !== "string" || title.trim().length < 5 || title.trim().length > 100) {
    throw new HttpsError("invalid-argument", "Subject must contain 5 to 100 characters.");
  }
  if (typeof description !== "string" || description.trim().length < 10 || description.trim().length > 1000) {
    throw new HttpsError("invalid-argument", "Description must contain 10 to 1000 characters.");
  }
  if (typeof requestType !== "string" || !requestTypes.includes(requestType as (typeof requestTypes)[number])) {
    throw new HttpsError("invalid-argument", "Invalid request type.");
  }
  if (typeof category !== "string" || !categories.includes(category as (typeof categories)[number])) {
    throw new HttpsError("invalid-argument", "Invalid request category.");
  }
  if (typeof anonymous !== "boolean") {
    throw new HttpsError("invalid-argument", "Anonymous selection is required.");
  }

  const db = getFirestore();
  const requestRef = db.collection("requests").doc();
  const ownerRef = db.collection("requestOwners").doc(requestRef.id);

  await db.runTransaction(async (transaction) => {
    const assignedTeamId = await resolveDestination(db, transaction, category);
    const status = assignedTeamId === null ? "Submitted" : "Assigned";
    const content = { title: title.trim(), description: description.trim(), category, assignedTeamId };
    const similarGroupId = await groupSimilarRequest(db, transaction, content);
    transaction.create(requestRef, {
      ...(anonymous ? {} : { userId: uid }),
      ...content,
      requestType,
      anonymous,
      status,
      ...(similarGroupId ? { similarGroupId } : {}),
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    });
    transaction.create(ownerRef, {
      ownerUid: uid,
      createdAt: FieldValue.serverTimestamp(),
    });

    if (assignedTeamId !== null) {
      // This server event ID is shorter than the minimum accepted by admin callables.
      const eventId = "auto-routing";
      transaction.create(requestRef.collection("statusEvents").doc(eventId), {
        actorId: null,
        actorRole: "system",
        action: "assignment",
        previousStatus: "Submitted",
        newStatus: status,
        previousTeamId: null,
        assignedTeamId,
        createdAt: FieldValue.serverTimestamp(),
      });

      const notificationId = createHash("sha256")
        .update(JSON.stringify([requestRef.id, eventId]))
        .digest("hex");
      const notificationRef = db.collection("users").doc(uid).collection("notifications").doc(notificationId);
      transaction.create(notificationRef, {
        requestId: requestRef.id,
        title: "Request Assigned",
        message: "Your request has been assigned to a support team.",
        type: "status",
        createdAt: FieldValue.serverTimestamp(),
        readAt: null,
      });
      queueStatusEmail(transaction, { requestId: requestRef.id, ownerUid: uid, eventId, status });
    }
  });

  return { success: true, requestId: requestRef.id, anonymous };
});

function hasStudentAccess(
  uid: string,
  request: FirebaseFirestore.DocumentData,
  owner: FirebaseFirestore.DocumentSnapshot,
) {
  if (owner.exists) return owner.get("ownerUid") === uid;
  return request.anonymous !== true && request.isAnonymous !== true && request.userId === uid;
}

function studentRequestView(id: string, data: FirebaseFirestore.DocumentData) {
  return {
    id,
    title: data.title,
    description: data.description,
    category: data.category,
    requestType: typeof data.requestType === "string" ? data.requestType : null,
    status: data.status,
    createdAt: data.createdAt?.toMillis?.() ?? null,
  };
}

export const listMyRequests = onCall(async (call) => {
  const uid = call.auth?.uid;
  if (!uid) throw new HttpsError("unauthenticated", "Please sign in first.");

  const db = getFirestore();
  const requests = db.collection("requests");
  const owners = db.collection("requestOwners");

  return db.runTransaction(async (transaction) => {
    const [owned, identified] = await Promise.all([
      transaction.get(owners.where("ownerUid", "==", uid)),
      transaction.get(requests.where("userId", "==", uid)),
    ]);

    const ownerById = new Map<string, FirebaseFirestore.DocumentSnapshot>(
      owned.docs.map((owner) => [owner.id, owner]),
    );
    const requestById = new Map<string, FirebaseFirestore.DocumentSnapshot>(
      identified.docs.map((request) => [request.id, request]),
    );

    const missingRequests = owned.docs
      .filter((owner) => !requestById.has(owner.id))
      .map((owner) => requests.doc(owner.id));
    const uncheckedOwners = identified.docs
      .filter((request) => !ownerById.has(request.id))
      .map((request) => owners.doc(request.id));

    if (missingRequests.length) {
      for (const request of await transaction.getAll(...missingRequests)) {
        requestById.set(request.id, request);
      }
    }
    if (uncheckedOwners.length) {
      for (const owner of await transaction.getAll(...uncheckedOwners)) {
        ownerById.set(owner.id, owner);
      }
    }

    const items = [];
    for (const [id, request] of requestById) {
      const data = request.data();
      const owner = ownerById.get(id);
      if (data && owner && hasStudentAccess(uid, data, owner)) {
        items.push(studentRequestView(id, data));
      }
    }
    items.sort((a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0));
    return { requests: items };
  }, { readOnly: true });
});

export const getMyRequest = onCall(async (call) => {
  const uid = call.auth?.uid;
  if (!uid) throw new HttpsError("unauthenticated", "Please sign in first.");

  const requestId = call.data?.requestId;
  if (
    typeof requestId !== "string" ||
    !requestId.trim() ||
    requestId.includes("/") ||
    requestId === "." ||
    requestId === ".." ||
    /^__.*__$/.test(requestId) ||
    Buffer.byteLength(requestId) > 1500
  ) {
    throw new HttpsError("invalid-argument", "Invalid request ID.");
  }

  const db = getFirestore();
  return db.runTransaction(async (transaction) => {
    const [request, owner] = await transaction.getAll(
      db.collection("requests").doc(requestId),
      db.collection("requestOwners").doc(requestId),
    );
    const data = request.data();
    if (!data || !hasStudentAccess(uid, data, owner)) {
      throw new HttpsError("not-found", "Request unavailable.");
    }
    return { request: studentRequestView(request.id, data) };
  }, { readOnly: true });
});
