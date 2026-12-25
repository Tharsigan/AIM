import { NextResponse } from "next/server";
import {
  createClient,
  createSignedPdfUrls,
  getAuthenticatedProfile,
  isSupabaseServerConfigured,
} from "@/lib/supabase/server";

export async function GET() {
  if (!isSupabaseServerConfigured()) {
    return NextResponse.json({ configured: false, pdfs: [], records: [] });
  }

  const supabase = await createClient();
  const session = await getAuthenticatedProfile();
  const nowIso = new Date().toISOString();

  const { data: pdfs, error } = await supabase
    .from("pdf_resources")
    .select("*, subject:subjects(*), unit:units(*)")
    .or(`status.eq.published,and(status.eq.scheduled,scheduled_publish_at.lte.${nowIso})`)
    .order("is_structured_set", { ascending: false })
    .order("set_order", { ascending: true })
    .order("created_at", { ascending: false });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  let records: Record<string, unknown>[] = [];
  let signedUrlMap = new Map<string, string>();

  if (session) {
    const [{ data: recs }, urlMap] = await Promise.all([
      supabase
        .from("pdf_practice_records")
        .select("*")
        .eq("student_id", session.userId)
        .order("submitted_at", { ascending: false }),
      createSignedPdfUrls(
        (pdfs || []).map((p) => p.storage_path).filter(Boolean),
        900
      ),
    ]);
    records = recs || [];
    signedUrlMap = urlMap;
  }

  const sanitizedPdfs = (pdfs || []).map((pdf) => ({
    ...pdf,
    public_url: session ? signedUrlMap.get(pdf.storage_path) || "" : "",
    storage_path: session ? pdf.storage_path : "",
  }));

  return NextResponse.json({
    configured: true,
    authenticated: Boolean(session),
    pdfs: sanitizedPdfs,
    records,
  });
}
