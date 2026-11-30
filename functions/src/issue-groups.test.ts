import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { deleteApp, initializeApp } from "firebase-admin/app";
import { getFirestore, Timestamp } from "firebase-admin/firestore";
import type { CallableRequest } from "firebase-functions/v2/https";

import { getAdminDashboard, getAdminRequest } from "./admin";
import { jaccardSimilarity, requestTokens, SIMILARITY_THRESHOLD } from "./issue-groups";
import { getStaffRequest } from "./staff-queue";
import { getMyRequest, submitStudentRequest } from "./student-requests";

const report = {
  title: "LMS upload failure",
  description: "Course file upload shows timeout",
  category: "IT Support",
  requestType: "Report Issue",
  anonymous: true,
};
const similar = { title: "LMS upload timeout", description: "Course file upload shows error" };
const unrelated = { title: "Library printer jam", description: "Paper is stuck inside the tray" };

test("normalizes text and distinguishes synthetic matches from unrelated reports", () => {
  const reference = requestTokens(report.title, report.description);
  const equivalent = requestTokens("ＬＭＳ, UPLOAD: failure", "course file upload shows timeout!");
  assert.equal(jaccardSimilarity(reference, equivalent), 1);
  const closeScore = jaccardSimilarity(reference, requestTokens(similar.title, similar.description));
  assert.equal(closeScore, 6 / 8);
  assert.ok(closeScore >= SIMILARITY_THRESHOLD);
  const partialScore = jaccardSimilarity(reference, requestTokens("LMS upload", "Course file"));
  assert.equal(partialScore, 4 / 7);
  assert.ok(partialScore < SIMILARITY_THRESHOLD);
  assert.equal(jaccardSimilarity(reference, requestTokens(unrelated.title, unrelated.description)), 0);
  assert.equal(jaccardSimilarity(requestTokens("?!", "..."), new Set()), 0);
});

function call(uid: string, data: unknown): CallableRequest {
  return { auth: { uid }, data } as CallableRequest;
}

test("issue grouping against the Firestore emulator", {
  skip: !process.env.FIRESTORE_EMULATOR_HOST,
}, async (t) => {
  assert.match(process.env.FIRESTORE_EMULATOR_HOST ?? "", /^(127\.0\.0\.1|localhost):\d+$/);
  process.env.METADATA_SERVER_DETECTION = "none";
  const app = initializeApp({ projectId: `demo-grouping-${randomUUID().slice(0, 8)}` });
  t.after(() => deleteApp(app));
  const db = getFirestore(app);
  const groups = db.collection("issueGroups");
  const student = "synthetic-student";
  const otherStudent = "synthetic-other-student";
  const admin = "synthetic-admin";
  const staff = "synthetic-staff";

  async function submit(changes: Partial<typeof report> = {}, uid = student) {
    const result = await submitStudentRequest.run(call(uid, { ...report, ...changes }));
    return db.collection("requests").doc(result.requestId);
  }

  await Promise.all([
    db.doc("categories/it").set({ label: report.category, active: true, destinationTeamId: "it" }),
    db.doc("teams/it").set({ active: true }),
    db.doc("teams/other").set({ active: true }),
    db.doc(`profiles/${admin}`).set({ role: "admin" }),
    db.doc(`profiles/${staff}`).set({ role: "staff", teamId: "it" }),
    db.doc("profiles/other-staff").set({ role: "staff", teamId: "other" }),
  ]);

  await t.test("groups similar requests and reuses a group without widening access", async () => {
    const first = await submit();
    const second = await submit(similar, otherStudent);
    const groupId = (await first.get()).get("similarGroupId");
    assert.equal(typeof groupId, "string");
    assert.equal((await second.get()).get("similarGroupId"), groupId);
    assert.equal((await groups.doc(groupId).get()).get("requestCount"), 2);
    const third = await submit();
    assert.equal((await third.get()).get("similarGroupId"), groupId);
    assert.equal((await groups.doc(groupId).get()).get("requestCount"), 3);

    const stored = await second.get();
    assert.equal(stored.get("userId"), undefined);
    assert.equal(stored.get("assignedTeamId"), "it");
    assert.equal(stored.get("status"), "Assigned");
    assert.equal((await db.doc(`requestOwners/${second.id}`).get()).get("ownerUid"), otherStudent);
    const details = { requestId: second.id };
    await assert.rejects(getMyRequest.run(call(student, details)), { code: "not-found" });
    const own = await getMyRequest.run(call(otherStudent, details));
    assert.ok(!("similarGroupId" in own.request));
    const staffView = await getStaffRequest.run(call(staff, details));
    assert.ok(!("similarGroupId" in staffView));
    assert.ok(!JSON.stringify(staffView).includes(otherStudent));
    await assert.rejects(getStaffRequest.run(call("other-staff", details)), { code: "permission-denied" });

    const dashboard = await getAdminDashboard.run(call(admin, {}));
    assert.deepEqual(dashboard.issueGroups, [{ id: groupId, category: report.category, requestCount: 3 }]);
    for (const uid of [staff, student]) {
      await assert.rejects(getAdminDashboard.run(call(uid, {})), { code: "permission-denied" });
    }
    const timeline = (await getAdminRequest.run(call(admin, details))).history;
    assert.equal(timeline[0].id, "auto-routing");
    assert.equal(timeline[0].previousStatus, "Submitted");
    assert.equal(timeline[0].newStatus, "Assigned");
    assert.equal(timeline[0].assignedTeamId, "it");
  });

  await t.test("leaves unrelated requests and requests in other categories separate", async () => {
    const different = await submit(unrelated);
    const otherCategory = await submit({ category: "Academic" });
    assert.equal((await different.get()).get("similarGroupId"), undefined);
    assert.equal((await otherCategory.get()).get("similarGroupId"), undefined);
    assert.equal((await otherCategory.get()).get("status"), "Submitted");
    const otherUnassignedCategory = await submit({ category: "Facilities" });
    assert.equal((await otherUnassignedCategory.get()).get("similarGroupId"), undefined);
    assert.equal((await groups.get()).size, 1);
  });

  await t.test("does not match requests currently assigned to a different team", async () => {
    await db.doc("categories/academic").set({ label: "Academic", active: true, destinationTeamId: "other" });
    const newAcademic = await submit({ category: "Academic" });
    assert.equal((await newAcademic.get()).get("similarGroupId"), undefined);
    assert.equal((await newAcademic.get()).get("assignedTeamId"), "other");
  });

  await t.test("ignores matching resolved requests even if newer than open ones", async () => {
    const category = "Other";
    const resolved = await submit({ category });
    await resolved.update({ status: "Resolved" });
    const firstOpen = await submit({ category });
    assert.equal((await firstOpen.get()).get("similarGroupId"), undefined);
    const newerResolved = await submit({ category, ...unrelated });
    await newerResolved.update({ title: report.title, description: report.description, status: "Resolved" });
    const secondOpen = await submit({ category });
    const groupId = (await secondOpen.get()).get("similarGroupId");
    assert.equal(typeof groupId, "string");
    assert.equal((await firstOpen.get()).get("similarGroupId"), groupId);
    for (const closed of [resolved, newerResolved]) {
      assert.equal((await closed.get()).get("similarGroupId"), undefined);
    }
    await Promise.all([firstOpen.update({ status: "Resolved" }), secondOpen.update({ status: "Resolved" })]);
    const reopenedIssue = await submit({ category });
    assert.equal((await reopenedIssue.get()).get("similarGroupId"), undefined);
    assert.equal((await groups.doc(groupId).get()).get("requestCount"), 2);
  });

  await t.test("limits candidate matching to the newest 30 open requests", async () => {
    const category = "Facilities";
    const target = { title: "Science hall elevator stalled", description: "Elevator doors stopped between floors" };
    const requests = db.collection("requests");
    const batch = db.batch();
    batch.create(requests.doc("old-elevator-report"), {
      ...target, category, status: "Submitted", assignedTeamId: null, createdAt: Timestamp.fromMillis(1),
    });
    for (let index = 0; index < 30; index++) {
      batch.create(requests.doc(), {
        ...unrelated, category, status: "Submitted", assignedTeamId: null,
        createdAt: Timestamp.fromMillis(index + 2),
      });
    }
    await batch.commit();
    const latest = await submit({ category, ...target });
    assert.equal((await latest.get()).get("similarGroupId"), undefined);
    assert.equal((await requests.doc("old-elevator-report").get()).get("similarGroupId"), undefined);
  });

  await t.test("serializes concurrent first submissions and keeps exact counts", async () => {
    const category = "Administration";
    const concurrent = await Promise.all([submit({ category }), submit({ category }), submit({ category })]);
    const documents = await Promise.all(concurrent.map((request) => request.get()));
    const groupId = documents[0].get("similarGroupId");
    assert.equal(typeof groupId, "string");
    assert.ok(documents.every((request) => request.get("similarGroupId") === groupId));
    assert.ok(documents.every((request) => request.get("status") === "Submitted" &&
      request.get("assignedTeamId") === null));
    const existing = await groups.where("category", "==", category).get();
    assert.equal(existing.size, 1);
    assert.equal(existing.docs[0].get("requestCount"), documents.length);
  });
});
