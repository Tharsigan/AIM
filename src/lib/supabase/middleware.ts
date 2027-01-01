import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import {
  CURRENT_RULES_VERSION,
  isRulesAcknowledgmentProtectedPath,
  needsRulesAcknowledgment,
} from "@/lib/rules-acknowledgment";
import { isAuthorizedAdminProfile } from "@/lib/admin-guards";

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request });
  const pathname = request.nextUrl.pathname;

  const requiresAuthCheck =
    pathname.startsWith("/dashboard") ||
    pathname.startsWith("/admin") ||
    isRulesAcknowledgmentProtectedPath(pathname);

  if (!requiresAuthCheck) {
    return supabaseResponse;
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !key || url.includes("your-project-ref")) {
    return supabaseResponse;
  }

  const supabase = createServerClient(url, key, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) =>
          request.cookies.set(name, value)
        );
        supabaseResponse = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) =>
          supabaseResponse.cookies.set(name, value, options)
        );
      },
    },
  });

  const {
    data: { user },
  } = await supabase.auth.getUser();

  // Protect /dashboard routes
  if (pathname.startsWith("/dashboard")) {
    if (!user) {
      const loginUrl = request.nextUrl.clone();
      loginUrl.pathname = "/login";
      loginUrl.searchParams.set("redirect", pathname);
      return NextResponse.redirect(loginUrl);
    }
  }

  if (user && isRulesAcknowledgmentProtectedPath(pathname)) {
    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .maybeSingle();

    const isApiRequest = pathname.startsWith("/api/");
    if (profileError || !profile) {
      if (isApiRequest) {
        return NextResponse.json(
          { error: "Unable to verify student access" },
          { status: 503 }
        );
      }
      const loginUrl = request.nextUrl.clone();
      loginUrl.pathname = "/login";
      loginUrl.searchParams.set("error", "profile_unavailable");
      return NextResponse.redirect(loginUrl);
    }

    if (profile.role === "student") {
      const { data: acknowledgment, error: acknowledgmentError } = await supabase
        .from("student_rules_acknowledgments")
        .select("rules_version")
        .eq("student_id", user.id)
        .eq("rules_version", CURRENT_RULES_VERSION)
        .maybeSingle();

      if (acknowledgmentError) {
        if (isApiRequest) {
          return NextResponse.json(
            { error: "Unable to verify rules acknowledgment" },
            { status: 503 }
          );
        }
        const rulesUrl = request.nextUrl.clone();
        rulesUrl.pathname = "/rules";
        rulesUrl.searchParams.set(
          "returnTo",
          `${pathname}${request.nextUrl.search}`
        );
        rulesUrl.searchParams.set("acknowledgmentError", "unavailable");
        return NextResponse.redirect(rulesUrl);
      }

      if (needsRulesAcknowledgment(acknowledgment?.rules_version ?? null)) {
        if (isApiRequest) {
          return NextResponse.json(
            {
              error: "Current Rules & Regulations acknowledgment required",
              code: "RULES_ACKNOWLEDGMENT_REQUIRED",
            },
            { status: 403 }
          );
        }
        const rulesUrl = request.nextUrl.clone();
        rulesUrl.pathname = "/rules";
        rulesUrl.searchParams.set(
          "returnTo",
          `${pathname}${request.nextUrl.search}`
        );
        return NextResponse.redirect(rulesUrl);
      }
    }
  }

  // Protect /admin routes with database role verification
  if (pathname.startsWith("/admin")) {
    if (!user) {
      const loginUrl = request.nextUrl.clone();
      loginUrl.pathname = "/login";
      loginUrl.searchParams.set("redirect", pathname);
      return NextResponse.redirect(loginUrl);
    }

    let { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("role, status, admin_approval_status")
      .eq("id", user.id)
      .maybeSingle();

    // Fallback if migration 002 (admin_approval_status) has not been applied yet
    if (profileError) {
      const fallback = await supabase
        .from("profiles")
        .select("role, status")
        .eq("id", user.id)
        .maybeSingle();
      profile = fallback.data
        ? { ...fallback.data, admin_approval_status: "approved" }
        : null;
    }

    if (
      !profile ||
      !isAuthorizedAdminProfile({
        id: user.id,
        role: profile.role,
        status: profile.status,
        admin_approval_status: profile.admin_approval_status,
      })
    ) {
      const dashUrl = request.nextUrl.clone();
      dashUrl.pathname = "/dashboard";
      return NextResponse.redirect(dashUrl);
    }
  }

  return supabaseResponse;
}
