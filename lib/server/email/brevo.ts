import "server-only";
import { getEnv } from "@/env";
import { ApiError } from "@/lib/server/http";
import { getStoreProfile } from "@/lib/server/repos/site-design";

const BREVO_SEND_URL = "https://api.brevo.com/v3/smtp/email";
const TIMEOUT_MS = 10_000;

export interface EmailMessage {
  to: { email: string; name?: string };
  subject: string;
  html: string;
  text: string;
  /** Brevo tags, for filtering in its logs and statistics. */
  tags?: string[];
}

export function isEmailConfigured(): boolean {
  const env = getEnv();
  return Boolean(env.BREVO_API_KEY && env.MAIL_FROM_EMAIL);
}

/**
 * Sends one transactional email through Brevo's REST API (no SDK needed).
 * The API key stays on the server; errors are mapped to safe messages and
 * Brevo's response body is only logged, never returned to the client.
 */
export async function sendEmail(message: EmailMessage): Promise<{ messageId: string | null }> {
  const env = getEnv();
  if (!env.BREVO_API_KEY || !env.MAIL_FROM_EMAIL) {
    throw new ApiError(503, "not_configured", "Email isn't configured. Set BREVO_API_KEY and MAIL_FROM_EMAIL.");
  }

  // Sender name: MAIL_FROM_NAME if set, otherwise the store name from the store profile.
  const senderName = env.MAIL_FROM_NAME || (await getStoreProfile()).name;

  let res: Response;
  try {
    res = await fetch(BREVO_SEND_URL, {
      method: "POST",
      headers: { "api-key": env.BREVO_API_KEY, "content-type": "application/json", accept: "application/json" },
      body: JSON.stringify({
        sender: { email: env.MAIL_FROM_EMAIL, name: senderName },
        to: [{ email: message.to.email, ...(message.to.name && { name: message.to.name }) }],
        ...(env.MAIL_REPLY_TO && { replyTo: { email: env.MAIL_REPLY_TO } }),
        subject: message.subject,
        htmlContent: message.html,
        textContent: message.text,
        ...(message.tags?.length && { tags: message.tags }),
      }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
      cache: "no-store",
    });
  } catch (err) {
    console.error("[email] Brevo request failed", err);
    throw new ApiError(502, "email_failed", "Couldn't reach the email service. Try again in a moment.");
  }

  if (!res.ok) {
    const body = await res.text().catch(() => "");
    console.error(`[email] Brevo rejected the message (${res.status})`, body.slice(0, 500));
    if (res.status === 401 || res.status === 403) {
      // Brevo's "Authorised IPs" security setting blocks API calls from unknown IP addresses.
      const ip = /unrecognised IP address ([\d.:a-f]+)/i.exec(body)?.[1]?.replace(/\.$/, "");
      if (ip || /authori[sz]ed_ips/i.test(body)) {
        throw new ApiError(
          502,
          "email_ip_blocked",
          `Brevo blocked this server's IP address${ip ? ` (${ip})` : ""}. In Brevo, open Security → Authorised IPs and add it, or turn off IP blocking (needed on Vercel, whose IPs change).`,
        );
      }
      throw new ApiError(502, "email_failed", "The email service rejected our credentials. Check BREVO_API_KEY.");
    }
    if (res.status === 400) {
      throw new ApiError(502, "email_failed", "The email service rejected the message. Check that MAIL_FROM_EMAIL is a verified sender in Brevo.");
    }
    if (res.status === 429) throw new ApiError(429, "rate_limited", "Too many emails right now. Try again shortly.");
    throw new ApiError(502, "email_failed", "The email service couldn't send the message. Try again in a moment.");
  }

  const data = (await res.json().catch(() => null)) as { messageId?: string } | null;
  return { messageId: data?.messageId ?? null };
}
