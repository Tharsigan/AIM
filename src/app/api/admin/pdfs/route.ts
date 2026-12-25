import { NextResponse } from "next/server";
import {
  createAdminClient,
  createSignedPdfUrls,
  requireAdmin,
} from "@/lib/supabase/server";

export async function GET() {
  try {
    await requireAdmin();
    const admin = createAdminClient();
    const { data, error } = await admin
      .from("pdf_resources")
      .select("*, subject:subjects(*), unit:units(*)")
      .order("created_at", { ascending: false });

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    const pdfIds = (data || []).map((p) => p.id);

    const [signedUrlMap, { data: qStats }, { data: subStats }] = await Promise.all([
      createSignedPdfUrls(
        (data || []).map((p) => p.storage_path).filter(Boolean),
        900
      ),
      pdfIds.length > 0
        ? admin
            .from("extracted_questions")
            .select("pdf_id, is_approved, is_rejected")
            .in("pdf_id", pdfIds)
        : Promise.resolve({ data: [] as { pdf_id: string; is_approved: boolean; is_rejected?: boolean }[] }),
      pdfIds.length > 0
        ? admin
            .from("student_submissions")
            .select("pdf_id")
            .in("pdf_id", pdfIds)
        : Promise.resolve({ data: [] as { pdf_id: string }[] }),
    ]);

    const qCountMap = new Map<string, { total: number; approved: number }>();
    for (const q of qStats || []) {
      const entry = qCountMap.get(q.pdf_id) || { total: 0, approved: 0 };
      entry.total += 1;
      if (q.is_approved && !q.is_rejected) entry.approved += 1;
      qCountMap.set(q.pdf_id, entry);
    }

    const subCountMap = new Map<string, number>();
    for (const s of subStats || []) {
      if (!s.pdf_id) continue;
      subCountMap.set(s.pdf_id, (subCountMap.get(s.pdf_id) || 0) + 1);
    }

    const pdfsWithMeta = (data || []).map((p) => {
      const counts = qCountMap.get(p.id) || { total: 0, approved: 0 };
      return {
        ...p,
        public_url: signedUrlMap.get(p.storage_path) || p.public_url,
        total_extracted_count: counts.total,
        approved_question_count: counts.approved,
        submission_count: subCountMap.get(p.id) || 0,
      };
    });
    return NextResponse.json({ pdfs: pdfsWithMeta });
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
    const status = (formData.get("status") as string) || "published";
    const pdfTypeRaw = (formData.get("pdfType") as string) || "question";
    const pdfType = pdfTypeRaw === "answer" ? "answer" : "question";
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

    const safeInitialStatus =
      status === "published" || status === "draft" || status === "awaiting_review"
        ? status
        : "draft";

    // Determine sequence number (set_order) within Subject + Unit
    let resolvedSetOrder = setOrderRaw ? Number(setOrderRaw) : null;
    if (!resolvedSetOrder || Number.isNaN(resolvedSetOrder) || resolvedSetOrder < 1) {
      let seqQuery = admin
        .from("pdf_resources")
        .select("set_order")
        .eq("subject_id", subjectId)
        .not("set_order", "is", null)
        .order("set_order", { ascending: false })
        .limit(1);
      seqQuery = unitId ? seqQuery.eq("unit_id", unitId) : seqQuery.is("unit_id", null);
      const { data: maxRow } = await seqQuery.maybeSingle();
      resolvedSetOrder = (maxRow?.set_order || 0) + 1;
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
        pdf_type: pdfType,
        storage_path: storagePath,
        public_url: "",
        file_size: buffer.length,
        status: safeInitialStatus,
        scheduled_publish_at: scheduledPublishAt || null,
        is_structured_set: isStructuredSet,
        set_order: resolvedSetOrder,
        total_questions: totalQuestions > 0 ? totalQuestions : 10,
        uploaded_by: session.userId,
      })
      .select("*, subject:subjects(*), unit:units(*)")
      .single();

    if (dbErr) {
      if (dbErr.code === "23505") {
        return NextResponse.json(
          {
            error: `Sequence number #${resolvedSetOrder} already exists in this unit. Choose a different sequence number.`,
          },
          { status: 409 }
        );
      }
      return NextResponse.json({ error: dbErr.message }, { status: 500 });
    }

    const signedUrlMap = await createSignedPdfUrls([storagePath], 900);
    return NextResponse.json(
      {
        pdf: {
          ...pdf,
          public_url: signedUrlMap.get(storagePath) || pdf.public_url,
        },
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

export async function PATCH(req: Request) {
  try {
    await requireAdmin();
    const admin = createAdminClient();
    const body = await req.json();
    const { id, ids, ...updates } = body as {
      id?: string;
      ids?: string[];
      [key: string]: unknown;
    };

    if (Array.isArray(ids) && ids.length > 0) {
      if (typeof updates.status !== "string" || !updates.status) {
        return NextResponse.json(
          { error: "Status is required for bulk update." },
          { status: 400 }
        );
      }

      const { data: updatedRows, error: bulkErr } = await admin
        .from("pdf_resources")
        .update({ status: updates.status })
        .in("id", ids)
        .select("id");

      if (bulkErr) {
        return NextResponse.json({ error: bulkErr.message }, { status: 500 });
      }
      return NextResponse.json({
        updatedCount: updatedRows?.length || 0,
      });
    }

    if (!id) {
      return NextResponse.json({ error: "PDF id is required." }, { status: 400 });
    }

    const { data: existingPdf, error: fetchErr } = await admin
      .from("pdf_resources")
      .select("*")
      .eq("id", id)
      .single();

    if (fetchErr || !existingPdf) {
      return NextResponse.json({ error: "PDF not found." }, { status: 404 });
    }

    if (updates.title !== undefined) {
      const trimmedTitle = String(updates.title).trim();
      if (!trimmedTitle) {
        return NextResponse.json({ error: "PDF title cannot be empty." }, { status: 400 });
      }
      updates.title = trimmedTitle;
    }

    // Protect existing student progress: block changing subject/unit if submissions exist
    if (
      (updates.subject_id && updates.subject_id !== existingPdf.subject_id) ||
      (updates.unit_id !== undefined && updates.unit_id !== existingPdf.unit_id)
    ) {
      const { count: subCount } = await admin
        .from("student_submissions")
        .select("*", { count: "exact", head: true })
        .eq("pdf_id", id);

      if ((subCount || 0) > 0) {
        return NextResponse.json(
          {
            error:
              "Cannot change Subject or Unit because students have already submitted this PDF.",
          },
          { status: 409 }
        );
      }
    }

    const { data, error } = await admin
      .from("pdf_resources")
      .update(updates)
      .eq("id", id)
      .select("*, subject:subjects(*), unit:units(*)")
      .single();

    if (error) {
      if (error.code === "23505") {
        return NextResponse.json(
          {
            error:
              "Duplicate sequence number in this unit. Choose a unique sequence number.",
          },
          { status: 409 }
        );
      }
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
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
