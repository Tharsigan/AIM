"use client";

import React, { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import {
  CheckCircle2,
  XCircle,
  Trophy,
  FileText,
  CalendarCheck,
  BrainCircuit,
  Lock,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ChartSkeleton, DashboardSkeleton } from "@/components/ui/skeleton";
import { useI18n } from "@/i18n/provider";
import { translateSubjectName } from "@/i18n/utils";
import { formatDateTime } from "@/lib/utils";
import { fetchStudentDashboard } from "@/lib/student-dashboard-client";

const WeeklyPerformanceChart = dynamic(
  () =>
    import("@/components/student/PerformanceCharts").then(
      (m) => m.WeeklyPerformanceChart
    ),
  { ssr: false, loading: () => <ChartSkeleton /> }
);
const MonthlyPerformanceChart = dynamic(
  () =>
    import("@/components/student/PerformanceCharts").then(
      (m) => m.MonthlyPerformanceChart
    ),
  { ssr: false, loading: () => <ChartSkeleton /> }
);
const SubjectComparisonChart = dynamic(
  () =>
    import("@/components/student/PerformanceCharts").then(
      (m) => m.SubjectComparisonChart
    ),
  { ssr: false, loading: () => <ChartSkeleton /> }
);

interface PerformancePayload {
  interactiveStats: {
    totalQuizzesCompleted: number;
    dailyCompleted: number;
    practiceCompleted: number;
    totalQuestionsAttempted: number;
    totalCorrectAnswers: number;
    totalIncorrectAnswers: number;
    averageScore: number;
    bestScore: number;
  };
  pdfStats: {
    pdfPapersCompleted: number;
    pdfAverageScore: number;
  };
  subjectStats: {
    subjectId: string;
    name: string;
    slug: string;
    quizzes: number;
    attempted: number;
    correct: number;
    averageScore: number;
  }[];
  unitStats: {
    unitId: string;
    unitNumber: number;
    title: string;
    attempted: number;
    correct: number;
    averageScore: number;
  }[];
  weeklyChart: { day: string; score: number; quizzes: number }[];
  monthlyChart: { month: string; score: number; quizzes: number }[];
  recentQuizzes: {
    id: string;
    submission_type: string;
    total_questions: number;
    correct_count: number | null;
    score_percentage: number | null;
    answers_unlocked: boolean;
    submitted_at: string;
    subject?: { name: string; slug: string };
    challenge?: { title: string } | null;
  }[];
  pdfHistory: {
    id: string;
    total_questions: number;
    obtained_marks: number;
    percentage: number;
    notes: string | null;
    submitted_at: string;
    pdf?: { title: string; subject?: { name: string; slug: string } };
  }[];
}

export default function PerformancePage() {
  const { dict } = useI18n();
  const [data, setData] = useState<PerformancePayload | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchStudentDashboard<PerformancePayload>()
      .then((d) => {
        if (d) setData(d);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return <DashboardSkeleton />;
  }

  if (!data) return null;

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold text-navy-900 dark:text-[#F1F5F9] tracking-tight">
          {dict.nav.performance}
        </h1>
        <p className="text-slate-600 dark:text-[#A1AAB8] mt-1">
          {dict.studentDashboard.subtitle}
        </p>
      </div>

      {/* SECTION A: INTERACTIVE QUIZ METRICS */}
      <div className="space-y-4">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-500 dark:text-[#778294]">
          {dict.studentDashboard.interactiveQuizzes}
        </h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
          <Card className="p-4">
            <p className="text-xs text-slate-500 dark:text-[#A1AAB8]">{dict.nav.dailyMcq}</p>
            <p className="text-2xl font-bold text-navy-900 dark:text-[#F1F5F9] mt-1 flex items-center gap-1.5">
              <CalendarCheck className="h-5 w-5 text-navy-700 dark:text-navy-300" />
              {data.interactiveStats.dailyCompleted}
            </p>
          </Card>
          <Card className="p-4">
            <p className="text-xs text-slate-500 dark:text-[#A1AAB8]">{dict.practice.badge}</p>
            <p className="text-2xl font-bold text-navy-900 dark:text-[#F1F5F9] mt-1 flex items-center gap-1.5">
              <BrainCircuit className="h-5 w-5 text-navy-700 dark:text-navy-300" />
              {data.interactiveStats.practiceCompleted}
            </p>
          </Card>
          <Card className="p-4">
            <p className="text-xs text-slate-500 dark:text-[#A1AAB8]">{dict.common.questions}</p>
            <p className="text-2xl font-bold text-navy-900 dark:text-[#F1F5F9] mt-1">
              {data.interactiveStats.totalQuestionsAttempted}
            </p>
          </Card>
          <Card className="p-4">
            <p className="text-xs text-slate-500 dark:text-[#A1AAB8]">{dict.common.correctAnswer}</p>
            <p className="text-2xl font-bold text-emerald-700 dark:text-emerald-400 mt-1 flex items-center gap-1.5">
              <CheckCircle2 className="h-5 w-5" />
              {data.interactiveStats.totalCorrectAnswers}
            </p>
          </Card>
          <Card className="p-4">
            <p className="text-xs text-slate-500 dark:text-[#A1AAB8]">{dict.common.error}</p>
            <p className="text-2xl font-bold text-red-600 dark:text-red-400 mt-1 flex items-center gap-1.5">
              <XCircle className="h-5 w-5" />
              {data.interactiveStats.totalIncorrectAnswers}
            </p>
          </Card>
          <Card className="p-4">
            <p className="text-xs text-slate-500 dark:text-[#A1AAB8]">
              {dict.studentDashboard.bestScore} / {dict.common.average}
            </p>
            <p className="text-xl font-bold text-navy-900 dark:text-[#F1F5F9] mt-1 flex items-center gap-1.5">
              <Trophy className="h-5 w-5 text-amber-500 dark:text-amber-400" />
              {data.interactiveStats.bestScore}% / {data.interactiveStats.averageScore}%
            </p>
          </Card>
        </div>
      </div>

      {/* SECTION B: MANUAL PDF PRACTICE METRICS (SEPARATE) */}
      <div className="space-y-4">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-500 dark:text-[#778294]">
          {dict.studentDashboard.pdfPractice}
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-xl">
          <Card className="p-5 flex items-center gap-4 border-teal-200 bg-teal-50/30 dark:border-teal-800/60 dark:bg-teal-950/20">
            <FileText className="h-8 w-8 text-teal-700 dark:text-teal-400" />
            <div>
              <p className="text-xs text-slate-600 dark:text-[#A1AAB8]">{dict.practice.completedPdfs}</p>
              <p className="text-2xl font-bold text-navy-900 dark:text-[#F1F5F9]">
                {data.pdfStats.pdfPapersCompleted}
              </p>
            </div>
          </Card>
          <Card className="p-5 flex items-center gap-4 border-teal-200 bg-teal-50/30 dark:border-teal-800/60 dark:bg-teal-950/20">
            <Trophy className="h-8 w-8 text-teal-700 dark:text-teal-400" />
            <div>
              <p className="text-xs text-slate-600 dark:text-[#A1AAB8]">{dict.common.average}</p>
              <p className="text-2xl font-bold text-navy-900 dark:text-[#F1F5F9]">
                {data.pdfStats.pdfAverageScore}%
              </p>
            </div>
          </Card>
        </div>
      </div>

      {/* CHARTS */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">{dict.studentDashboard.weeklyChartTitle}</CardTitle>
          </CardHeader>
          <CardContent>
            <WeeklyPerformanceChart data={data.weeklyChart} />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-base">{dict.studentDashboard.monthlyChartTitle}</CardTitle>
          </CardHeader>
          <CardContent>
            <MonthlyPerformanceChart data={data.monthlyChart} />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-base">{dict.studentDashboard.subjectComparisonTitle}</CardTitle>
          </CardHeader>
          <CardContent>
            <SubjectComparisonChart data={data.subjectStats} />
          </CardContent>
        </Card>
      </div>

      {/* UNIT-WISE PERFORMANCE */}
      {data.unitStats.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>{dict.studentDashboard.unitBreakdownTitle}</CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {data.unitStats.map((u) => (
              <div
                key={u.unitId}
                className="rounded-xl border border-slate-200 dark:border-[#293140] p-4 space-y-2"
              >
                <div className="flex items-center justify-between text-sm">
                  <span className="font-semibold text-navy-900 dark:text-[#F1F5F9]">
                    {dict.common.unit} {u.unitNumber}: {u.title}
                  </span>
                  <span className="font-bold text-navy-900 dark:text-[#F1F5F9]">{u.averageScore}%</span>
                </div>
                <div className="w-full h-2 bg-slate-100 dark:bg-[#1D2330] rounded-full overflow-hidden">
                  <div
                    className="h-full bg-navy-800 dark:bg-navy-400 rounded-full"
                    style={{ width: `${u.averageScore}%` }}
                  />
                </div>
                <p className="text-xs text-slate-500 dark:text-[#A1AAB8]">
                  {u.correct} / {u.attempted} {dict.common.questions}
                </p>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {/* HISTORY TABLES */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle>{dict.studentDashboard.recentQuizzesTitle}</CardTitle>
          </CardHeader>
          <CardContent>
            {data.recentQuizzes.length === 0 ? (
              <p className="text-sm text-slate-500 text-center py-6">
                {dict.studentDashboard.noRecentQuizzes}
              </p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-[#293140]">
                {data.recentQuizzes.map((q) => (
                  <div key={q.id} className="py-3 flex items-center justify-between gap-2">
                    <div>
                      <p className="text-sm font-medium text-navy-900 dark:text-[#F1F5F9]">
                        {q.challenge?.title ||
                          (q.submission_type === "daily_challenge"
                            ? dict.nav.dailyMcq
                            : dict.practice.badge)}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-[#A1AAB8]">
                        {translateSubjectName(q.subject?.slug || q.subject?.name, dict)} •{" "}
                        {formatDateTime(q.submitted_at)}
                      </p>
                    </div>
                    {q.answers_unlocked ? (
                      <Badge variant="success">
                        {q.correct_count}/{q.total_questions} ({q.score_percentage}%)
                      </Badge>
                    ) : (
                      <Badge variant="warning">
                        <Lock className="h-3 w-3 mr-1" />
                        {dict.studentDashboard.answersPending}
                      </Badge>
                    )}
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{dict.studentDashboard.recentPdfHistoryTitle}</CardTitle>
          </CardHeader>
          <CardContent>
            {data.pdfHistory.length === 0 ? (
              <p className="text-sm text-slate-500 text-center py-6">
                {dict.pdfLibrary.noRecords}
              </p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-[#293140]">
                {data.pdfHistory.map((r) => (
                  <div key={r.id} className="py-3 flex items-center justify-between gap-2">
                    <div>
                      <p className="text-sm font-medium text-navy-900 dark:text-[#F1F5F9]">
                        {r.pdf?.title || "PDF"}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-[#A1AAB8]">
                        {translateSubjectName(r.pdf?.subject?.slug || r.pdf?.subject?.name, dict)} •{" "}
                        {formatDateTime(r.submitted_at)}
                      </p>
                    </div>
                    <Badge variant="secondary">
                      {r.obtained_marks}/{r.total_questions} ({r.percentage}%)
                    </Badge>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
