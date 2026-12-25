import { createServerClient } from "@supabase/ssr";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import type { Profile } from "@/types/database";

export function isSupabaseServerConfigured(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY &&
      !process.env.NEXT_PUBLIC_SUPABASE_URL.includes("your-project-ref")
  );
}

export async function createClient() {
  const cookieStore = await cookies();
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || "https://placeholder.supabase.co";
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "placeholder-key";

  return createServerClient(url, key, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) =>
            cookieStore.set(name, value, options)
          );
        } catch {
          // Called from a Server Component where cookies cannot be mutated
        }
      },
    },
  });
}

/**
 * Server-only Supabase client with Service Role privileges.
 * NEVER import or call this from client components.
 */
export function createAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !serviceKey || url.includes("your-project-ref")) {
    throw new Error(
      "Supabase Service Role credentials are not configured. Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY."
    );
  }

  return createSupabaseClient(url, serviceKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}

export async function getAuthenticatedProfile(): Promise<{
  userId: string;
  profile: Profile;
} | null> {
  if (!isSupabaseServerConfigured()) return null;

  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) return null;

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .maybeSingle();

  if (profile) {
    return { userId: user.id, profile: profile as Profile };
  }

  // If user is authenticated in auth.users but missing a profiles row, auto-provision it
  if (!profileError || profileError.code === "PGRST116") {
    try {
      const admin = createAdminClient();
      const meta = user.user_metadata || {};
      const fullName =
        meta.full_name || meta.name || user.email?.split("@")[0] || "Student";
      const avatarUrl = meta.avatar_url || meta.picture || null;

      const { data: created, error: insertErr } = await admin
        .from("profiles")
        .upsert({
          id: user.id,
          email: user.email || "",
          full_name: fullName,
          role: "student",
          status: "active",
          avatar_url: avatarUrl,
        })
        .select("*")
        .single();

      if (!insertErr && created) {
        return { userId: user.id, profile: created as Profile };
      }
    } catch {
      return null;
    }
  }

  return null;
}

export async function requireAdmin(): Promise<{
  userId: string;
  profile: Profile;
}> {
  const session = await getAuthenticatedProfile();
  if (!session) {
    throw new Error("UNAUTHORIZED");
  }
  if (
    session.profile.role !== "admin" ||
    session.profile.status !== "active" ||
    session.profile.admin_approval_status === "pending" ||
    session.profile.admin_approval_status === "rejected"
  ) {
    throw new Error("FORBIDDEN");
  }
  return session;
}

export async function requirePrimaryAdmin(): Promise<{
  userId: string;
  profile: Profile;
}> {
  const session = await requireAdmin();
  if (!session.profile.is_primary_admin) {
    throw new Error("FORBIDDEN_PRIMARY_ONLY");
  }
  return session;
}

/**
 * Generates short-lived signed URLs for private PDFs in the `pdf-resources` bucket.
 * Returns a Map<storagePath, signedUrl>.
 */
export async function createSignedPdfUrls(
  storagePaths: string[],
  expiresInSeconds = 900
): Promise<Map<string, string>> {
  const result = new Map<string, string>();
  const uniquePaths = Array.from(new Set(storagePaths.filter(Boolean)));
  if (uniquePaths.length === 0) return result;

  try {
    const admin = createAdminClient();
    const { data, error } = await admin.storage
      .from("pdf-resources")
      .createSignedUrls(uniquePaths, expiresInSeconds);

    if (error || !data) return result;
    for (const item of data) {
      if (item.path && item.signedUrl) {
        result.set(item.path, item.signedUrl);
      }
    }
    return result;
  } catch {
    return result;
  }
}
