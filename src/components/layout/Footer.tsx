"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Atom, Mail, Phone, Youtube, MessageCircle } from "lucide-react";
import type { WebsiteSettings } from "@/types/database";

export function Footer({ settings }: { settings: WebsiteSettings }) {
  const pathname = usePathname();
  if (pathname.startsWith("/admin") || pathname.startsWith("/dashboard")) {
    return null;
  }

  return (
    <footer className="bg-navy-950 text-slate-300 border-t border-navy-800">
      <div className="container mx-auto px-4 sm:px-6 py-12">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
          {/* Brand */}
          <div className="md:col-span-2 space-y-4">
            <Link href="/" className="flex items-center gap-2.5">
              <img
                src="/brand/aim-logo.png"
                alt="AIM Logo"
                className="h-10 w-10 rounded-full object-contain bg-white p-0.5"
              />
              <div>
                <span className="block text-base font-bold text-white">
                  AIM — Achievers In Mathematics
                </span>
                <span className="block text-[11px] uppercase tracking-wider text-navy-300">
                  Sri Lankan GCE A/L Physics & Chemistry
                </span>
              </div>
            </Link>
            <p className="text-sm text-slate-400 max-w-md leading-relaxed">
              {settings.site_description}
            </p>
            <p className="text-xs italic text-amber-300/90 font-medium">
              &ldquo;Work only for your success, not to bring others down.&rdquo;
            </p>
            <div className="pt-1">
              <a
                href={settings.whatsapp_community_url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 transition-colors"
              >
                <MessageCircle className="h-4 w-4" />
                <span>Join WhatsApp Community</span>
              </a>
            </div>
          </div>

          {/* Quick Links */}
          <div>
            <h4 className="text-sm font-semibold text-white uppercase tracking-wider mb-4">
              Platform
            </h4>
            <ul className="space-y-2.5 text-sm">
              <li>
                <Link href="/about" className="hover:text-white transition-colors">
                  About Us
                </Link>
              </li>
              <li>
                <Link href="/practice" className="hover:text-white transition-colors">
                  Daily MCQ
                </Link>
              </li>
              <li>
                <Link href="/pdf-library" className="hover:text-white transition-colors">
                  PDF Library
                </Link>
              </li>
              <li>
                <Link
                  href="/youtube"
                  className="inline-flex items-center gap-1.5 hover:text-white transition-colors"
                >
                  <Youtube className="h-4 w-4 text-red-400" />
                  <span>YouTube</span>
                </Link>
              </li>
            </ul>
          </div>

          {/* Support & Legal */}
          <div>
            <h4 className="text-sm font-semibold text-white uppercase tracking-wider mb-4">
              Support & Legal
            </h4>
            <ul className="space-y-2.5 text-sm">
              <li>
                <Link href="/contact" className="hover:text-white transition-colors">
                  Contact
                </Link>
              </li>
              <li>
                <Link href="/privacy" className="hover:text-white transition-colors">
                  Privacy Policy
                </Link>
              </li>
              <li>
                <Link href="/terms" className="hover:text-white transition-colors">
                  Terms and Conditions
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
          <p>
            © {new Date().getFullYear()} AIM — Achievers In Mathematics. Built for Sri Lankan GCE A/L Students.
          </p>
          <p>GCE Advanced Level • Physics & Chemistry</p>
        </div>
      </div>
    </footer>
  );
}
