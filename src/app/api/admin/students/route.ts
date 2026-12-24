import { NextResponse } from "next/server";
import { createAdminClient, requireAdmin } from "@/lib/supabase/server";

export async function GET() {
  try {
    await requireAdmin();
    const admin = createAdminClient();

    const [{ data: students, error }, { data: submissions }, { data: pdfRecords }] =
      await Promise.all([
        admin
          .from("profiles")
          .select("*")
          .eq("role", "student")
          .order("created_at", { ascending: false }),
        admin
          .from("student_submissions")
          .select("student_id, total_questions, correct_count, score_percentage"),
        admin.from("pdf_practice_records").select("student_id, percentage"),
      ]);

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });

    const enriched = (students || []).map((st) => {
      const subs = (submissions || []).filter((s) => s.student_id === st.id);
      const pdfs = (pdfRecords || []).filter((p) => p.student_id === st.id);
      const avgScore =
        subs.length > 0
          ? Number(
              (
                subs.reduce((a, s) => a + Number(s.score_percentage), 0) /
                subs.length
              ).toFixed(1)
            )
          : 0;

      return {
        ...st,
        quizzes_completed: subs.length,
        pdf_papers_completed: pdfs.length,
        average_score: avgScore,
      };
    });

    return NextResponse.json({ students: enriched });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Error";
    if (msg === "UNAUTHORIZED") return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (msg === "FORBIDDEN") return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
