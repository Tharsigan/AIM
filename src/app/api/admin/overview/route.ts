import { NextResponse } from "next/server";
import { createAdminClient, requireAdmin } from "@/lib/supabase/server";

export async function GET() {
  try {
    await requireAdmin();
    const admin = createAdminClient();
    const [
      { count: totalStudents },
      { data: subjects },
      { data: pdfs },
      { data: recentSubmissions },
    ] = await Promise.all([
      admin.from("profiles").select("*", { count: "exact", head: true }).eq("role", "student"),
      admin.from("subjects").select("*"),
      admin.from("pdf_resources").select("id, subject_id, status"),
      admin
        .from("student_submissions")
        .select("*, student:profiles(full_name, email), subject:subjects(name)")
        .order("submitted_at", { ascending: false })
        .limit(12),
    ]);

    const physicsId = subjects?.find((s) => s.slug === "physics")?.id;
    const chemistryId = subjects?.find((s) => s.slug === "chemistry")?.id;

    const physicsPdfs = (pdfs || []).filter((p) => p.subject_id === physicsId).length;
    const chemistryPdfs = (pdfs || []).filter((p) => p.subject_id === chemistryId).length;

    return NextResponse.json({
      totalStudents: totalStudents || 0,
      physicsPdfs,
      chemistryPdfs,
      recentSubmissions: recentSubmissions || [],
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Error";
    if (msg === "UNAUTHORIZED") return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (msg === "FORBIDDEN") return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
