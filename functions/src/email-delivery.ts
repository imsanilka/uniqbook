import { getAuth } from "firebase-admin/auth";
import { FieldValue, getFirestore } from "firebase-admin/firestore";
import { defineBoolean, defineSecret, defineString } from "firebase-functions/params";
import { onDocumentCreated } from "firebase-functions/v2/firestore";

import { createStatusEmail, ResendRequestError, sendResendEmail } from "./email-worker";

const resendApiKey = defineSecret("RESEND_API_KEY");
const resendFromEmail = defineString("RESEND_FROM_EMAIL", { default: "no-reply@example.invalid" });
const emailDryRun = defineBoolean("EMAIL_DELIVERY_DRY_RUN", { default: true });
const MAX_ATTEMPTS = 5;

function errorMessage(error: unknown): string {
  const message = error instanceof Error ? error.message : "Unknown email delivery error.";
  return message.slice(0, 500);
}

export const processEmailOutbox = onDocumentCreated(
  {
    document: "mailOutbox/{outboxId}",
    retry: true,
    secrets: [resendApiKey],
    timeoutSeconds: 60,
  },
  async (event) => {
    const snapshot = event.data;
    if (!snapshot) return;

    const db = getFirestore();
    const outboxRef = snapshot.ref;

    // Read the live document on every retry; event.data remains the original create snapshot.
    const claim = await db.runTransaction(async (transaction) => {
      const live = await transaction.get(outboxRef);
      if (!live.exists) return { skip: true as const };
      const liveData = live.data() ?? {};
      if (["sent", "failed", "dry-run"].includes(String(liveData.deliveryState))) {
        return { skip: true as const };
      }

      const previousAttempts = Number.isInteger(liveData.attempts) && liveData.attempts >= 0
        ? liveData.attempts as number
        : 0;
      if (previousAttempts >= MAX_ATTEMPTS) {
        transaction.update(outboxRef, {
          deliveryState: "failed",
          lastError: "Maximum delivery attempts reached.",
          failedAt: FieldValue.serverTimestamp(),
        });
        return { skip: true as const };
      }

      const attempt = previousAttempts + 1;
      transaction.update(outboxRef, {
        deliveryState: "processing",
        attempts: attempt,
        lastAttemptAt: FieldValue.serverTimestamp(),
        lastError: null,
      });
      return { skip: false as const, attempt, data: liveData };
    });

    if (claim.skip) return;
    const { attempt, data } = claim;

    try {
      if (emailDryRun.value()) {
        await outboxRef.update({
          deliveryState: "dry-run",
          lastError: null,
          dryRunAt: FieldValue.serverTimestamp(),
        });
        return;
      }

      if (
        data.type !== "status-update" ||
        typeof data.requestId !== "string" ||
        typeof data.recipientUid !== "string" ||
        typeof data.requestStatus !== "string"
      ) {
        throw new ResendRequestError("Invalid email outbox record.", 400, false);
      }

      const recipient = await getAuth().getUser(data.recipientUid);
      if (!recipient.email) {
        throw new ResendRequestError("Recipient account has no email address.", 400, false);
      }

      const message = createStatusEmail(
        {
          requestId: data.requestId,
          recipientUid: data.recipientUid,
          eventId: String(event.params.outboxId),
          requestStatus: data.requestStatus,
        },
        recipient.email
      );

      const providerMessageId = await sendResendEmail(
        message,
        resendApiKey.value(),
        resendFromEmail.value()
      );

      await outboxRef.update({
        deliveryState: "sent",
        sentAt: FieldValue.serverTimestamp(),
        providerMessageId,
        lastError: null,
      });
    } catch (error) {
      const retryable = !(error instanceof ResendRequestError) || error.retryable;
      const shouldRetry = retryable && attempt < MAX_ATTEMPTS;
      // Never let a concurrent failure overwrite a delivery that another retry completed.
      await db.runTransaction(async (transaction) => {
        const live = await transaction.get(outboxRef);
        if (!live.exists || live.data()?.deliveryState === "sent") return;
        transaction.update(outboxRef, {
          deliveryState: shouldRetry ? "pending" : "failed",
          lastError: errorMessage(error),
          ...(shouldRetry ? {} : { failedAt: FieldValue.serverTimestamp() }),
        });
      });
      if (shouldRetry) throw error;
    }
  }
);
