"use client";

import React, { useEffect, useState, useCallback, useRef } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import {
  CheckCircle2,
  Target,
  Award,
  BookOpen,
  Atom,
  FlaskConical,
  Clock,
  Loader2,
  ArrowRight,
  FileText,
  CalendarDays,
  XCircle,
  HelpCircle,
  Percent,
  RefreshCw,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { WeekdayInactivityWarning } from "@/components/student/WeekdayInactivityWarning";
import { PendingAccessRequestPopup } from "@/components/student/PendingAccessRequestPopup";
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

interface DashboardData {
  profile: {
    full_name: string;
    email: string;
  };
  streaks?: {
    current: number;
    best: number;
  };
  activitySummary: {
    daysWorked: number;
    totalQuestionsOverall: number;
    totalAttemptedOverall: number;
    totalCorrectOverall: number;
    totalWrongOverall: number;
    totalMissedOverall: number;
    overallAccuracy: number;
    overallPerformance: number;
    totalActivitiesCompleted: number;
  };
  interactiveStats: {
    totalQuizzesCompleted: number;
    totalQuestionsAttempted: number;
    totalCorrectAnswers: number;
    totalIncorrectAnswers: number;
    averageScore: number;
    bestScore: number;
  };
  pdfStats: {
    pdfPapersCompleted: number;
    pdfAverageScore: number;
    totalPdfQuestions: number;
    totalPdfCorrect: number;
    totalPdfMissed: number;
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
    submitted_at: string;
    pdf?: { title: string; subject?: { name: string; slug: string } };
  }[];
}

export default function StudentOverviewPage() {
  const { dict, t } = useI18n();
  const [data, setData] = useState<DashboardData | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const lastFetchRef = useRef<number>(0);
  const inFlightRef = useRef<boolean>(false);

  const loadDashboard = useCallback(async (isRefresh = false, force = false) => {
    const now = Date.now();
    if (inFlightRef.current) return;
    if (isRefresh && !force && now - lastFetchRef.current < 15000) return;

    inFlightRef.current = true;
    if (isRefresh) setRefreshing(true);
    try {
      const d = await fetchStudentDashboard<DashboardData>({ force });
      lastFetchRef.current = Date.now();
      setErrorMsg(null);
      setData(d);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Network error while loading dashboard data."
      );
    } finally {
      inFlightRef.current = false;
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard(false, true);

    const onVisibility = () => {
      if (document.visibilityState === "visible") {
        loadDashboard(true, false);
      }
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [loadDashboard]);

  if (loading) {
    return <DashboardSkeleton />;
  }

  if (errorMsg || !data || !data.profile) {
    return (
      <Card className="p-8 text-center space-y-3 max-w-lg mx-auto">
        <p className="font-semibold text-navy-900">{dict.common.error}</p>
        <p className="text-sm text-slate-600">
          {errorMsg || dict.common.unauthorized}
        </p>
        <div className="flex justify-center gap-2">
          <Button variant="outline" size="sm" onClick={() => loadDashboard(true, true)}>
            {dict.common.refresh}
          </Button>
          <Link href="/login">
            <Button size="sm">{dict.auth.signIn}</Button>
          </Link>
        </div>
      </Card>
    );
  }

  const physicsStat = data.subjectStats.find((s) => s.slug === "physics");
  const chemistryStat = data.subjectStats.find((s) => s.slug === "chemistry");
  const summary = data.activitySummary;

  return (
    <div className="space-y-8">
      <WeekdayInactivityWarning />
      <PendingAccessRequestPopup />
      {/* Welcome Banner */}
      <div className="rounded-2xl bg-navy-900 text-white p-5 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-wider text-navy-200 font-semibold">
            {dict.nav.studentDashboard}
          </p>
          <h1 className="text-xl sm:text-3xl font-bold mt-1">
            {t("studentDashboard.welcome", { name: data.profile.full_name || "Student" })}
          </h1>
          <p className="text-sm text-navy-200 mt-1">
            {dict.studentDashboard.subtitle}
          </p>
        </div>
        <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2.5 w-full sm:w-auto">
          <Button
            variant="outline"
            size="sm"
            onClick={() => loadDashboard(true, true)}
            disabled={refreshing}
            className="w-full sm:w-auto min-h-[44px] sm:min-h-[36px] bg-navy-800 border-navy-700 text-white hover:bg-navy-700"
          >
            <RefreshCw className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`} />
            {dict.studentDashboard.refreshBtn}
          </Button>
          <Link href="/dashboard/daily-mcqs" className="w-full sm:w-auto">
            <Button className="w-full sm:w-auto bg-white text-navy-950 hover:bg-slate-100">
              {dict.studentDashboard.goToPractice}
              <ArrowRight className="h-4 w-4" />
            </Button>
          </Link>
        </div>
      </div>

      {/* STUDENT PERFORMANCE OVERVIEW */}
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-xl font-bold text-navy-900 dark:text-[#F1F5F9]">
              {dict.nav.performance}
            </h2>
          </div>
          <Badge variant="outline">
            {summary.daysWorked} {dict.studentDashboard.daysWorked}
          </Badge>
        </div>

        {/* Overall Performance Progress Bar */}
        <Card className="p-6 border-navy-200 bg-white dark:border-[#293140] dark:bg-[#171B24] space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-[#A1AAB8]">
                {dict.studentDashboard.overallAccuracy}
              </p>
              <p className="text-sm text-slate-600 dark:text-[#A1AAB8] mt-0.5">
                {summary.totalCorrectOverall} / {summary.totalQuestionsOverall}{" "}
                {dict.common.questions}
              </p>
            </div>
            <span className="text-3xl font-bold text-navy-900 dark:text-[#F1F5F9]">
              {summary.overallPerformance}%
            </span>
          </div>
          <div className="w-full h-3 bg-slate-100 dark:bg-[#1D2330] rounded-full overflow-hidden">
            <div
              className="h-full bg-navy-900 dark:bg-navy-400 rounded-full transition-all duration-500"
              style={{ width: `${summary.overallPerformance}%` }}
            />
          </div>
        </Card>

        {/* 8 Key Overview Metrics */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
          <Card className="p-3.5 sm:p-4 flex items-center gap-3 sm:gap-3.5 min-w-0">
            <div className="flex h-10 w-10 sm:h-11 sm:w-11 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300">
              <Target className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <p className="text-xs text-slate-500 dark:text-[#A1AAB8] truncate">{dict.common.questions}</p>
              <p className="text-xl sm:text-2xl font-bold text-navy-900 dark:text-[#F1F5F9]">
                {summary.totalAttemptedOverall}
              </p>
            </div>
          </Card>

          <Card className="p-3.5 sm:p-4 flex items-center gap-3 sm:gap-3.5 min-w-0">
            <div className="flex h-10 w-10 sm:h-11 sm:w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
              <CheckCircle2 className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <p className="text-xs text-slate-500 dark:text-[#A1AAB8] truncate">{dict.common.correctAnswer}</p>
              <p className="text-xl sm:text-2xl font-bold text-emerald-700 dark:text-emerald-400">
                {summary.totalCorrectOverall}
              </p>
            </div>
          </Card>

          <Card className="p-3.5 sm:p-4 flex items-center gap-3 sm:gap-3.5 min-w-0">
            <div className="flex h-10 w-10 sm:h-11 sm:w-11 shrink-0 items-center justify-center rounded-xl bg-red-50 text-red-600 dark:bg-red-950/60 dark:text-red-300">
              <XCircle className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <p className="text-xs text-slate-500 dark:text-[#A1AAB8] truncate">{dict.common.error}</p>
              <p className="text-xl sm:text-2xl font-bold text-red-600 dark:text-red-400">
                {summary.totalWrongOverall}
              </p>
            </div>
          </Card>

          <Card className="p-3.5 sm:p-4 flex items-center gap-3 sm:gap-3.5 min-w-0">
            <div className="flex h-10 w-10 sm:h-11 sm:w-11 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300">
              <HelpCircle className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <p className="text-xs text-slate-500 dark:text-[#A1AAB8] truncate">{dict.common.none}</p>
              <p className="text-xl sm:text-2xl font-bold text-amber-700 dark:text-amber-400">
                {summary.totalMissedOverall}
              </p>
            </div>
          </Card>

          <Card className="p-3.5 sm:p-4 flex items-center gap-3 sm:gap-3.5 min-w-0">
            <div className="flex h-10 w-10 sm:h-11 sm:w-11 shrink-0 items-center justify-center rounded-xl bg-navy-100 text-navy-900 dark:bg-[#1D2330] dark:text-[#F1F5F9]">
              <Percent className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <p className="text-xs text-slate-500 dark:text-[#A1AAB8] truncate">{dict.studentDashboard.overallAccuracy}</p>
              <p className="text-xl sm:text-2xl font-bold text-navy-900 dark:text-[#F1F5F9]">
                {summary.overallAccuracy}%
              </p>
            </div>
          </Card>

          <Card className="p-3.5 sm:p-4 flex items-center gap-3 sm:gap-3.5 min-w-0">
            <div className="flex h-10 w-10 sm:h-11 sm:w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white">
              <CalendarDays className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <p className="text-xs text-slate-500 dark:text-[#A1AAB8] truncate">{dict.studentDashboard.daysWorked}</p>
              <p className="text-xl sm:text-2xl font-bold text-navy-900 dark:text-[#F1F5F9]">
                {summary.daysWorked}
              </p>
            </div>
          </Card>

          <Card className="p-3.5 sm:p-4 flex items-center gap-3 sm:gap-3.5 min-w-0">
            <div className="flex h-10 w-10 sm:h-11 sm:w-11 shrink-0 items-center justify-center rounded-xl bg-navy-100 text-navy-900 dark:bg-[#1D2330] dark:text-[#F1F5F9]">
              <BookOpen className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <p className="text-xs text-slate-500 dark:text-[#A1AAB8] truncate">{dict.studentDashboard.activitiesCompleted}</p>
              <p className="text-xl sm:text-2xl font-bold text-navy-900 dark:text-[#F1F5F9]">
                {summary.totalActivitiesCompleted}
              </p>
            </div>
          </Card>

          <Card className="p-4 flex items-center gap-3.5">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300">
              <Award className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xs text-slate-500 dark:text-[#A1AAB8]">{dict.studentDashboard.bestScore}</p>
              <p className="text-2xl font-bold text-navy-900 dark:text-[#F1F5F9]">
                {data.interactiveStats.bestScore}%
              </p>
            </div>
          </Card>
        </div>
      </div>

      {/* Manual PDF Practice Marks Card */}
      <Card className="p-6 border-teal-200 bg-teal-50/30 dark:border-teal-800/60 dark:bg-teal-950/20">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-teal-600 text-white">
              <FileText className="h-6 w-6" />
            </div>
            <div>
              <h3 className="font-bold text-navy-900 dark:text-[#F1F5F9] text-lg">
                {dict.studentDashboard.pdfPractice}
              </h3>
              <p className="text-xs text-slate-600 dark:text-[#A1AAB8]">
                {data.pdfStats.pdfPapersCompleted} PDF •{" "}
                {data.pdfStats.totalPdfCorrect}/{data.pdfStats.totalPdfQuestions}{" "}
                {dict.common.marks}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-4">
            <div className="text-right">
              <p className="text-xs text-slate-500 dark:text-[#A1AAB8]">{dict.common.average}</p>
              <p className="text-3xl font-bold text-teal-700 dark:text-teal-400">
                {data.pdfStats.pdfAverageScore}%
              </p>
            </div>
            <Link href="/dashboard/daily-mcqs">
              <Button variant="outline" size="sm">
                {dict.nav.dailyMcq}
              </Button>
            </Link>
          </div>
        </div>
      </Card>

      {/* Subject Performance Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <Card className="p-6 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300">
                <Atom className="h-5 w-5" />
              </div>
              <div>
                <h3 className="font-semibold text-navy-900 dark:text-[#F1F5F9]">{dict.common.alPhysics}</h3>
                <p className="text-xs text-slate-500 dark:text-[#A1AAB8]">
                  {physicsStat?.quizzes || 0} MCQ • {physicsStat?.attempted || 0}{" "}
                  {dict.common.questions}
                </p>
              </div>
            </div>
            <span className="text-2xl font-bold text-navy-900 dark:text-[#F1F5F9]">
              {physicsStat?.averageScore || 0}%
            </span>
          </div>
          <div className="w-full h-2.5 bg-slate-100 dark:bg-[#1D2330] rounded-full overflow-hidden">
            <div
              className="h-full bg-blue-600 dark:bg-blue-400 rounded-full"
              style={{ width: `${physicsStat?.averageScore || 0}%` }}
            />
          </div>
        </Card>

        <Card className="p-6 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-teal-50 text-teal-700 dark:bg-teal-950/60 dark:text-teal-300">
                <FlaskConical className="h-5 w-5" />
              </div>
              <div>
                <h3 className="font-semibold text-navy-900 dark:text-[#F1F5F9]">{dict.common.alChemistry}</h3>
                <p className="text-xs text-slate-500 dark:text-[#A1AAB8]">
                  {chemistryStat?.quizzes || 0} MCQ • {chemistryStat?.attempted || 0}{" "}
                  {dict.common.questions}
                </p>
              </div>
            </div>
            <span className="text-2xl font-bold text-navy-900 dark:text-[#F1F5F9]">
              {chemistryStat?.averageScore || 0}%
            </span>
          </div>
          <div className="w-full h-2.5 bg-slate-100 dark:bg-[#1D2330] rounded-full overflow-hidden">
            <div
              className="h-full bg-teal-600 dark:bg-teal-400 rounded-full"
              style={{ width: `${chemistryStat?.averageScore || 0}%` }}
            />
          </div>
        </Card>
      </div>

      {/* Visual Charts */}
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

      {/* Recent PDF Practice Marks */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>{dict.studentDashboard.recentPdfHistoryTitle}</CardTitle>
          <Link href="/dashboard/daily-mcqs">
            <Button variant="ghost" size="sm">
              {dict.nav.dailyMcq}
            </Button>
          </Link>
        </CardHeader>
        <CardContent>
          {!data.pdfHistory || data.pdfHistory.length === 0 ? (
            <p className="text-sm text-slate-500 py-4 text-center">
              {dict.pdfLibrary.noRecords}
            </p>
          ) : (
            <div className="divide-y divide-slate-100">
              {data.pdfHistory.slice(0, 6).map((r) => (
                <div
                  key={r.id}
                  className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                >
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2">
                      {r.pdf?.subject && (
                        <Badge
                          variant={
                            r.pdf.subject.slug === "physics"
                              ? "physics"
                              : "chemistry"
                          }
                        >
                          {translateSubjectName(r.pdf.subject.slug || r.pdf.subject.name, dict)}
                        </Badge>
                      )}
                      <span className="font-medium text-sm text-navy-900">
                        {r.pdf?.title || "PDF"}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 flex items-center gap-1">
                      <Clock className="h-3 w-3" />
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
  );
}
