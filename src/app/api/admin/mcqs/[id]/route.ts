import { NextResponse } from "next/server";
import { createAdminClient, requireAdmin } from "@/lib/supabase/server";

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireAdmin();
    const { id } = await context.params;
    const admin = createAdminClient();
    const body = await req.json();

    if (body.is_approved && !body.correct_option) {
      // Verify whether existing record already has correct_option
      const { data: existing } = await admin
        .from("extracted_questions")
        .select("correct_option")
        .eq("id", id)
        .single();
      if (!existing?.correct_option) {
        return NextResponse.json(
          { error: "Please set a correct answer before approving this MCQ." },
          { status: 400 }
        );
      }
    }

    const updates = {
      ...body,
      is_verified: body.correct_option ? true : body.is_verified,
    };

    const { data, error } = await admin
      .from("extracted_questions")
      .update(updates)
      .eq("id", id)
      .select("*, subject:subjects(name, slug), unit:units(unit_number, title)")
      .single();

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ question: data });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Error";
    if (msg === "UNAUTHORIZED") return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (msg === "FORBIDDEN") return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireAdmin();
    const { id } = await context.params;
    const admin = createAdminClient();
    const { error } = await admin.from("extracted_questions").delete().eq("id", id);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ success: true });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Error";
    if (msg === "UNAUTHORIZED") return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (msg === "FORBIDDEN") return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
