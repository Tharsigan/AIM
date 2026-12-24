import React from "react";
import { Mail, Phone, MessageCircle } from "lucide-react";
import { Card } from "@/components/ui/card";
import { getWebsiteSettings } from "@/lib/settings";
import { WhatsAppButton } from "@/components/layout/WhatsAppButton";

export const metadata = {
  title: "Contact Us",
};

export default async function ContactPage() {
  const settings = await getWebsiteSettings();

  return (
    <div className="container mx-auto px-4 sm:px-6 py-12 max-w-4xl space-y-8">
      <div className="space-y-2">
        <h1 className="text-3xl font-bold text-navy-900">Contact Us</h1>
        <p className="text-slate-600">
          Have questions about A/L Physics & Chemistry resources or your student
          account? Reach out to us through any of the channels below.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card className="p-6 space-y-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-navy-100 text-navy-900">
            <Mail className="h-5 w-5" />
          </div>
          <h3 className="font-semibold text-navy-900">Email Support</h3>
          <p className="text-sm text-slate-600">{settings.contact_email}</p>
        </Card>

        <Card className="p-6 space-y-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-navy-100 text-navy-900">
            <Phone className="h-5 w-5" />
          </div>
          <h3 className="font-semibold text-navy-900">Phone / Hotline</h3>
          <p className="text-sm text-slate-600">{settings.contact_phone}</p>
        </Card>

        <Card className="p-6 space-y-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-emerald-100 text-emerald-700">
            <MessageCircle className="h-5 w-5" />
          </div>
          <h3 className="font-semibold text-navy-900">WhatsApp Community</h3>
          <WhatsAppButton
            url={settings.whatsapp_community_url}
            label="Join Community"
            size="sm"
          />
        </Card>
      </div>
    </div>
  );
}
