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

    const subsByStudent = new Map<string, { count: number; totalScore: number }>();
    for (const s of submissions || []) {
      const entry = subsByStudent.get(s.student_id) || { count: 0, totalScore: 0 };
      entry.count += 1;
      entry.totalScore += Number(s.score_percentage);
      subsByStudent.set(s.student_id, entry);
    }

    const pdfsByStudent = new Map<string, number>();
    for (const p of pdfRecords || []) {
      pdfsByStudent.set(p.student_id, (pdfsByStudent.get(p.student_id) || 0) + 1);
    }

    const enriched = (students || []).map((st) => {
      const subStats = subsByStudent.get(st.id);
      const avgScore =
        subStats && subStats.count > 0
          ? Number((subStats.totalScore / subStats.count).toFixed(1))
          : 0;

      return {
        ...st,
        quizzes_completed: subStats?.count || 0,
        pdf_papers_completed: pdfsByStudent.get(st.id) || 0,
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
