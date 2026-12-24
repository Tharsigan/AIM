"use client";

import React, { useEffect, useState, useCallback } from "react";
import Link from "next/link";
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
import {
  WeeklyPerformanceChart,
  MonthlyPerformanceChart,
  SubjectComparisonChart,
} from "@/components/student/PerformanceCharts";
import { WeekdayInactivityWarning } from "@/components/student/WeekdayInactivityWarning";
import { formatDateTime } from "@/lib/utils";

interface DashboardData {
  profile: {
    full_name: string;
    email: string;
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
  const [data, setData] = useState<DashboardData | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadDashboard = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    try {
      const res = await fetch("/api/student/dashboard", { cache: "no-store" });
      const d = await res.json();
      if (!res.ok || d.error) {
        setErrorMsg(d.error || "Unable to load dashboard data.");
        return;
      }
      setErrorMsg(null);
      setData(d);
    } catch {
      setErrorMsg("Network error while loading dashboard data.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard(false);

    const onFocus = () => loadDashboard(true);
    const onVisibility = () => {
      if (document.visibilityState === "visible") loadDashboard(true);
    };
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [loadDashboard]);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24 text-slate-500 gap-2">
        <Loader2 className="h-5 w-5 animate-spin" />
        <span>Loading your student dashboard...</span>
      </div>
    );
  }

  if (errorMsg || !data || !data.profile) {
    return (
      <Card className="p-8 text-center space-y-3 max-w-lg mx-auto">
        <p className="font-semibold text-navy-900">Unable to load dashboard data</p>
        <p className="text-sm text-slate-600">
          {errorMsg || "Your profile could not be loaded. Please sign in again."}
        </p>
        <div className="flex justify-center gap-2">
          <Button variant="outline" size="sm" onClick={() => loadDashboard(true)}>
            Retry
          </Button>
          <Link href="/login">
            <Button size="sm">Sign In</Button>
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
      {/* Welcome Banner */}
      <div className="rounded-2xl bg-navy-900 text-white p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-wider text-navy-200 font-semibold">
            Student Dashboard
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold mt-1">
            Welcome back, {data.profile.full_name || "Student"}!
          </h1>
          <p className="text-sm text-navy-200 mt-1">
            Track your A/L Physics & Chemistry progress, PDF marks, and daily challenges.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <Button
            variant="outline"
            size="sm"
            onClick={() => loadDashboard(true)}
            disabled={refreshing}
            className="bg-navy-800 border-navy-700 text-white hover:bg-navy-700"
          >
            <RefreshCw className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`} />
            Refresh
          </Button>
          <Link href="/dashboard/practice">
            <Button className="bg-white text-navy-950 hover:bg-slate-100">
              Today&apos;s Daily MCQ
              <ArrowRight className="h-4 w-4" />
            </Button>
          </Link>
        </div>
      </div>

      {/* STUDENT PERFORMANCE OVERVIEW */}
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-xl font-bold text-navy-900">
              Student Performance Overview
            </h2>
            <p className="text-xs text-slate-500">
              Real-time summary across your quizzes, practice sessions, and PDF sets.
            </p>
          </div>
          <Badge variant="outline">
            {summary.daysWorked} {summary.daysWorked === 1 ? "Learning Day" : "Learning Days"}
          </Badge>
        </div>

        {/* Overall Performance Progress Bar */}
        <Card className="p-6 border-navy-200 bg-white space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Overall Performance
              </p>
              <p className="text-sm text-slate-600 mt-0.5">
                {summary.totalCorrectOverall} correct out of{" "}
                {summary.totalQuestionsOverall} total questions
              </p>
            </div>
            <span className="text-3xl font-bold text-navy-900">
              {summary.overallPerformance}%
            </span>
          </div>
          <div className="w-full h-3 bg-slate-100 rounded-full overflow-hidden">
            <div
              className="h-full bg-navy-900 rounded-full transition-all duration-500"
              style={{ width: `${summary.overallPerformance}%` }}
            />
          </div>
        </Card>

        {/* 8 Key Overview Metrics */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <Card className="p-4 flex items-center gap-3.5">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
              <Target className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xs text-slate-500">Questions Attempted</p>
              <p className="text-2xl font-bold text-navy-900">
                {summary.totalAttemptedOverall}
              </p>
            </div>
          </Card>

          <Card className="p-4 flex items-center gap-3.5">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
              <CheckCircle2 className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xs text-slate-500">Correct Answers</p>
              <p className="text-2xl font-bold text-emerald-700">
                {summary.totalCorrectOverall}
              </p>
            </div>
          </Card>

          <Card className="p-4 flex items-center gap-3.5">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-red-50 text-red-600">
              <XCircle className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xs text-slate-500">Wrong Answers</p>
              <p className="text-2xl font-bold text-red-600">
                {summary.totalWrongOverall}
              </p>
            </div>
          </Card>

          <Card className="p-4 flex items-center gap-3.5">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-700">
              <HelpCircle className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xs text-slate-500">Missed Questions</p>
              <p className="text-2xl font-bold text-amber-700">
                {summary.totalMissedOverall}
              </p>
            </div>
          </Card>

          <Card className="p-4 flex items-center gap-3.5">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-navy-100 text-navy-900">
              <Percent className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xs text-slate-500">Overall Accuracy</p>
              <p className="text-2xl font-bold text-navy-900">
                {summary.overallAccuracy}%
              </p>
            </div>
          </Card>

          <Card className="p-4 flex items-center gap-3.5">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white">
              <CalendarDays className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xs text-slate-500">Learning Days</p>
              <p className="text-2xl font-bold text-navy-900">
                {summary.daysWorked}
              </p>
            </div>
          </Card>

          <Card className="p-4 flex items-center gap-3.5">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-navy-100 text-navy-900">
              <BookOpen className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xs text-slate-500">Quizzes & Sets Done</p>
              <p className="text-2xl font-bold text-navy-900">
                {summary.totalActivitiesCompleted}
              </p>
            </div>
          </Card>

          <Card className="p-4 flex items-center gap-3.5">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-700">
              <Award className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xs text-slate-500">Interactive Avg</p>
              <p className="text-2xl font-bold text-navy-900">
                {data.interactiveStats.averageScore}%
              </p>
            </div>
          </Card>
        </div>
      </div>

      {/* Manual PDF Practice Marks Card (Clearly Separated) */}
      <Card className="p-6 border-teal-200 bg-teal-50/30">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-teal-600 text-white">
              <FileText className="h-6 w-6" />
            </div>
            <div>
              <h3 className="font-bold text-navy-900 text-lg">
                PDF Practice Marks (Self-Recorded)
              </h3>
              <p className="text-xs text-slate-600">
                {data.pdfStats.pdfPapersCompleted} PDF sets completed •{" "}
                {data.pdfStats.totalPdfCorrect}/{data.pdfStats.totalPdfQuestions} marks
                recorded • {data.pdfStats.totalPdfMissed} incorrect
              </p>
            </div>
          </div>
          <div className="flex items-center gap-4">
            <div className="text-right">
              <p className="text-xs text-slate-500">PDF Average</p>
              <p className="text-3xl font-bold text-teal-700">
                {data.pdfStats.pdfAverageScore}%
              </p>
            </div>
            <Link href="/dashboard/pdf-library">
              <Button variant="outline" size="sm">
                Open PDF Library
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
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-50 text-blue-700">
                <Atom className="h-5 w-5" />
              </div>
              <div>
                <h3 className="font-semibold text-navy-900">Physics Performance</h3>
                <p className="text-xs text-slate-500">
                  {physicsStat?.quizzes || 0} quizzes • {physicsStat?.attempted || 0} Qs
                </p>
              </div>
            </div>
            <span className="text-2xl font-bold text-navy-900">
              {physicsStat?.averageScore || 0}%
            </span>
          </div>
          <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
            <div
              className="h-full bg-blue-600 rounded-full"
              style={{ width: `${physicsStat?.averageScore || 0}%` }}
            />
          </div>
        </Card>

        <Card className="p-6 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-teal-50 text-teal-700">
                <FlaskConical className="h-5 w-5" />
              </div>
              <div>
                <h3 className="font-semibold text-navy-900">Chemistry Performance</h3>
                <p className="text-xs text-slate-500">
                  {chemistryStat?.quizzes || 0} quizzes • {chemistryStat?.attempted || 0} Qs
                </p>
              </div>
            </div>
            <span className="text-2xl font-bold text-navy-900">
              {chemistryStat?.averageScore || 0}%
            </span>
          </div>
          <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
            <div
              className="h-full bg-teal-600 rounded-full"
              style={{ width: `${chemistryStat?.averageScore || 0}%` }}
            />
          </div>
        </Card>
      </div>

      {/* Visual Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Weekly Performance</CardTitle>
          </CardHeader>
          <CardContent>
            <WeeklyPerformanceChart data={data.weeklyChart} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Monthly Performance</CardTitle>
          </CardHeader>
          <CardContent>
            <MonthlyPerformanceChart data={data.monthlyChart} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Subject-wise Performance</CardTitle>
          </CardHeader>
          <CardContent>
            <SubjectComparisonChart data={data.subjectStats} />
          </CardContent>
        </Card>
      </div>

      {/* Recent PDF Practice Marks */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>Recent PDF Practice Marks</CardTitle>
          <Link href="/dashboard/pdf-library">
            <Button variant="ghost" size="sm">
              PDF Library
            </Button>
          </Link>
        </CardHeader>
        <CardContent>
          {!data.pdfHistory || data.pdfHistory.length === 0 ? (
            <p className="text-sm text-slate-500 py-4 text-center">
              No PDF practice marks recorded yet.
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
                          {r.pdf.subject.name}
                        </Badge>
                      )}
                      <span className="font-medium text-sm text-navy-900">
                        {r.pdf?.title || "PDF Practice Set"}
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
