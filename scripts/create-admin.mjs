/**
 * Secure Admin Bootstrap Script
 * Usage: node scripts/create-admin.mjs <email> <password> "<full_name>"
 * Requires NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env
 */
import { createClient } from "@supabase/supabase-js";
import fs from "node:fs";
import path from "node:path";

function loadEnv() {
  const envPath = path.resolve(process.cwd(), ".env");
  if (!fs.existsSync(envPath)) return;
  const lines = fs.readFileSync(envPath, "utf8").split("\n");
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const idx = trimmed.indexOf("=");
    if (idx === -1) continue;
    const key = trimmed.slice(0, idx).trim();
    let val = trimmed.slice(idx + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (!process.env[key]) process.env[key] = val;
  }
}

loadEnv();

const args = process.argv.slice(2);
const isPrimary = args.includes("--primary");
const positional = args.filter((a) => a !== "--primary");
const [email, password, fullName = "Platform Administrator"] = positional;

if (!email) {
  console.error('Usage: node scripts/create-admin.mjs <email> [password] ["<full_name>"] [--primary]');
  process.exit(1);
}

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!url || !serviceKey || url.includes("your-project-ref")) {
  console.error("Error: NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be set in .env");
  process.exit(1);
}

const supabase = createClient(url, serviceKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});

async function main() {
  // Check if user already exists
  const { data: existingList, error: listErr } = await supabase.auth.admin.listUsers();
  if (listErr) throw listErr;

  const existing = existingList.users.find((u) => u.email?.toLowerCase() === email.toLowerCase());
  let userId;

  if (existing) {
    userId = existing.id;
    console.log(`User ${email} already exists (${userId}). Promoting to ${isPrimary ? "PRIMARY " : ""}admin...`);
  } else {
    if (!password) {
      console.error("Error: Password is required when creating a brand new user.");
      process.exit(1);
    }
    const { data: created, error: createErr } = await supabase.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { full_name: fullName },
    });
    if (createErr) throw createErr;
    userId = created.user.id;
    console.log(`Created auth user ${email} (${userId}).`);
  }

  const { error: profileErr } = await supabase.from("profiles").upsert({
    id: userId,
    email,
    full_name: fullName,
    role: "admin",
    status: "active",
    is_primary_admin: isPrimary,
    admin_approval_status: "approved",
  });

  if (profileErr) throw profileErr;
  console.log(`Successfully configured ${email} as an active admin.`);
}

main().catch((err) => {
  console.error("Failed to create admin:", err.message);
  process.exit(1);
});
