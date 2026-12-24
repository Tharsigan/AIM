import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const next = searchParams.get("next") ?? "/dashboard";

  if (code) {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);

    if (!error && data.user) {
      // Check role & status from database for secure redirect
      const { data: profile } = await supabase
        .from("profiles")
        .select("role, status, admin_approval_status, full_name, avatar_url")
        .eq("id", data.user.id)
        .maybeSingle();

      if (profile?.status === "suspended") {
        await supabase.auth.signOut();
        return NextResponse.redirect(`${origin}/login?error=account_suspended`);
      }

      // Sync Google OAuth display name/avatar if profile full_name is empty
      const meta = data.user.user_metadata || {};
      const googleName = meta.full_name || meta.name;
      const googleAvatar = meta.avatar_url || meta.picture;
      if (profile && (!profile.full_name || !profile.avatar_url) && (googleName || googleAvatar)) {
        await supabase
          .from("profiles")
          .update({
            full_name: profile.full_name || googleName || "",
            avatar_url: profile.avatar_url || googleAvatar || null,
          })
          .eq("id", data.user.id);
      }

      if (
        profile?.role === "admin" &&
        profile?.admin_approval_status !== "pending" &&
        profile?.admin_approval_status !== "rejected"
      ) {
        const target = next.startsWith("/admin") ? next : "/admin";
        return NextResponse.redirect(`${origin}${target}`);
      }

      const safeNext = next.startsWith("/admin") ? "/dashboard" : next;
      return NextResponse.redirect(`${origin}${safeNext}`);
    }
  }

  return NextResponse.redirect(`${origin}/login?error=auth_callback_failed`);
}
