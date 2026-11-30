import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  createStatusEmail,
  deliverStatusEmail,
  sendResendEmail,
  ResendRequestError,
  type EmailJob,
  type EmailMessage,
} from "./email-worker";

const job: EmailJob = {
  requestId: "request-123",
  recipientUid: "user-123",
  eventId: "event-1234567890123456",
  requestStatus: "In Progress",
};

const message: EmailMessage = createStatusEmail(job, "student@example.com");

describe("Email Worker", () => {
  it("creates the correct status email and idempotency key", () => {
    assert.equal(message.to, "student@example.com");
    assert.equal(message.subject, "UniQbook Request Update");
    assert.ok(message.text.includes("In Progress"));
    assert.equal(message.idempotencyKey, job.eventId);
  });

  it("sends through the injected email sender", async () => {
    let receivedEmail: EmailMessage | undefined;
    await deliverStatusEmail(job, "student@example.com", async (value) => {
      receivedEmail = value;
    });
    assert.equal(receivedEmail?.to, "student@example.com");
  });

  it("rejects an invalid email address", async () => {
    await assert.rejects(deliverStatusEmail(job, "invalid-email", async () => {}));
  });

  it("sends a Resend request with an idempotency key", async () => {
    let sentHeaders: Record<string, string> | undefined;
    const fetcher: typeof fetch = async (_input, init) => {
      sentHeaders = init?.headers as Record<string, string>;
      return new Response(JSON.stringify({ id: "resend-email-1" }), { status: 200 });
    };
    const id = await sendResendEmail(message, "test-key", "UniQbook <mail@example.com>", fetcher);
    assert.equal(id, "resend-email-1");
    assert.equal(sentHeaders?.["Idempotency-Key"], job.eventId);
  });

  it("marks server-side provider failures as retryable", async () => {
    const fetcher: typeof fetch = async () => new Response("temporary failure", { status: 503 });
    await assert.rejects(
      sendResendEmail(message, "test-key", "UniQbook <mail@example.com>", fetcher),
      (error: unknown) => error instanceof ResendRequestError && error.retryable
    );
  });

  it("does not retry invalid provider requests", async () => {
    const fetcher: typeof fetch = async () => new Response("bad request", { status: 400 });
    await assert.rejects(
      sendResendEmail(message, "test-key", "UniQbook <mail@example.com>", fetcher),
      (error: unknown) => error instanceof ResendRequestError && !error.retryable
    );
  });
});
