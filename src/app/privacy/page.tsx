"use client";

import React from "react";
import { useI18n } from "@/i18n/provider";

export default function PrivacyPage() {
  const { dict } = useI18n();

  return (
    <div className="container mx-auto px-4 sm:px-6 py-12 max-w-3xl space-y-6">
      <div className="space-y-2">
        <h1 className="text-3xl font-bold text-navy-900 dark:text-[#F1F5F9]">{dict.privacy.title}</h1>
        <p className="text-xs text-slate-500 dark:text-[#778294]">{dict.privacy.lastUpdated}</p>
      </div>

      <p className="text-slate-600 dark:text-[#A1AAB8] leading-relaxed">{dict.privacy.intro}</p>

      <section className="space-y-2">
        <h2 className="text-lg font-semibold text-navy-900 dark:text-[#F1F5F9]">
          {dict.privacy.section1Title}
        </h2>
        <p className="text-sm text-slate-600 dark:text-[#A1AAB8] leading-relaxed">
          {dict.privacy.section1Body}
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-lg font-semibold text-navy-900 dark:text-[#F1F5F9]">
          {dict.privacy.section2Title}
        </h2>
        <p className="text-sm text-slate-600 dark:text-[#A1AAB8] leading-relaxed">
          {dict.privacy.section2Body}
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-lg font-semibold text-navy-900 dark:text-[#F1F5F9]">
          {dict.privacy.section3Title}
        </h2>
        <p className="text-sm text-slate-600 dark:text-[#A1AAB8] leading-relaxed">
          {dict.privacy.section3Body}
        </p>
      </section>
    </div>
  );
}
