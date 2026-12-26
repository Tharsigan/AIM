"use client";

import React from "react";
import Link from "next/link";
import { Atom, Target, BookOpen, ShieldCheck, ArrowRight } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useI18n } from "@/i18n/provider";

export default function AboutPage() {
  const { dict } = useI18n();

  return (
    <div className="container mx-auto px-4 sm:px-6 py-12 max-w-4xl space-y-10">
      <div className="space-y-3">
        <Badge variant="outline" className="px-3 py-1 text-xs">
          <Atom className="h-3.5 w-3.5 mr-1.5 inline" />
          {dict.about.badge}
        </Badge>
        <h1 className="text-3xl sm:text-4xl font-bold text-navy-900 dark:text-[#F1F5F9] tracking-tight">
          {dict.about.title}
        </h1>
        <p className="text-slate-600 dark:text-[#A1AAB8] text-base sm:text-lg leading-relaxed">
          {dict.about.subtitle}
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card className="p-6 space-y-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-navy-900 dark:bg-navy-500 text-white">
            <Target className="h-5 w-5" />
          </div>
          <h2 className="text-lg font-semibold text-navy-900 dark:text-[#F1F5F9]">
            {dict.about.missionTitle}
          </h2>
          <p className="text-sm text-slate-600 dark:text-[#A1AAB8] leading-relaxed">
            {dict.about.missionDesc}
          </p>
        </Card>

        <Card className="p-6 space-y-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-navy-900 dark:bg-navy-500 text-white">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <h2 className="text-lg font-semibold text-navy-900 dark:text-[#F1F5F9]">
            {dict.about.philosophyTitle}
          </h2>
          <p className="text-sm text-slate-600 dark:text-[#A1AAB8] leading-relaxed">
            {dict.about.philosophyDesc}
          </p>
        </Card>

        <Card className="p-6 space-y-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-navy-900 dark:bg-navy-500 text-white">
            <BookOpen className="h-5 w-5" />
          </div>
          <h2 className="text-lg font-semibold text-navy-900 dark:text-[#F1F5F9]">
            {dict.about.coverageTitle}
          </h2>
          <p className="text-sm text-slate-600 dark:text-[#A1AAB8] leading-relaxed">
            {dict.about.coverageDesc}
          </p>
        </Card>
      </div>

      <div>
        <Link href="/dashboard/daily-mcqs">
          <Button size="lg">
            {dict.nav.dailyMcq}
            <ArrowRight className="h-4 w-4" />
          </Button>
        </Link>
      </div>
    </div>
  );
}
