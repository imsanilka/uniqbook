import { getFirestore, FieldValue } from "firebase-admin/firestore";
import { onCall, HttpsError } from "firebase-functions/v2/https";

const categories = ["Academic", "IT Support", "Facilities", "Administration", "Other"] as const;
const requestTypes = ["Question", "Report Issue"] as const;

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
    transaction.create(requestRef, {
      ...(anonymous ? {} : { userId: uid }),
      title: title.trim(),
      description: description.trim(),
      requestType,
      category,
      anonymous,
      status: "Submitted",
      assignedTeamId: null,
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    });
    transaction.create(ownerRef, {
      ownerUid: uid,
      createdAt: FieldValue.serverTimestamp(),
    });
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
