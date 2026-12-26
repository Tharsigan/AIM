import { NextResponse } from "next/server";
import {
  createAdminClient,
  createClient,
  getAuthenticatedProfile,
  isSupabaseServerConfigured,
} from "@/lib/supabase/server";
import { findAnswerForQuestion, isPublishedPdf } from "@/lib/daily-progression";
import {
  canStudentAccessAnswerPdf,
  getAccessibleQuestionPdfIds,
} from "@/lib/pdf-access";

export const dynamic = "force-dynamic";

/**
 * PDF Library listing.
 * Never exposes download URLs for locked Daily Papers or locked answers.
 */
export async function GET() {
  if (!isSupabaseServerConfigured()) {
    return NextResponse.json({ configured: false, pdfs: [], records: [] });
  }

  const supabase = await createClient();
  const session = await getAuthenticatedProfile();
  const now = new Date();
  const nowMs = now.getTime();
  const nowIso = now.toISOString();

  const { data: pdfs, error } = await supabase
    .from("pdf_resources")
    .select("*, subject:subjects(*), unit:units(*)")
    .or(
      `status.eq.published,and(status.eq.scheduled,scheduled_publish_at.lte.${nowIso})`
    )
    .order("is_structured_set", { ascending: false })
    .order("set_order", { ascending: true })
    .order("created_at", { ascending: false });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  let records: Record<string, unknown>[] = [];
  let accessibleQuestions = new Set<string>();
  let accessibleAnswers = new Set<string>();
  let isAdmin = false;

  if (session) {
    isAdmin =
      session.profile.role === "admin" &&
      session.profile.status === "active" &&
      session.profile.admin_approval_status !== "pending" &&
      session.profile.admin_approval_status !== "rejected";

    const { data: recs } = await supabase
      .from("pdf_practice_records")
      .select("*")
      .eq("student_id", session.userId)
      .order("submitted_at", { ascending: false });
    records = recs || [];

    if (isAdmin) {
      for (const p of pdfs || []) accessibleQuestions.add(p.id);
      for (const p of pdfs || []) accessibleAnswers.add(p.id);
    } else {
      try {
        const admin = createAdminClient();
        const questionRows = (pdfs || []).filter(
          (p) => (p.pdf_type || "question") !== "answer"
        );
        const answerRows = (pdfs || []).filter((p) => p.pdf_type === "answer");

        accessibleQuestions = await getAccessibleQuestionPdfIds(
          admin,
          session.userId,
          questionRows,
          now
        );

        for (const ans of answerRows) {
          const matched =
            questionRows.find((q) => {
              const hit = findAnswerForQuestion(q as typeof ans, [
                ans as typeof ans,
              ]);
              return hit?.id === ans.id;
            }) || null;

          const access = await canStudentAccessAnswerPdf(
            admin,
            session.userId,
            ans,
            matched?.id || null,
            now
          );
          if (access.allowed) accessibleAnswers.add(ans.id);
        }
      } catch {
        // If service role unavailable, expose nothing
        accessibleQuestions = new Set();
        accessibleAnswers = new Set();
      }
    }
  }

  const sanitizedPdfs = (pdfs || []).map((pdf) => {
    const isAnswer = (pdf.pdf_type || "question") === "answer";
    const published = isPublishedPdf(pdf, nowMs);
    const canOpen =
      Boolean(session) &&
      published &&
      (isAdmin ||
        (isAnswer
          ? accessibleAnswers.has(pdf.id)
          : accessibleQuestions.has(pdf.id)));

    return {
      ...pdf,
      // Never leak signed URLs or storage paths for locked papers
      public_url: "",
      storage_path: "",
      file_url: canOpen ? `/api/pdfs/${pdf.id}/file` : null,
      is_locked: !canOpen,
      lock_reason: !session
        ? "Sign in required"
        : !canOpen
          ? isAnswer
            ? "Answer locked until 8:00 AM the day after you submit the matching paper."
            : "Complete previous Daily Papers in order. Open Daily Papers to continue."
          : null,
    };
  });

  return NextResponse.json({
    configured: true,
    authenticated: Boolean(session),
    pdfs: sanitizedPdfs,
    records,
  });
}
