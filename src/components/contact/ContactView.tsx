"use client";

import React from "react";
import { Mail, Phone, MessageCircle } from "lucide-react";
import { Card } from "@/components/ui/card";
import { WhatsAppButton } from "@/components/layout/WhatsAppButton";
import { useI18n } from "@/i18n/provider";
import type { WebsiteSettings } from "@/types/database";

export function ContactView({ settings }: { settings: WebsiteSettings }) {
  const { dict } = useI18n();

  return (
    <div className="container mx-auto px-4 sm:px-6 py-12 max-w-4xl space-y-8">
      <div className="space-y-2">
        <h1 className="text-3xl font-bold text-navy-900 dark:text-[#F1F5F9]">{dict.contact.title}</h1>
        <p className="text-slate-600 dark:text-[#A1AAB8]">{dict.contact.subtitle}</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card className="p-6 space-y-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-navy-100 text-navy-900 dark:bg-[#1D2330] dark:text-[#F1F5F9]">
            <Mail className="h-5 w-5" />
          </div>
          <h3 className="font-semibold text-navy-900 dark:text-[#F1F5F9]">{dict.contact.emailTitle}</h3>
          <p className="text-sm text-slate-600 dark:text-[#A1AAB8] break-all">{settings.contact_email}</p>
        </Card>

        <Card className="p-6 space-y-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-navy-100 text-navy-900 dark:bg-[#1D2330] dark:text-[#F1F5F9]">
            <Phone className="h-5 w-5" />
          </div>
          <h3 className="font-semibold text-navy-900 dark:text-[#F1F5F9]">{dict.contact.phoneTitle}</h3>
          <p className="text-sm text-slate-600 dark:text-[#A1AAB8]">{settings.contact_phone}</p>
        </Card>

        <Card className="p-6 space-y-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
            <MessageCircle className="h-5 w-5" />
          </div>
          <h3 className="font-semibold text-navy-900 dark:text-[#F1F5F9]">{dict.contact.whatsappTitle}</h3>
          <p className="text-xs text-slate-500 dark:text-[#A1AAB8]">{dict.contact.whatsappDesc}</p>
          <WhatsAppButton
            url={settings.whatsapp_community_url}
            label={dict.contact.joinWhatsapp}
            size="sm"
          />
        </Card>
      </div>
    </div>
  );
}
