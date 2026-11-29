export interface EmailJob {
  requestId: string;
  recipientUid: string;
  eventId: string;
  requestStatus: string;
}

export interface EmailMessage {
  to: string;
  subject: string;
  text: string;
  idempotencyKey: string;
}

export type EmailSender = (message: EmailMessage) => Promise<void>;

export class ResendRequestError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly retryable: boolean
  ) {
    super(message);
    this.name = "ResendRequestError";
  }
}

export function createStatusEmail(
  job: EmailJob,
  recipientEmail: string
): EmailMessage {
  return {
    to: recipientEmail,
    subject: "UniQbook Request Update",
    text: `Your request (${job.requestId}) has been updated. Current status: ${job.requestStatus}.`,
    idempotencyKey: job.eventId,
  };
}

export async function deliverStatusEmail(
  job: EmailJob,
  recipientEmail: string,
  sendEmail: EmailSender
): Promise<void> {
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recipientEmail)) {
    throw new Error("Invalid recipient email address.");
  }
  await sendEmail(createStatusEmail(job, recipientEmail));
}

export async function sendResendEmail(
  message: EmailMessage,
  apiKey: string,
  fromEmail: string,
  fetcher: typeof fetch = fetch
): Promise<string> {
  if (!apiKey.trim()) {
    throw new ResendRequestError("Resend API key is not configured.", 401, false);
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(message.to)) {
    throw new ResendRequestError("Invalid recipient email address.", 400, false);
  }
  if (!fromEmail.trim()) {
    throw new ResendRequestError("Resend sender address is not configured.", 400, false);
  }

  let response: Response;
  try {
    response = await fetcher("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        "Idempotency-Key": message.idempotencyKey,
      },
      body: JSON.stringify({
        from: fromEmail,
        to: [message.to],
        subject: message.subject,
        text: message.text,
      }),
    });
  } catch {
    throw new ResendRequestError("Unable to reach the email provider.", 503, true);
  }

  const responseText = await response.text();
  if (!response.ok) {
    const retryable = response.status === 409 || response.status === 429 || response.status >= 500;
    throw new ResendRequestError(
      `Resend rejected the email request (${response.status}): ${responseText.slice(0, 300)}`,
      response.status,
      retryable
    );
  }

  let parsed: { id?: unknown } = {};
  try {
    parsed = JSON.parse(responseText) as { id?: unknown };
  } catch {
    // A successful provider response without a JSON body is treated as a provider error.
  }
  if (typeof parsed.id !== "string" || !parsed.id) {
    throw new ResendRequestError("Resend response did not include an email ID.", 502, true);
  }
  return parsed.id;
}
