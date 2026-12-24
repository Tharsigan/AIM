import { NextResponse } from "next/server";
import { createAdminClient, requireAdmin } from "@/lib/supabase/server";
import { extractMcqsFromPdfBuffer, isGeminiConfigured } from "@/lib/gemini";

export async function POST(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireAdmin();
    if (!isGeminiConfigured()) {
      return NextResponse.json(
        {
          error:
            "GEMINI_API_KEY is not configured. Please set GEMINI_API_KEY in your .env file to enable AI PDF-to-MCQ extraction.",
        },
        { status: 503 }
      );
    }

    const { id: pdfId } = await context.params;
    const admin = createAdminClient();

    const { data: pdf, error: pdfErr } = await admin
      .from("pdf_resources")
      .select("*, subject:subjects(name)")
      .eq("id", pdfId)
      .single();

    if (pdfErr || !pdf) {
      return NextResponse.json({ error: "PDF not found." }, { status: 404 });
    }

    // Mark as processing
    await admin
      .from("pdf_resources")
      .update({ status: "processing", ai_error: null })
      .eq("id", pdfId);

    // Download original PDF from Supabase Storage (original file is never modified/deleted)
    const { data: fileBlob, error: dlErr } = await admin.storage
      .from("pdf-resources")
      .download(pdf.storage_path);

    if (dlErr || !fileBlob) {
      await admin
        .from("pdf_resources")
        .update({ status: "failed", ai_error: dlErr?.message || "Download failed" })
        .eq("id", pdfId);
      return NextResponse.json(
        { error: "Failed to download PDF from storage." },
        { status: 500 }
      );
    }

    const buffer = Buffer.from(await fileBlob.arrayBuffer());
    const subjectName = pdf.subject?.name || "Physics/Chemistry";

    const extracted = await extractMcqsFromPdfBuffer(buffer, subjectName);

    if (extracted.length === 0) {
      await admin
        .from("pdf_resources")
        .update({
          status: "failed",
          ai_error: "No MCQs could be detected in this PDF.",
        })
        .eq("id", pdfId);
      return NextResponse.json(
        { error: "No MCQs were detected in this PDF." },
        { status: 422 }
      );
    }

    // Insert extracted questions with is_approved = false (requires Admin Review)
    const rows = extracted.map((q) => ({
      pdf_id: pdfId,
      subject_id: pdf.subject_id,
      unit_id: pdf.unit_id,
      question_number: q.question_number,
      question_text: q.question_text,
      options: q.options,
      correct_option: q.correct_option,
      explanation: q.explanation,
      difficulty: q.difficulty,
      has_diagram: q.has_diagram,
      diagram_description: q.diagram_description,
      is_verified: q.is_verified,
      is_approved: false,
      source_type: "ai_extracted",
    }));

    const { data: inserted, error: insErr } = await admin
      .from("extracted_questions")
      .insert(rows)
      .select();

    if (insErr) {
      await admin
        .from("pdf_resources")
        .update({ status: "failed", ai_error: insErr.message })
        .eq("id", pdfId);
      return NextResponse.json({ error: insErr.message }, { status: 500 });
    }

    // Move PDF to awaiting_review so admin can review & approve before publishing
    await admin
      .from("pdf_resources")
      .update({
        status: "awaiting_review",
        total_questions: inserted?.length || pdf.total_questions,
        ai_error: null,
      })
      .eq("id", pdfId);

    return NextResponse.json({
      success: true,
      extractedCount: inserted?.length || 0,
      questions: inserted || [],
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "AI extraction failed";
    if (msg === "UNAUTHORIZED") return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (msg === "FORBIDDEN") return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
