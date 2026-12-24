import { NextResponse } from "next/server";
import { getAuthenticatedProfile } from "@/lib/supabase/server";

export async function GET() {
  const session = await getAuthenticatedProfile();
  if (!session) {
    return NextResponse.json({ profile: null }, { status: 401 });
  }
  return NextResponse.json({ profile: session.profile });
}
