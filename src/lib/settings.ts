import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { unstable_cache } from "next/cache";
import { isSupabaseServerConfigured } from "@/lib/supabase/server";
import type { WebsiteSettings } from "@/types/database";

const DEFAULT_SETTINGS: WebsiteSettings = {
  id: "default",
  whatsapp_community_url:
    process.env.NEXT_PUBLIC_DEFAULT_WHATSAPP_URL || "https://chat.whatsapp.com/",
  contact_email: "support@alscience.lk",
  contact_phone: "+94 77 000 0000",
  site_description:
    "Sri Lankan GCE A/L Physics and Chemistry Learning Platform with Daily MCQ Challenges, AI-powered PDF resources, and interactive practice.",
  updated_by: null,
  updated_at: new Date().toISOString(),
};

const fetchWebsiteSettingsCached = unstable_cache(
  async (): Promise<WebsiteSettings> => {
    try {
      const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
      const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
      if (!url || !key) return DEFAULT_SETTINGS;

      const supabase = createSupabaseClient(url, key, {
        auth: { autoRefreshToken: false, persistSession: false },
      });
      const { data, error } = await supabase
        .from("website_settings")
        .select("*")
        .limit(1)
        .single();

      if (error || !data) return DEFAULT_SETTINGS;
      const settings = data as WebsiteSettings;
      if (
        !settings.whatsapp_community_url ||
        settings.whatsapp_community_url.includes("your-community-invite-code") ||
        settings.whatsapp_community_url === "https://chat.whatsapp.com/"
      ) {
        settings.whatsapp_community_url = DEFAULT_SETTINGS.whatsapp_community_url;
      }
      return settings;
    } catch {
      return DEFAULT_SETTINGS;
    }
  },
  ["website-settings"],
  { revalidate: 300, tags: ["website-settings"] }
);

export async function getWebsiteSettings(): Promise<WebsiteSettings> {
  if (!isSupabaseServerConfigured()) {
    return DEFAULT_SETTINGS;
  }
  return fetchWebsiteSettingsCached();
}
