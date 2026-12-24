import { NextResponse } from "next/server";
import { createAdminClient, requirePrimaryAdmin } from "@/lib/supabase/server";

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requirePrimaryAdmin();
    const { id } = await context.params;
    const body = await req.json();
    const admin = createAdminClient();

    // Ensure target is not the Primary Admin
    const { data: target } = await admin
      .from("profiles")
      .select("id, is_primary_admin, role")
      .eq("id", id)
      .single();

    if (!target) {
      return NextResponse.json({ error: "Admin account not found." }, { status: 404 });
    }
    if (target.is_primary_admin) {
      return NextResponse.json(
        { error: "The Primary Admin account cannot be modified or suspended." },
        { status: 403 }
      );
    }

    const updates: Record<string, string> = {};
    if (
      body.admin_approval_status === "approved" ||
      body.admin_approval_status === "rejected" ||
      body.admin_approval_status === "pending"
    ) {
      updates.admin_approval_status = body.admin_approval_status;
    }
    if (body.status === "active" || body.status === "suspended") {
      updates.status = body.status;
    }

    const { data, error } = await admin
      .from("profiles")
      .update(updates)
      .eq("id", id)
      .select()
      .single();

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ admin: data });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Error";
    if (msg === "UNAUTHORIZED") return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (msg === "FORBIDDEN" || msg === "FORBIDDEN_PRIMARY_ONLY") {
      return NextResponse.json(
        { error: "Only the Primary Admin can approve or manage other admin accounts." },
        { status: 403 }
      );
    }
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requirePrimaryAdmin();
    const { id } = await context.params;
    const admin = createAdminClient();

    const { data: target } = await admin
      .from("profiles")
      .select("id, is_primary_admin")
      .eq("id", id)
      .single();

    if (!target) {
      return NextResponse.json({ error: "Admin account not found." }, { status: 404 });
    }
    if (target.is_primary_admin) {
      return NextResponse.json(
        { error: "The Primary Admin account cannot be deleted." },
        { status: 403 }
      );
    }

    // Demote to student (or delete auth user if desired; demoting + removing admin access is safe)
    const { error } = await admin
      .from("profiles")
      .update({ role: "student", admin_approval_status: "rejected" })
      .eq("id", id);

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ success: true });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Error";
    if (msg === "UNAUTHORIZED") return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (msg === "FORBIDDEN" || msg === "FORBIDDEN_PRIMARY_ONLY") {
      return NextResponse.json(
        { error: "Only the Primary Admin can remove admin accounts." },
        { status: 403 }
      );
    }
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
