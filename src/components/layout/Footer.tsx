"use client";

import React from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { Atom, Mail, Phone, Youtube, MessageCircle } from "lucide-react";
import type { WebsiteSettings } from "@/types/database";
import { useI18n } from "@/i18n/provider";

export function Footer({ settings }: { settings: WebsiteSettings }) {
  const pathname = usePathname();
  const { dict, t } = useI18n();
  if (pathname.startsWith("/admin") || pathname.startsWith("/dashboard")) {
    return null;
  }

  return (
    <footer className="bg-navy-950 text-slate-300 border-t border-navy-800 pb-[env(safe-area-inset-bottom)]">
      <div className="container mx-auto px-4 sm:px-6 py-10 sm:py-12">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
          {/* Brand */}
          <div className="md:col-span-2 space-y-4">
            <Link href="/" className="flex items-center gap-2.5">
              <Image
                src="/brand/aim-logo.png"
                alt="AIM Logo"
                width={40}
                height={40}
                className="h-10 w-10 rounded-full object-contain bg-white p-0.5"
              />
              <div>
                <span className="block text-base font-bold text-white">
                  {dict.common.brandFull}
                </span>
                <span className="block text-[11px] uppercase tracking-wider text-navy-300">
                  {dict.footer.alSubjectsSubtitle}
                </span>
              </div>
            </Link>
            <p className="text-sm text-slate-400 max-w-md leading-relaxed">
              {settings.site_description}
            </p>
            <p className="text-xs italic text-amber-300/90 font-medium">
              &ldquo;{dict.common.motto}&rdquo;
            </p>
            <div className="pt-1">
              <a
                href={settings.whatsapp_community_url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 transition-colors"
              >
                <MessageCircle className="h-4 w-4" />
                <span>{dict.footer.joinWhatsappCommunity}</span>
              </a>
            </div>
          </div>

          {/* Quick Links */}
          <div>
            <h4 className="text-sm font-semibold text-white uppercase tracking-wider mb-4">
              {dict.footer.platform}
            </h4>
            <ul className="space-y-2.5 text-sm">
              <li>
                <Link href="/about" className="hover:text-white transition-colors">
                  {dict.nav.about}
                </Link>
              </li>
              <li>
                <Link
                  href="/dashboard/daily-mcqs"
                  className="hover:text-white transition-colors"
                >
                  {dict.nav.dailyMcq}
                </Link>
              </li>
              <li>
                <Link
                  href="/youtube"
                  className="inline-flex items-center gap-1.5 hover:text-white transition-colors"
                >
                  <Youtube className="h-4 w-4 text-red-400" />
                  <span>{dict.nav.youtube}</span>
                </Link>
              </li>
            </ul>
          </div>

          {/* Support & Legal */}
          <div>
            <h4 className="text-sm font-semibold text-white uppercase tracking-wider mb-4">
              {dict.footer.supportLegal}
            </h4>
            <ul className="space-y-2.5 text-sm">
              <li>
                <Link href="/contact" className="hover:text-white transition-colors">
                  {dict.footer.contactUs}
                </Link>
              </li>
              <li>
                <Link href="/privacy" className="hover:text-white transition-colors">
                  {dict.nav.privacy}
                </Link>
              </li>
              <li>
                <Link href="/terms" className="hover:text-white transition-colors">
                  {dict.nav.terms}
                </Link>
              </li>
              <li className="pt-2 flex items-center gap-2 text-xs text-slate-400">
                <Mail className="h-3.5 w-3.5 shrink-0" />
                <span>{settings.contact_email}</span>
              </li>
              <li className="flex items-center gap-2 text-xs text-slate-400">
                <Phone className="h-3.5 w-3.5 shrink-0" />
                <span>{settings.contact_phone}</span>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 pt-6 border-t border-navy-800 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-400">
          <p>{t("footer.copyright", { year: new Date().getFullYear() })}</p>
          <p>{dict.common.alScience}</p>
        </div>
      </div>
    </footer>
  );
}
