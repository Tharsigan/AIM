import { NextResponse } from "next/server";
import { createAdminClient, requireAdmin } from "@/lib/supabase/server";

export async function GET() {
  try {
    await requireAdmin();
    const admin = createAdminClient();
    const { data, error } = await admin
      .from("pdf_resources")
      .select("*, subject:subjects(*), unit:units(*)")
      .order("created_at", { ascending: false });

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ pdfs: data || [] });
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
    const formData = await req.formData();

    const file = formData.get("file") as File | null;
    const title = (formData.get("title") as string)?.trim();
    const description = (formData.get("description") as string)?.trim() || "";
    const subjectId = formData.get("subjectId") as string;
    const unitId = (formData.get("unitId") as string) || null;
    const status = (formData.get("status") as string) || "draft";
    const scheduledPublishAt = (formData.get("scheduledPublishAt") as string) || null;
    const isStructuredSet = formData.get("isStructuredSet") === "true";
    const setOrderRaw = formData.get("setOrder") as string | null;
    const totalQuestions = Number(formData.get("totalQuestions") || "10");

    if (!file || !title || !subjectId) {
      return NextResponse.json(
        { error: "PDF file, title, and subject are required." },
        { status: 400 }
      );
    }

    if (file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) {
      return NextResponse.json(
        { error: "Only PDF files are supported." },
        { status: 400 }
      );
    }

    // Upload original PDF to Supabase Storage (preserving original file permanently)
    const buffer = Buffer.from(await file.arrayBuffer());
    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
    const storagePath = `${subjectId}/${Date.now()}_${safeName}`;

    const { error: uploadErr } = await admin.storage
      .from("pdf-resources")
      .upload(storagePath, buffer, {
        contentType: "application/pdf",
        upsert: false,
      });

    if (uploadErr) {
      return NextResponse.json({ error: uploadErr.message }, { status: 500 });
    }

    const { data: urlData } = admin.storage
      .from("pdf-resources")
      .getPublicUrl(storagePath);

    const { data: pdf, error: dbErr } = await admin
      .from("pdf_resources")
      .insert({
        title,
        description,
        subject_id: subjectId,
        unit_id: unitId || null,
        storage_path: storagePath,
        public_url: urlData.publicUrl,
        file_size: buffer.length,
        status,
        scheduled_publish_at: scheduledPublishAt || null,
        is_structured_set: isStructuredSet,
        set_order: isStructuredSet && setOrderRaw ? Number(setOrderRaw) : null,
        total_questions: totalQuestions > 0 ? totalQuestions : 10,
        uploaded_by: session.userId,
      })
      .select("*, subject:subjects(*), unit:units(*)")
      .single();

    if (dbErr) {
      return NextResponse.json({ error: dbErr.message }, { status: 500 });
    }

    return NextResponse.json({ pdf }, { status: 201 });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Error";
    if (msg === "UNAUTHORIZED") return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (msg === "FORBIDDEN") return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  try {
    await requireAdmin();
    const admin = createAdminClient();
    const body = await req.json();
    const { id, ...updates } = body;

    if (!id) {
      return NextResponse.json({ error: "PDF id is required." }, { status: 400 });
    }

    const { data, error } = await admin
      .from("pdf_resources")
      .update(updates)
      .eq("id", id)
      .select("*, subject:subjects(*), unit:units(*)")
      .single();

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ pdf: data });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Error";
    if (msg === "UNAUTHORIZED") return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (msg === "FORBIDDEN") return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    await requireAdmin();
    const admin = createAdminClient();
    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");

    if (!id) {
      return NextResponse.json({ error: "PDF id is required." }, { status: 400 });
    }

    const { data: pdf } = await admin
      .from("pdf_resources")
      .select("storage_path")
      .eq("id", id)
      .single();

    if (pdf?.storage_path) {
      await admin.storage.from("pdf-resources").remove([pdf.storage_path]);
    }

    const { error } = await admin.from("pdf_resources").delete().eq("id", id);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });

    return NextResponse.json({ success: true });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Error";
    if (msg === "UNAUTHORIZED") return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (msg === "FORBIDDEN") return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
