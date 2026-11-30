import { FieldValue, type Firestore, type Transaction } from "firebase-admin/firestore";

export const SIMILARITY_THRESHOLD = 0.65;
const CANDIDATE_LIMIT = 30;
const OPEN_STATUSES = ["Submitted", "Assigned", "In Progress"];

export function requestTokens(title: string, description: string): ReadonlySet<string> {
  const text = `${title.slice(0, 100)} ${description.slice(0, 1000)}`.normalize("NFKC").toLowerCase();
  return new Set(text.match(/[\p{L}\p{N}][\p{L}\p{M}\p{N}]*/gu) ?? []);
}

export function jaccardSimilarity(left: ReadonlySet<string>, right: ReadonlySet<string>): number {
  let shared = 0;
  for (const token of left) {
    if (right.has(token)) shared++;
  }
  const union = left.size + right.size - shared;
  return union ? shared / union : 0;
}

export async function groupSimilarRequest(
  db: Firestore,
  transaction: Transaction,
  request: { category: string; assignedTeamId: string | null; title: string; description: string },
): Promise<string | null> {
  const guard = db.collection("issueGroupingState").doc(request.category);
  // Updating the same document forces concurrent submissions in this category to retry the search.
  await transaction.get(guard);
  const candidates = await transaction.get(db.collection("requests")
    .where("category", "==", request.category)
    .where("status", "in", OPEN_STATUSES)
    .orderBy("createdAt", "desc")
    .limit(CANDIDATE_LIMIT));

  const tokens = requestTokens(request.title, request.description);
  let bestMatch: (typeof candidates.docs)[number] | undefined;
  let bestScore = 0;
  for (const candidate of candidates.docs) {
    const { assignedTeamId, title, description } = candidate.data();
    if ((assignedTeamId ?? null) !== request.assignedTeamId ||
        typeof title !== "string" || typeof description !== "string") continue;

    const score = jaccardSimilarity(tokens, requestTokens(title, description));
    if (score >= SIMILARITY_THRESHOLD && score > bestScore) {
      bestMatch = candidate;
      bestScore = score;
    }
  }

  transaction.set(guard, { updatedAt: FieldValue.serverTimestamp() });
  if (!bestMatch) return null;

  const existingGroupId = bestMatch.get("similarGroupId");
  if (typeof existingGroupId === "string" && existingGroupId.length > 0) {
    transaction.update(db.collection("issueGroups").doc(existingGroupId), {
      requestCount: FieldValue.increment(1),
      updatedAt: FieldValue.serverTimestamp(),
    });
    return existingGroupId;
  }

  const group = db.collection("issueGroups").doc();
  transaction.create(group, {
    category: request.category,
    requestCount: 2,
    createdAt: FieldValue.serverTimestamp(),
    updatedAt: FieldValue.serverTimestamp(),
  });
  transaction.update(bestMatch.ref, { similarGroupId: group.id });
  return group.id;
}
