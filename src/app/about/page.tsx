import React from "react";
import Link from "next/link";
import { Atom, Target, BookOpen, ShieldCheck, ArrowRight } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

export const metadata = {
  title: "About Us",
};

export default function AboutPage() {
  return (
    <div className="container mx-auto px-4 sm:px-6 py-12 max-w-5xl space-y-12">
      <div className="space-y-4">
        <div className="inline-flex items-center gap-2 rounded-full bg-navy-100 px-3.5 py-1 text-xs font-semibold text-navy-800">
          <Atom className="h-4 w-4" />
          <span>About AIM — Achievers In Mathematics</span>
        </div>
        <h1 className="text-3xl sm:text-4xl font-bold text-navy-900 tracking-tight">
          Empowering Sri Lankan GCE A/L Science Students
        </h1>
        <p className="text-base italic font-medium text-navy-800 border-l-4 border-navy-900 pl-4 py-1 bg-navy-50/60 rounded-r-lg max-w-2xl">
          &ldquo;Work only for your success, not to bring others down.&rdquo;
        </p>
        <p className="text-lg text-slate-600 leading-relaxed max-w-3xl">
          Built specifically for Sri Lankan GCE Advanced Level Physics and
          Chemistry students, our platform combines structured daily MCQ
          discipline, curated past-paper PDFs, and data-driven performance
          analytics.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card className="p-6 space-y-3">
          <Target className="h-8 w-8 text-navy-900" />
          <h3 className="font-semibold text-navy-900 text-lg">
            Daily Exam Discipline
          </h3>
          <p className="text-sm text-slate-600 leading-relaxed">
            Our 10-question Daily MCQ Challenges with a 12-hour answer lock
            encourage independent thinking before reviewing official solutions.
          </p>
        </Card>
        <Card className="p-6 space-y-3">
          <BookOpen className="h-8 w-8 text-navy-900" />
          <h3 className="font-semibold text-navy-900 text-lg">
            Structured PDF Sets
          </h3>
          <p className="text-sm text-slate-600 leading-relaxed">
            Access unit-wise and model paper PDFs, practice offline or online,
            and record your manual marks to progressively unlock new sets.
          </p>
        </Card>
        <Card className="p-6 space-y-3">
          <ShieldCheck className="h-8 w-8 text-navy-900" />
          <h3 className="font-semibold text-navy-900 text-lg">
            Verified Quality
          </h3>
          <p className="text-sm text-slate-600 leading-relaxed">
            Every AI-extracted question from our PDF library is reviewed and
            verified by educators before appearing in daily challenges.
          </p>
        </Card>
      </div>

      <div className="rounded-2xl bg-navy-900 text-white p-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
        <div>
          <h2 className="text-2xl font-bold">Ready to boost your A/L Z-Score?</h2>
          <p className="text-slate-300 mt-1 text-sm">
            Create a free student account to track your progress across Physics
            and Chemistry.
          </p>
        </div>
        <Link href="/register">
          <Button className="bg-white text-navy-950 hover:bg-slate-100">
            Get Started Free
            <ArrowRight className="h-4 w-4" />
          </Button>
        </Link>
      </div>
    </div>
  );
}
