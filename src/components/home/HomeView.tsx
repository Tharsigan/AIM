"use client";

import React from "react";
import Link from "next/link";
import {
  Atom,
  FlaskConical,
  CalendarCheck,
  BrainCircuit,
  FileText,
  BarChart3,
  ArrowRight,
  Youtube,
  ExternalLink,
  CheckCircle2,
  Sparkles,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { WhatsAppButton } from "@/components/layout/WhatsAppButton";
import { VideoGrid } from "@/components/youtube/VideoGrid";
import { Mascot } from "@/components/ui/Mascot";
import { useI18n } from "@/i18n/provider";
import type { YouTubeVideo } from "@/types/database";

interface HomeViewProps {
  whatsappUrl: string;
  youtubeResult: {
    videos: YouTubeVideo[];
    channelUrl?: string | null;
    configured: boolean;
    error?: string;
  };
}

export function HomeView({ whatsappUrl, youtubeResult }: HomeViewProps) {
  const { dict } = useI18n();

  return (
    <div className="flex flex-col">
      {/* HERO SECTION */}
      <section className="relative overflow-hidden bg-navy-950 text-white">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,_rgba(53,112,189,0.28),_transparent_55%)]" />
        <div className="container relative mx-auto px-4 sm:px-6 py-8 sm:py-14 lg:py-24">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-8 lg:gap-12">
            <div className="max-w-2xl space-y-4 sm:space-y-5 lg:space-y-6">
              <Badge className="bg-navy-800/90 text-navy-100 border-navy-700 px-3 py-1 text-[11px] sm:text-xs max-w-full">
                <Sparkles className="h-3.5 w-3.5 mr-1.5 inline text-sky-300 shrink-0" />
                <span className="truncate">{dict.home.badge}</span>
              </Badge>

              <h1 className="text-[clamp(1.65rem,6.5vw,2.35rem)] sm:text-5xl lg:text-6xl font-bold tracking-tight leading-[1.2] sm:leading-[1.15] text-balance">
                {dict.home.heroTitle}
              </h1>

              <p className="text-sm sm:text-lg lg:text-xl text-slate-300 leading-relaxed max-w-2xl">
                {dict.home.heroSubtitle}
              </p>

              <p className="text-xs sm:text-base italic text-amber-300/95 font-medium border-l-2 border-amber-400 pl-3 sm:pl-3.5 leading-relaxed">
                &ldquo;{dict.common.motto}&rdquo;
              </p>

              <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-3 sm:gap-4 pt-1 sm:pt-2">
                <Link href="/dashboard/daily-mcqs" className="w-full sm:w-auto">
                  <Button
                    size="lg"
                    className="w-full sm:w-auto min-h-[48px] bg-white text-navy-950 hover:bg-slate-100 font-semibold shadow-sm"
                  >
                    {dict.home.startLearning}
                    <ArrowRight className="h-4 w-4 shrink-0" />
                  </Button>
                </Link>
                <WhatsAppButton
                  url={whatsappUrl}
                  label={dict.nav.joinWhatsapp}
                  size="lg"
                  variant="outline"
                  className="w-full sm:w-auto"
                />
              </div>

              <div className="pt-2 sm:pt-5 grid grid-cols-1 sm:flex sm:flex-wrap items-center gap-2 sm:gap-x-6 sm:gap-y-2 text-xs sm:text-sm text-slate-300">
                <span className="inline-flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
                  <span>{dict.home.highlight1}</span>
                </span>
                <span className="inline-flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
                  <span>{dict.home.highlight2}</span>
                </span>
                <span className="inline-flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
                  <span>{dict.home.highlight3}</span>
                </span>
              </div>
            </div>

            <div className="flex justify-center lg:justify-end shrink-0">
              <Mascot
                variant="hero"
                priority
                className="w-[200px] sm:w-[320px] lg:w-[440px] xl:w-[470px]"
              />
            </div>
          </div>
        </div>
      </section>

      {/* SUBJECT SECTION */}
      <section className="py-10 sm:py-14 lg:py-20 bg-white border-b border-slate-200/80 dark:bg-[#11141B] dark:border-[#293140]">
        <div className="container mx-auto px-4 sm:px-6">
          <div className="text-center max-w-2xl mx-auto mb-8 sm:mb-12">
            <h2 className="text-2xl sm:text-3xl font-bold text-navy-900 dark:text-[#F1F5F9] tracking-tight">
              {dict.home.chooseSubjectTitle}
            </h2>
            <p className="mt-2 text-sm sm:text-base text-slate-600 dark:text-[#A1AAB8]">
              {dict.home.chooseSubjectSubtitle}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6 lg:gap-8 max-w-4xl mx-auto">
            {/* A/L Physics Pathway Card */}
            <Link
              href="/dashboard/daily-mcqs"
              className="group block h-full rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-navy-700"
            >
              <Card className="h-full flex flex-col justify-between rounded-2xl border-slate-200 group-hover:border-navy-400 dark:border-[#293140] dark:group-hover:border-navy-500 group-hover:shadow-md group-active:scale-[0.99] transition-all">
                <CardHeader className="p-5 sm:p-6 pb-3 sm:pb-4">
                  <div className="flex items-center justify-between gap-3 mb-3">
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300 group-hover:scale-105 transition-transform">
                      <Atom className="h-6 w-6" />
                    </div>
                    <Badge variant="physics">11 {dict.common.units}</Badge>
                  </div>
                  <CardTitle className="text-xl sm:text-2xl group-hover:text-navy-700 dark:group-hover:text-navy-300 transition-colors">
                    {dict.common.alPhysics}
                  </CardTitle>
                </CardHeader>
                <CardContent className="p-5 sm:p-6 pt-0 flex-1 flex flex-col justify-between gap-5">
                  <div className="space-y-4">
                    <p className="text-slate-600 dark:text-[#A1AAB8] text-sm leading-relaxed">
                      {dict.home.physicsDesc}
                    </p>
                    <div className="flex flex-wrap gap-2">
                      <Badge variant="outline">MCQ</Badge>
                      <Badge variant="outline">PDF</Badge>
                    </div>
                  </div>
                  <div className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-navy-900 px-4 py-2.5 text-sm font-semibold text-white group-hover:bg-navy-800 dark:bg-navy-500 dark:group-hover:bg-navy-400 transition-colors">
                    <span>{dict.home.explorePhysics}</span>
                    <ArrowRight className="h-4 w-4 shrink-0 group-hover:translate-x-0.5 transition-transform" />
                  </div>
                </CardContent>
              </Card>
            </Link>

            {/* A/L Chemistry Pathway Card */}
            <Link
              href="/dashboard/daily-mcqs"
              className="group block h-full rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-navy-700"
            >
              <Card className="h-full flex flex-col justify-between rounded-2xl border-slate-200 group-hover:border-navy-400 dark:border-[#293140] dark:group-hover:border-navy-500 group-hover:shadow-md group-active:scale-[0.99] transition-all">
                <CardHeader className="p-5 sm:p-6 pb-3 sm:pb-4">
                  <div className="flex items-center justify-between gap-3 mb-3">
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-teal-700 dark:bg-teal-950/60 dark:text-teal-300 group-hover:scale-105 transition-transform">
                      <FlaskConical className="h-6 w-6" />
                    </div>
                    <Badge variant="chemistry">14 {dict.common.units}</Badge>
                  </div>
                  <CardTitle className="text-xl sm:text-2xl group-hover:text-navy-700 dark:group-hover:text-navy-300 transition-colors">
                    {dict.common.alChemistry}
                  </CardTitle>
                </CardHeader>
                <CardContent className="p-5 sm:p-6 pt-0 flex-1 flex flex-col justify-between gap-5">
                  <div className="space-y-4">
                    <p className="text-slate-600 dark:text-[#A1AAB8] text-sm leading-relaxed">
                      {dict.home.chemistryDesc}
                    </p>
                    <div className="flex flex-wrap gap-2">
                      <Badge variant="outline">MCQ</Badge>
                      <Badge variant="outline">PDF</Badge>
                    </div>
                  </div>
                  <div className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-navy-900 px-4 py-2.5 text-sm font-semibold text-white group-hover:bg-navy-800 dark:bg-navy-500 dark:group-hover:bg-navy-400 transition-colors">
                    <span>{dict.home.exploreChemistry}</span>
                    <ArrowRight className="h-4 w-4 shrink-0 group-hover:translate-x-0.5 transition-transform" />
                  </div>
                </CardContent>
              </Card>
            </Link>
          </div>
        </div>
      </section>

      {/* FEATURES SECTION */}
      <section className="py-10 sm:py-14 lg:py-20 bg-slate-50 dark:bg-[#0B0D12] subtle-grid">
        <div className="container mx-auto px-4 sm:px-6">
          <div className="text-center max-w-2xl mx-auto mb-8 sm:mb-12">
            <h2 className="text-2xl sm:text-3xl font-bold text-navy-900 dark:text-[#F1F5F9] tracking-tight">
              {dict.home.featuresTitle}
            </h2>
            <p className="mt-2 text-sm sm:text-base text-slate-600 dark:text-[#A1AAB8]">
              {dict.home.featuresSubtitle}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
            <Card className="p-5 sm:p-6 space-y-3 rounded-2xl">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-navy-900 dark:bg-navy-500 text-white">
                <CalendarCheck className="h-5 w-5" />
              </div>
              <h3 className="font-semibold text-navy-900 dark:text-[#F1F5F9] text-base sm:text-lg">
                {dict.home.feature1Title}
              </h3>
              <p className="text-sm text-slate-600 dark:text-[#A1AAB8] leading-relaxed">
                {dict.home.feature1Desc}
              </p>
            </Card>

            <Card className="p-5 sm:p-6 space-y-3 rounded-2xl">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-navy-900 dark:bg-navy-500 text-white">
                <BrainCircuit className="h-5 w-5" />
              </div>
              <h3 className="font-semibold text-navy-900 dark:text-[#F1F5F9] text-base sm:text-lg">
                {dict.home.feature2Title}
              </h3>
              <p className="text-sm text-slate-600 dark:text-[#A1AAB8] leading-relaxed">
                {dict.home.feature2Desc}
              </p>
            </Card>

            <Card className="p-5 sm:p-6 space-y-3 rounded-2xl">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-navy-900 dark:bg-navy-500 text-white">
                <FileText className="h-5 w-5" />
              </div>
              <h3 className="font-semibold text-navy-900 dark:text-[#F1F5F9] text-base sm:text-lg">
                {dict.home.feature3Title}
              </h3>
              <p className="text-sm text-slate-600 dark:text-[#A1AAB8] leading-relaxed">
                {dict.home.feature3Desc}
              </p>
            </Card>

            <Card className="p-5 sm:p-6 space-y-3 rounded-2xl">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-navy-900 dark:bg-navy-500 text-white">
                <BarChart3 className="h-5 w-5" />
              </div>
              <h3 className="font-semibold text-navy-900 dark:text-[#F1F5F9] text-base sm:text-lg">
                {dict.home.feature4Title}
              </h3>
              <p className="text-sm text-slate-600 dark:text-[#A1AAB8] leading-relaxed">
                {dict.home.feature4Desc}
              </p>
            </Card>
          </div>
        </div>
      </section>

      {/* LATEST YOUTUBE VIDEOS */}
      <section className="py-10 sm:py-14 lg:py-20 bg-white border-t border-slate-200/80 dark:bg-[#11141B] dark:border-[#293140]">
        <div className="container mx-auto px-4 sm:px-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8 sm:mb-10">
            <div>
              <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-red-600 dark:text-red-400 mb-2">
                <Youtube className="h-4 w-4" />
                <span>{dict.youtube.title}</span>
              </div>
              <h2 className="text-2xl sm:text-3xl font-bold text-navy-900 dark:text-[#F1F5F9] tracking-tight">
                {dict.home.videosTitle}
              </h2>
              <p className="mt-1 text-sm text-slate-600 dark:text-[#A1AAB8]">{dict.home.videosSubtitle}</p>
            </div>
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 w-full sm:w-auto">
              {youtubeResult.channelUrl && (
                <a
                  href={youtubeResult.channelUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[44px] w-full sm:w-auto items-center justify-center gap-2 rounded-lg border border-red-200 bg-red-50 px-4 py-2 text-sm font-semibold text-red-700 hover:bg-red-100 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300 dark:hover:bg-red-950/70 transition-colors"
                >
                  <Youtube className="h-4 w-4 shrink-0" />
                  <span>{dict.youtube.goToChannel}</span>
                  <ExternalLink className="h-3.5 w-3.5 shrink-0 opacity-80" />
                </a>
              )}
              <Link href="/youtube" className="w-full sm:w-auto">
                <Button variant="outline" className="w-full sm:w-auto min-h-[44px]">
                  {dict.home.viewAllVideos}
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
            </div>
          </div>

          <VideoGrid
            initialVideos={youtubeResult.videos}
            configured={youtubeResult.configured}
            error={youtubeResult.error}
          />
        </div>
      </section>

      {/* WHATSAPP COMMUNITY SECTION */}
      <section className="py-12 sm:py-16 lg:py-20 bg-navy-900 text-white">
        <div className="container mx-auto px-4 sm:px-6">
          <div className="max-w-4xl mx-auto flex flex-col md:flex-row items-center justify-center gap-6 sm:gap-10 text-center md:text-left">
            <Mascot
              variant="cheer"
              className="w-[190px] sm:w-[220px] lg:w-[240px]"
            />
            <div className="max-w-xl space-y-4 sm:space-y-5">
              <h2 className="text-2xl sm:text-4xl font-bold tracking-tight text-balance">
                {dict.home.ctaTitle}
              </h2>
              <p className="text-slate-300 text-sm sm:text-lg leading-relaxed">
                {dict.home.ctaSubtitle}
              </p>
              <div className="flex flex-col sm:flex-row sm:flex-wrap justify-center md:justify-start gap-3 pt-2">
                <Link href="/register" className="w-full sm:w-auto">
                  <Button
                    size="lg"
                    className="w-full sm:w-auto min-h-[48px] bg-white text-navy-950 hover:bg-slate-100 font-semibold"
                  >
                    {dict.home.createFreeAccount}
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                </Link>
                <WhatsAppButton
                  url={whatsappUrl}
                  label={dict.footer.joinWhatsappCommunity}
                  size="lg"
                  className="w-full sm:w-auto"
                />
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
