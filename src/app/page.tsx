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
  CheckCircle2,
  Sparkles,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { WhatsAppButton } from "@/components/layout/WhatsAppButton";
import { VideoGrid } from "@/components/youtube/VideoGrid";
import { WeekdayInactivityWarning } from "@/components/student/WeekdayInactivityWarning";
import { fetchYouTubeVideos } from "@/lib/youtube";
import { getWebsiteSettings } from "@/lib/settings";

export const revalidate = 900;

export default async function HomePage() {
  const [settings, youtubeResult] = await Promise.all([
    getWebsiteSettings(),
    fetchYouTubeVideos(6),
  ]);

  return (
    <div className="flex flex-col">
      <WeekdayInactivityWarning />
      {/* HERO SECTION */}
      <section className="relative overflow-hidden bg-navy-950 text-white">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,_rgba(53,112,189,0.28),_transparent_55%)]" />
        <div className="container relative mx-auto px-4 sm:px-6 py-20 lg:py-28">
          <div className="max-w-3xl space-y-6">
            <Badge className="bg-navy-800 text-navy-100 border-navy-700 px-3.5 py-1 text-xs">
              <Sparkles className="h-3.5 w-3.5 mr-1.5 inline text-sky-300" />
              Sri Lankan GCE Advanced Level (A/L) Science
            </Badge>

            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight leading-[1.1]">
              Your A/L Science Journey Starts Here
            </h1>

            <p className="text-lg sm:text-xl text-slate-300 leading-relaxed max-w-2xl">
              Prepare smarter for your A/L Physics and Chemistry examinations with
              daily MCQ challenges, interactive practice, and learning resources.
            </p>

            <p className="text-sm sm:text-base italic text-amber-300/95 font-medium border-l-2 border-amber-400 pl-3.5">
              &ldquo;Work only for your success, not to bring others down.&rdquo;
            </p>

            <div className="flex flex-wrap items-center gap-4 pt-2">
              <Link href="/practice">
                <Button
                  size="lg"
                  className="bg-white text-navy-950 hover:bg-slate-100 font-semibold"
                >
                  Start Learning
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
              <WhatsAppButton
                url={settings.whatsapp_community_url}
                label="Join WhatsApp Community"
                size="lg"
              />
            </div>

            <div className="pt-6 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-slate-300">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                10-Question Daily Challenges
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                Unit-wise & Full Syllabus Practice
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                Past Paper & Model PDF Library
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* SUBJECT SECTION */}
      <section className="py-16 lg:py-20 bg-white border-b border-slate-200/80">
        <div className="container mx-auto px-4 sm:px-6">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <h2 className="text-3xl font-bold text-navy-900 tracking-tight">
              Choose Your A/L Subject
            </h2>
            <p className="mt-2 text-slate-600">
              Structured according to the official Sri Lankan GCE A/L syllabus.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-8 max-w-4xl mx-auto">
            {/* A/L Physics Card */}
            <Card className="border-slate-200 hover:border-navy-300 hover:shadow-md transition-all">
              <CardHeader className="pb-4">
                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-blue-50 text-blue-700 mb-3">
                  <Atom className="h-6 w-6" />
                </div>
                <CardTitle className="text-2xl">A/L Physics</CardTitle>
              </CardHeader>
              <CardContent className="space-y-5">
                <p className="text-slate-600 text-sm leading-relaxed">
                  Master Mechanics, Oscillations & Waves, Thermal Physics, Fields,
                  Current Electricity, Electronics, and Matter & Radiation with
                  exam-standard MCQs and PDF papers.
                </p>
                <div className="flex flex-wrap gap-2">
                  <Badge variant="physics">11 Syllabus Units</Badge>
                  <Badge variant="outline">Daily MCQs</Badge>
                  <Badge variant="outline">PDF Papers</Badge>
                </div>
                <Link href="/practice?subject=physics" className="block pt-1">
                  <Button className="w-full">
                    Explore Physics
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                </Link>
              </CardContent>
            </Card>

            {/* A/L Chemistry Card */}
            <Card className="border-slate-200 hover:border-navy-300 hover:shadow-md transition-all">
              <CardHeader className="pb-4">
                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-teal-50 text-teal-700 mb-3">
                  <FlaskConical className="h-6 w-6" />
                </div>
                <CardTitle className="text-2xl">A/L Chemistry</CardTitle>
              </CardHeader>
              <CardContent className="space-y-5">
                <p className="text-slate-600 text-sm leading-relaxed">
                  Build confidence in Atomic Structure, Bonding, Energetics,
                  Equilibrium, Electrochemistry, s/p/d-Block, and Organic Chemistry
                  with targeted practice and instant feedback.
                </p>
                <div className="flex flex-wrap gap-2">
                  <Badge variant="chemistry">14 Syllabus Units</Badge>
                  <Badge variant="outline">Daily MCQs</Badge>
                  <Badge variant="outline">PDF Papers</Badge>
                </div>
                <Link href="/practice?subject=chemistry" className="block pt-1">
                  <Button className="w-full">
                    Explore Chemistry
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                </Link>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      {/* FEATURES SECTION */}
      <section className="py-16 lg:py-20 bg-slate-50 subtle-grid">
        <div className="container mx-auto px-4 sm:px-6">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <h2 className="text-3xl font-bold text-navy-900 tracking-tight">
              Everything You Need to Excel
            </h2>
            <p className="mt-2 text-slate-600">
              Designed for focused daily revision, active recall, and measurable progress.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            <Card className="p-6 space-y-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-navy-900 text-white">
                <CalendarCheck className="h-5 w-5" />
              </div>
              <h3 className="font-semibold text-navy-900 text-lg">
                Daily MCQ Challenges
              </h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                Timed 10-question daily challenges with a 12-hour answer lock to
                encourage genuine effort and fair revision.
              </p>
            </Card>

            <Card className="p-6 space-y-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-navy-900 text-white">
                <BrainCircuit className="h-5 w-5" />
              </div>
              <h3 className="font-semibold text-navy-900 text-lg">
                Interactive Practice
              </h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                Practice unit-wise, whole-syllabus, or mixed MCQs anytime with
                immediate answer verification and explanations.
              </p>
            </Card>

            <Card className="p-6 space-y-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-navy-900 text-white">
                <FileText className="h-5 w-5" />
              </div>
              <h3 className="font-semibold text-navy-900 text-lg">
                PDF Learning Resources
              </h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                Read and download Physics and Chemistry PDFs directly, complete
                sets, and log your manual marks to unlock the next set.
              </p>
            </Card>

            <Card className="p-6 space-y-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-navy-900 text-white">
                <BarChart3 className="h-5 w-5" />
              </div>
              <h3 className="font-semibold text-navy-900 text-lg">
                Performance Tracking
              </h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                Monitor weekly and monthly trends, subject comparisons, and
                unit-wise mastery in your personal dashboard.
              </p>
            </Card>
          </div>
        </div>
      </section>

      {/* LATEST YOUTUBE VIDEOS */}
      <section className="py-16 lg:py-20 bg-white border-t border-slate-200/80">
        <div className="container mx-auto px-4 sm:px-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
            <div>
              <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-red-600 mb-2">
                <Youtube className="h-4 w-4" />
                <span>Video Lessons</span>
              </div>
              <h2 className="text-3xl font-bold text-navy-900 tracking-tight">
                Latest YouTube Videos
              </h2>
            </div>
            <Link href="/youtube">
              <Button variant="outline">
                View All Videos
                <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
          </div>

          <VideoGrid
            initialVideos={youtubeResult.videos}
            configured={youtubeResult.configured}
            error={youtubeResult.error}
          />
        </div>
      </section>

      {/* WHATSAPP COMMUNITY SECTION */}
      <section className="py-16 lg:py-20 bg-navy-900 text-white">
        <div className="container mx-auto px-4 sm:px-6">
          <div className="max-w-3xl mx-auto text-center space-y-5">
            <h2 className="text-3xl sm:text-4xl font-bold tracking-tight">
              Join Our Learning Community
            </h2>
            <p className="text-slate-300 text-base sm:text-lg leading-relaxed">
              Connect with fellow A/L students, receive updates, and stay informed
              about new learning resources and daily challenges.
            </p>
            <div className="pt-2">
              <WhatsAppButton
                url={settings.whatsapp_community_url}
                label="Join WhatsApp Community"
                size="lg"
              />
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
