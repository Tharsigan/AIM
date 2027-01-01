import { createHash, randomBytes, timingSafeEqual } from "crypto";
import nodemailer from "nodemailer";

const OTP_TTL_MS = 10 * 60 * 1000; // 10 minutes
const CLEAR_TOKEN_TTL_MS = 15 * 60 * 1000;
const MAX_SENDS_PER_HOUR = 3;
const MAX_VERIFY_ATTEMPTS = 5;

export function getOtpTtlMs() {
  return OTP_TTL_MS;
}

export function getClearTokenTtlMs() {
  return CLEAR_TOKEN_TTL_MS;
}

export function getMaxSendsPerHour() {
  return MAX_SENDS_PER_HOUR;
}

export function getMaxVerifyAttempts() {
  return MAX_VERIFY_ATTEMPTS;
}

export function generateNumericOtp(digits = 6): string {
  const max = 10 ** digits;
  const n = randomBytes(4).readUInt32BE(0) % max;
  return String(n).padStart(digits, "0");
}

export function generateSalt(): string {
  return randomBytes(16).toString("hex");
}

export function hashWithSalt(value: string, salt: string): string {
  return createHash("sha256").update(`${salt}:${value}`).digest("hex");
}

export function safeEqualHex(a: string, b: string): boolean {
  try {
    const ba = Buffer.from(a, "hex");
    const bb = Buffer.from(b, "hex");
    if (ba.length !== bb.length) return false;
    return timingSafeEqual(ba, bb);
  } catch {
    return false;
  }
}

export function generateClearToken(): string {
  return randomBytes(32).toString("hex");
}

type OtpEmailMode = "smtp" | "resend" | "logged";

/**
 * Sends the existing Clear Data verification OTP using configured SMTP or Resend.
 */
export async function sendOtpEmail(params: {
  to: string;
  code: string;
  fullName?: string | null;
}): Promise<{ ok: boolean; mode: OtpEmailMode; error?: string }> {
  const smtpHost = process.env.SMTP_HOST?.trim();
  const smtpPortValue = process.env.SMTP_PORT?.trim();
  const smtpUser = process.env.SMTP_USER?.trim();
  const smtpPass = process.env.SMTP_PASS;
  const smtpConfigured = Boolean(
    smtpHost || smtpPortValue || smtpUser || smtpPass
  );

  const subject = "AIM Clear Data verification code";
  const safeName = params.fullName
    ? ` ${params.fullName.replace(/[&<>"']/g, (char) => {
        const entities: Record<string, string> = {
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        };
        return entities[char];
      })}`
    : "";
  const text = `Hi${params.fullName ? ` ${params.fullName}` : ""}, use this one-time code to continue clearing your personal learning data on AIM. This does not delete your account.\n\n${params.code}\n\nExpires in 10 minutes. If you did not request this, ignore this email.`;
  const html = `
    <div style="font-family:system-ui,sans-serif;max-width:480px;margin:0 auto;padding:24px;color:#0B1F3A">
      <h2 style="margin:0 0 12px">Confirm Clear Data</h2>
      <p style="margin:0 0 16px;line-height:1.5">
        Hi${safeName},
        use this one-time code to continue clearing your personal learning data on AIM.
        This does <strong>not</strong> delete your account.
      </p>
      <p style="font-size:28px;font-weight:700;letter-spacing:6px;margin:0 0 16px">${params.code}</p>
      <p style="margin:0;font-size:13px;color:#64748b">
        Expires in 10 minutes. If you did not request this, ignore this email.
      </p>
    </div>
  `;

  if (smtpConfigured) {
    const port = Number(smtpPortValue);
    if (
      !smtpHost ||
      !smtpPortValue ||
      !smtpUser ||
      !smtpPass ||
      !Number.isInteger(port) ||
      port < 1 ||
      port > 65535
    ) {
      return {
        ok: false,
        mode: "smtp",
        error:
          "SMTP email delivery is incompletely configured. Set SMTP_HOST, SMTP_PORT, SMTP_USER, and SMTP_PASS.",
      };
    }

    try {
      const transporter = nodemailer.createTransport({
        host: smtpHost,
        port,
        secure: port === 465,
        requireTLS: port === 587,
        auth: { user: smtpUser, pass: smtpPass },
        connectionTimeout: 10_000,
        greetingTimeout: 10_000,
        socketTimeout: 15_000,
      });
      await transporter.sendMail({
        from:
          process.env.SMTP_FROM?.trim() ||
          process.env.EMAIL_FROM?.trim() ||
          `AIM <${smtpUser}>`,
        to: params.to,
        subject,
        text,
        html,
      });
      return { ok: true, mode: "smtp" };
    } catch (error) {
      const details =
        error && typeof error === "object"
          ? error as { code?: unknown; responseCode?: unknown }
          : {};
      const code = typeof details.code === "string" ? details.code : undefined;
      const responseCode =
        typeof details.responseCode === "number"
          ? details.responseCode
          : undefined;
      console.error("[clear-data-otp] SMTP delivery failed", {
        code,
        responseCode,
      });

      if (code === "EAUTH" || responseCode === 535 || responseCode === 534) {
        return {
          ok: false,
          mode: "smtp",
          error:
            "Gmail rejected SMTP authentication. Check SMTP_USER and use a Google App Password for SMTP_PASS.",
        };
      }
      if (
        code === "ECONNECTION" ||
        code === "ETIMEDOUT" ||
        code === "ESOCKET" ||
        code === "ECONNREFUSED"
      ) {
        return {
          ok: false,
          mode: "smtp",
          error:
            "Could not connect to the SMTP server. Check SMTP_HOST, SMTP_PORT, and outbound network access.",
        };
      }
      if (responseCode && responseCode >= 500) {
        return {
          ok: false,
          mode: "smtp",
          error:
            "The SMTP server rejected the sender or recipient. Check that the sender address is allowed by your email provider.",
        };
      }
      return {
        ok: false,
        mode: "smtp",
        error: "Could not deliver the verification email. Please try again later.",
      };
    }
  }

  const key = process.env.RESEND_API_KEY?.trim();
  const from =
    process.env.EMAIL_FROM?.trim() ||
    process.env.RESEND_FROM?.trim() ||
    "AIM <onboarding@resend.dev>";

  if (!key) {
    if (process.env.NODE_ENV !== "production") {
      console.info(
        `[clear-data-otp] DEV OTP for ${params.to}: ${params.code}`
      );
      return { ok: true, mode: "logged" };
    }
    return {
      ok: false,
      mode: "logged",
      error: "Email delivery is not configured. Set SMTP_* or RESEND_API_KEY.",
    };
  }

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: [params.to],
        subject,
        text,
        html,
      }),
    });
    if (!res.ok) {
      console.error("[clear-data-otp] Resend rejected email", {
        status: res.status,
      });
      if (res.status === 401 || res.status === 403) {
        return {
          ok: false,
          mode: "resend",
          error: "The email provider rejected its API key. Check RESEND_API_KEY.",
        };
      }
      if (res.status === 429) {
        return {
          ok: false,
          mode: "resend",
          error: "The email provider is rate-limiting requests. Please wait and retry.",
        };
      }
      return {
        ok: false,
        mode: "resend",
        error: "The email provider rejected the message. Check its sending-domain configuration.",
      };
    }
    return { ok: true, mode: "resend" };
  } catch {
    console.error("[clear-data-otp] Resend request failed");
    return {
      ok: false,
      mode: "resend",
      error: "Could not connect to the email provider. Please try again later.",
    };
  }
}

