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
