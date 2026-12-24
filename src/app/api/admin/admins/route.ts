import { NextResponse } from "next/server";
import { createAdminClient, requireAdmin } from "@/lib/supabase/server";

export async function GET() {
  try {
    const session = await requireAdmin();
    const admin = createAdminClient();

    const { data: admins, error } = await admin
      .from("profiles")
      .select("id, email, full_name, role, status, is_primary_admin, admin_approval_status, invited_by, created_at")
      .eq("role", "admin")
      .order("is_primary_admin", { ascending: false })
      .order("created_at", { ascending: true });

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });

    return NextResponse.json({
      admins: admins || [],
      currentUserIsPrimary: Boolean(session.profile.is_primary_admin),
      currentUserId: session.userId,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Error";
    if (msg === "UNAUTHORIZED") return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (msg === "FORBIDDEN") return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const session = await requireAdmin();
    const admin = createAdminClient();
    const body = await req.json();

    const email = (body.email as string)?.trim().toLowerCase();
    const fullName = (body.fullName as string)?.trim() || "Administrator";
    const password = (body.password as string) || "";

    if (!email || !email.includes("@")) {
      return NextResponse.json({ error: "Valid email is required." }, { status: 400 });
    }

    // If created by Primary Admin, auto-approved; otherwise requires Primary Admin approval
    const approvalStatus = session.profile.is_primary_admin ? "approved" : "pending";

    // Check if user already exists in auth.users
    const { data: userList, error: listErr } = await admin.auth.admin.listUsers();
    if (listErr) return NextResponse.json({ error: listErr.message }, { status: 500 });

    const existingAuthUser = userList.users.find(
      (u) => u.email?.toLowerCase() === email
    );

    let targetUserId: string;

    if (existingAuthUser) {
      targetUserId = existingAuthUser.id;
      // Check if already primary admin
      const { data: existingProf } = await admin
        .from("profiles")
        .select("is_primary_admin, role")
        .eq("id", targetUserId)
        .maybeSingle();

      if (existingProf?.is_primary_admin) {
        return NextResponse.json(
          { error: "This user is already the Primary Admin." },
          { status: 400 }
        );
      }
      if (existingProf?.role === "admin") {
        return NextResponse.json(
          { error: "An admin account with this email already exists." },
          { status: 409 }
        );
      }
    } else {
      if (!password || password.length < 6) {
        return NextResponse.json(
          {
            error:
              "A temporary password (at least 6 characters) is required for a new user.",
          },
          { status: 400 }
        );
      }
      const { data: created, error: createErr } = await admin.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: { full_name: fullName },
      });
      if (createErr || !created.user) {
        return NextResponse.json(
          { error: createErr?.message || "Failed to create auth user." },
          { status: 500 }
        );
      }
      targetUserId = created.user.id;
    }

    const { data: profile, error: profErr } = await admin
      .from("profiles")
      .upsert({
        id: targetUserId,
        email,
        full_name: fullName,
        role: "admin",
        status: "active",
        is_primary_admin: false,
        admin_approval_status: approvalStatus,
        invited_by: session.userId,
      })
      .select()
      .single();

    if (profErr) {
      return NextResponse.json({ error: profErr.message }, { status: 500 });
    }

    return NextResponse.json(
      {
        admin: profile,
        message:
          approvalStatus === "approved"
            ? "Admin account created and approved."
            : "Admin account created and queued for Primary Admin approval.",
      },
      { status: 201 }
    );
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Error";
    if (msg === "UNAUTHORIZED") return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (msg === "FORBIDDEN") return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
