import { createHash, randomBytes, timingSafeEqual } from "crypto";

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

/**
 * Send transactional email via Resend if configured.
 * Returns { ok, mode } — mode "logged" means OTP was only logged server-side (dev).
 */
export async function sendOtpEmail(params: {
  to: string;
  code: string;
  fullName?: string | null;
}): Promise<{ ok: boolean; mode: "resend" | "logged"; error?: string }> {
  const key = process.env.RESEND_API_KEY?.trim();
  const from =
    process.env.EMAIL_FROM?.trim() ||
    process.env.RESEND_FROM?.trim() ||
    "AIM <onboarding@resend.dev>";

  const subject = "AIM Clear Data verification code";
  const html = `
    <div style="font-family:system-ui,sans-serif;max-width:480px;margin:0 auto;padding:24px;color:#0B1F3A">
      <h2 style="margin:0 0 12px">Confirm Clear Data</h2>
      <p style="margin:0 0 16px;line-height:1.5">
        Hi${params.fullName ? ` ${params.fullName}` : ""},
        use this one-time code to continue clearing your personal learning data on AIM.
        This does <strong>not</strong> delete your account.
      </p>
      <p style="font-size:28px;font-weight:700;letter-spacing:6px;margin:0 0 16px">${params.code}</p>
      <p style="margin:0;font-size:13px;color:#64748b">
        Expires in 10 minutes. If you did not request this, ignore this email.
      </p>
    </div>
  `;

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
      error:
        "Email delivery is not configured. Set RESEND_API_KEY (and optionally EMAIL_FROM).",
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
        html,
      }),
    });
    if (!res.ok) {
      const text = await res.text();
      return { ok: false, mode: "resend", error: text.slice(0, 200) };
    }
    return { ok: true, mode: "resend" };
  } catch (err) {
    return {
      ok: false,
      mode: "resend",
      error: err instanceof Error ? err.message : "Email send failed",
    };
  }
}

