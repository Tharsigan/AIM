import { NextResponse } from "next/server";
import { createClient, isSupabaseServerConfigured } from "@/lib/supabase/server";

export async function GET() {
  if (!isSupabaseServerConfigured()) {
    return NextResponse.json({
      configured: false,
      subjects: [],
      units: [],
    });
  }

  const supabase = await createClient();
  const [{ data: subjects }, { data: units }] = await Promise.all([
    supabase.from("subjects").select("*").order("name"),
    supabase.from("units").select("*").order("unit_number"),
  ]);

  return NextResponse.json({
    configured: true,
    subjects: subjects || [],
    units: units || [],
  });
}
