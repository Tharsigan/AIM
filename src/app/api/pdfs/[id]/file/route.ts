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

type PdfAccessState =
  | "locked"
  | "answer-locked"
  | "preparing"
  | "unavailable"
  | "error";

function pdfAccessError(
  message: string,
  status: number,
  state: PdfAccessState,
  detail?: string
) {
  return NextResponse.json(
    { error: message, ...(detail ? { detail } : {}) },
    {
      status,
      headers: {
        "Cache-Control": "private, no-store",
        "X-Pdf-Access-State": state,
      },
    }
  );
}

/**
 * Authenticated PDF stream proxy with strict progression locks.
 * Students cannot open future / locked Daily Papers via direct URL.
 */
export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  if (!isSupabaseServerConfigured()) {
    return pdfAccessError("Not configured.", 503, "error");
  }

  const session = await getAuthenticatedProfile();
  if (!session) {
    return pdfAccessError("Unauthorized.", 401, "error");
  }

  if (session.profile.status === "suspended") {
    return pdfAccessError("Account suspended.", 403, "error");
  }

  const { id: pdfId } = await context.params;
  if (!pdfId) {
    return pdfAccessError("PDF id required.", 400, "unavailable");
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
    return pdfAccessError(
      error ? "Unable to load this PDF." : "PDF not found.",
      error ? 500 : 404,
      error ? "error" : "unavailable",
      error?.message
    );
  }

  if (!pdf.storage_path) {
    return pdfAccessError("PDF file is missing from storage.", 404, "unavailable");
  }

  if (!isAdmin) {
    if (!isPublishedPdf(pdf, nowMs)) {
      return pdfAccessError("This PDF is not available.", 403, "unavailable");
    }

    const isAnswer = (pdf.pdf_type || "question") === "answer";

    if (isAnswer) {
      const { data: questionPdfs, error: questionPdfsError } = await admin
        .from("pdf_resources")
        .select("*")
        .eq("subject_id", pdf.subject_id)
        .neq("pdf_type", "answer")
        .in("status", ["published", "scheduled"]);

      if (questionPdfsError) {
        return pdfAccessError(
          "Unable to verify the answer PDF pairing.",
          500,
          "error",
          questionPdfsError.message
        );
      }

      const matchedQuestion =
        (questionPdfs || []).find((q) => {
          if (!isPublishedPdf(q, nowMs)) return false;
          const ans = findAnswerForQuestion(q as typeof pdf, [pdf as typeof pdf]);
          return ans?.id === pdf.id;
        }) || null;

      const access = await canStudentAccessAnswerPdf(
        admin,
        session.userId,
        pdf,
        matchedQuestion,
        now
      );

      if (!access.allowed) {
        const state = access.reason.toLowerCase().includes("locked")
          ? "answer-locked"
          : access.reason.toLowerCase().includes("wait until")
            ? "answer-locked"
            : "preparing";
        return pdfAccessError(access.reason, 403, state);
      }
    } else {
      const access = await canStudentAccessQuestionPdf(
        admin,
        session.userId,
        pdf,
        now
      );

      if (!access.allowed) {
        const state =
          access.reason.toLowerCase().includes("locked") ||
          access.reason.toLowerCase().includes("previous daily papers")
            ? "locked"
            : "unavailable";
        return pdfAccessError(access.reason, 403, state);
      }
    }
  }

  const { data: blob, error: dlErr } = await admin.storage
    .from("pdf-resources")
    .download(pdf.storage_path);

  if (dlErr || !blob) {
    return pdfAccessError(
      "Unable to load PDF from storage. The file may be missing or the sync is incomplete.",
      502,
      "error",
      dlErr?.message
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
