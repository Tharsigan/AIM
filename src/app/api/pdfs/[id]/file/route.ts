import { NextResponse } from "next/server";
import {
  createAdminClient,
  getAuthenticatedProfile,
  isSupabaseServerConfigured,
} from "@/lib/supabase/server";
import { findAnswerForQuestion, isPublishedPdf } from "@/lib/daily-progression";
import {
  canStudentAccessAnswerPdf,
  canStudentAccessQuestionPdf,
} from "@/lib/pdf-access";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * Authenticated PDF stream proxy with strict progression locks.
 * Students cannot open future / locked Daily Papers via direct URL.
 */
export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  if (!isSupabaseServerConfigured()) {
    return NextResponse.json({ error: "Not configured." }, { status: 503 });
  }

  const session = await getAuthenticatedProfile();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  if (session.profile.status === "suspended") {
    return NextResponse.json({ error: "Account suspended." }, { status: 403 });
  }

  const { id: pdfId } = await context.params;
  if (!pdfId) {
    return NextResponse.json({ error: "PDF id required." }, { status: 400 });
  }

  const admin = createAdminClient();
  const now = new Date();
  const nowMs = now.getTime();
  const isAdmin =
    session.profile.role === "admin" &&
    session.profile.status === "active" &&
    session.profile.admin_approval_status !== "pending" &&
    session.profile.admin_approval_status !== "rejected";

  const { data: pdf, error } = await admin
    .from("pdf_resources")
    .select("*")
    .eq("id", pdfId)
    .maybeSingle();

  if (error || !pdf) {
    return NextResponse.json({ error: "PDF not found." }, { status: 404 });
  }

  if (!pdf.storage_path) {
    return NextResponse.json(
      { error: "PDF file is missing from storage." },
      { status: 404 }
    );
  }

  if (!isAdmin) {
    if (!isPublishedPdf(pdf, nowMs)) {
      return NextResponse.json(
        { error: "This PDF is not available." },
        { status: 403 }
      );
    }

    const isAnswer = (pdf.pdf_type || "question") === "answer";

    if (isAnswer) {
      const { data: questionPdfs } = await admin
        .from("pdf_resources")
        .select("*")
        .eq("subject_id", pdf.subject_id)
        .neq("pdf_type", "answer")
        .in("status", ["published", "scheduled"]);

      const matchedQuestion =
        (questionPdfs || []).find((q) => {
          const ans = findAnswerForQuestion(q as typeof pdf, [pdf as typeof pdf]);
          return ans?.id === pdf.id;
        }) || null;

      const access = await canStudentAccessAnswerPdf(
        admin,
        session.userId,
        pdf,
        matchedQuestion?.id || null,
        now
      );

      if (!access.allowed) {
        return NextResponse.json({ error: access.reason }, { status: 403 });
      }
    } else {
      const access = await canStudentAccessQuestionPdf(
        admin,
        session.userId,
        pdf,
        now
      );

      if (!access.allowed) {
        return NextResponse.json({ error: access.reason }, { status: 403 });
      }
    }
  }

  const { data: blob, error: dlErr } = await admin.storage
    .from("pdf-resources")
    .download(pdf.storage_path);

  if (dlErr || !blob) {
    return NextResponse.json(
      {
        error:
          "Unable to load PDF from storage. The file may be missing or the sync is incomplete.",
      },
      { status: 502 }
    );
  }

  const buffer = Buffer.from(await blob.arrayBuffer());
  const safeName = (pdf.title || "document").replace(/[^\w.\- ]+/g, "_");

  return new NextResponse(buffer, {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Length": String(buffer.length),
      "Content-Disposition": `inline; filename="${safeName}.pdf"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
