import { NextResponse } from "next/server";
import { revalidateTag } from "next/cache";
import { createAdminClient, requireAdmin } from "@/lib/supabase/server";
import { validateWebsiteSettingsInput } from "@/lib/admin-guards";

export async function GET() {
  try {
    await requireAdmin();
    const admin = createAdminClient();
    const { data, error } = await admin
      .from("website_settings")
      .select("*")
      .limit(1)
      .single();

    if (error && error.code !== "PGRST116") {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    return NextResponse.json({ settings: data || null });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Error";
    if (msg === "UNAUTHORIZED") return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (msg === "FORBIDDEN") return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  try {
    const session = await requireAdmin();
    const admin = createAdminClient();
    const body = await req.json();

    const payload = {
      whatsapp_community_url: body.whatsapp_community_url?.trim(),
      contact_email: body.contact_email?.trim(),
      contact_phone: body.contact_phone?.trim(),
      site_description: body.site_description?.trim(),
      updated_by: session.userId,
      updated_at: new Date().toISOString(),
    };

    const validation = validateWebsiteSettingsInput(payload);
    if (!validation.valid) {
      return NextResponse.json({ error: validation.error }, { status: 400 });
    }

    const { data: existing } = await admin
      .from("website_settings")
      .select("id")
      .limit(1)
      .maybeSingle();

    if (existing) {
      const { data, error } = await admin
        .from("website_settings")
        .update(payload)
        .eq("id", existing.id)
        .select()
        .single();
      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
      revalidateTag("website-settings");
      return NextResponse.json({ settings: data });
    } else {
      const { data, error } = await admin
        .from("website_settings")
        .insert(payload)
        .select()
        .single();
      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
      revalidateTag("website-settings");
      return NextResponse.json({ settings: data });
    }
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Error";
    if (msg === "UNAUTHORIZED") return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (msg === "FORBIDDEN") return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
