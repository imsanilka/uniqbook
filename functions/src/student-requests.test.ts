import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { deleteApp, initializeApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import type { CallableRequest } from "firebase-functions/v2/https";

import { assignAdminRequest } from "./admin";
import { getStaffRequest } from "./staff-queue";
import { getMyRequest, submitStudentRequest } from "./student-requests";

function call(uid: string, data: unknown): CallableRequest {
  return { auth: { uid }, data } as CallableRequest;
}

test("category routing against the Firestore emulator", {
  skip: !process.env.FIRESTORE_EMULATOR_HOST,
}, async (t) => {
  assert.match(process.env.FIRESTORE_EMULATOR_HOST ?? "", /^(127\.0\.0\.1|localhost):\d+$/);
  process.env.METADATA_SERVER_DETECTION = "none";
  const app = initializeApp({ projectId: `demo-routing-${randomUUID().slice(0, 8)}` });
  t.after(() => deleteApp(app));
  const db = getFirestore(app);
  const category = db.doc("categories/it");
  const team = db.doc("teams/it-support");
  const configuration = { label: "IT Support", active: true, destinationTeamId: team.id };
  const student = "synthetic-student";
  const input = {
    title: "Synthetic LMS issue",
    description: "A synthetic report for routing verification.",
    requestType: "Report Issue",
    category: configuration.label,
    anonymous: true,
    teamId: "another-team",
    assignedTeamId: "another-team",
  };
  const notices = db.collection(`users/${student}/notifications`);
  const outbox = db.collection("mailOutbox");

  await team.set({ active: true });
  await category.set(configuration);
  await db.doc("teams/another-team").set({ active: true });
  await db.doc("profiles/it-staff").set({ role: "staff", teamId: team.id });
  await db.doc("profiles/other-staff").set({ role: "staff", teamId: "another-team" });
  await db.doc("profiles/admin").set({ role: "admin" });

  await t.test("assigns using the selected category and preserves access and reassignment", async () => {
    const { requestId } = await submitStudentRequest.run(call(student, input));
    const request = db.doc(`requests/${requestId}`);
    const [stored, owner, event, notifications, emails] = await Promise.all([
      request.get(),
      db.doc(`requestOwners/${requestId}`).get(),
      request.collection("statusEvents").doc("auto-routing").get(),
      notices.where("requestId", "==", requestId).get(),
      outbox.where("requestId", "==", requestId).get(),
    ]);
    assert.equal(stored.get("status"), "Assigned");
    assert.equal(stored.get("assignedTeamId"), team.id);
    assert.equal(stored.get("userId"), undefined);
    assert.equal(owner.get("ownerUid"), student);
    assert.equal(event.get("actorRole"), "system");
    assert.equal(event.get("previousStatus"), "Submitted");
    assert.equal(event.get("newStatus"), "Assigned");
    assert.equal(event.get("assignedTeamId"), team.id);
    assert.equal(notifications.size, 1);
    assert.equal(notifications.docs[0].get("type"), "status");
    assert.equal(emails.size, 1);
    assert.equal(emails.docs[0].get("eventId"), event.id);
    assert.equal(emails.docs[0].get("recipientUid"), student);
    assert.equal(emails.docs[0].get("requestStatus"), "Assigned");
    assert.equal(emails.docs[0].get("deliveryState"), "pending");

    const requestInput = { requestId };
    const staffView = await getStaffRequest.run(call("it-staff", requestInput));
    assert.equal(staffView.assignedTeamId, team.id);
    assert.ok(!JSON.stringify(staffView).includes(student));
    await assert.rejects(getStaffRequest.run(call("other-staff", requestInput)), { code: "permission-denied" });
    const studentView = await getMyRequest.run(call(student, requestInput));
    assert.equal(studentView.request.status, "Assigned");
    assert.ok(!("assignedTeamId" in studentView.request));
    await assert.rejects(getMyRequest.run(call("other-student", requestInput)), { code: "not-found" });
    const assignment = await assignAdminRequest.run(call("admin", {
      requestId,
      teamId: "another-team",
      eventId: "test-reassignment",
    }));
    assert.equal(assignment.status, "Assigned");
    assert.equal((await request.get()).get("assignedTeamId"), "another-team");
    await assert.rejects(getStaffRequest.run(call("it-staff", requestInput)), { code: "permission-denied" });
    await getStaffRequest.run(call("other-staff", requestInput));
    await getMyRequest.run(call(student, requestInput));
  });

  const fallbackCases = [
    { name: "missing category", route: null },
    { name: "inactive category", route: { ...configuration, active: false } },
    { name: "missing destination", route: { label: configuration.label, active: true } },
    { name: "invalid destination ID", route: { ...configuration, destinationTeamId: "teams/another-team" } },
    { name: "missing team", route: { ...configuration, destinationTeamId: "missing-team" } },
    { name: "inactive team", route: configuration, teamActive: false },
    { name: "ambiguous category", route: configuration, duplicate: true },
  ];

  for (const scenario of fallbackCases) {
    await t.test(`leaves the request Submitted for ${scenario.name}`, async () => {
      if (scenario.route) await category.set(scenario.route);
      else await category.delete();
      await team.set({ active: scenario.teamActive ?? true });
      if (scenario.duplicate) {
        await db.doc("categories/duplicate").set({ ...configuration, active: false });
      }

      const { requestId } = await submitStudentRequest.run(call(student, input));
      const request = db.doc(`requests/${requestId}`);
      const stored = await request.get();
      assert.equal(stored.get("status"), "Submitted");
      assert.equal(stored.get("assignedTeamId"), null);
      assert.equal((await db.doc(`requestOwners/${requestId}`).get()).get("ownerUid"), student);
      assert.ok((await request.collection("statusEvents").get()).empty);
      assert.ok((await notices.where("requestId", "==", requestId).get()).empty);
      assert.ok((await outbox.where("requestId", "==", requestId).get()).empty);
    });
  }
});
