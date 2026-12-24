"use client";

import React, { useEffect, useState } from "react";
import {
  CheckCircle2,
  XCircle,
  Trophy,
  FileText,
  CalendarCheck,
  BrainCircuit,
  Loader2,
  Lock,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  WeeklyPerformanceChart,
  MonthlyPerformanceChart,
  SubjectComparisonChart,
} from "@/components/student/PerformanceCharts";
import { formatDateTime } from "@/lib/utils";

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
  const [data, setData] = useState<PerformancePayload | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/student/dashboard", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d && !d.error) setData(d);
      })
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24 text-slate-500 gap-2">
        <Loader2 className="h-5 w-5 animate-spin" />
        <span>Loading performance analytics...</span>
      </div>
    );
  }

  if (!data) return null;

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold text-navy-900 tracking-tight">
          Performance Tracking
        </h1>
        <p className="text-slate-600 mt-1">
          Automated interactive quiz metrics and manual PDF practice records are
          tracked separately for accurate insights.
        </p>
      </div>

      {/* SECTION A: INTERACTIVE QUIZ METRICS */}
      <div className="space-y-4">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-500">
          Interactive Quizzes (Daily MCQs & Practice Mode)
        </h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
          <Card className="p-4">
            <p className="text-xs text-slate-500">Daily Challenges</p>
            <p className="text-2xl font-bold text-navy-900 mt-1 flex items-center gap-1.5">
              <CalendarCheck className="h-5 w-5 text-navy-700" />
              {data.interactiveStats.dailyCompleted}
            </p>
          </Card>
          <Card className="p-4">
            <p className="text-xs text-slate-500">Practice Quizzes</p>
            <p className="text-2xl font-bold text-navy-900 mt-1 flex items-center gap-1.5">
              <BrainCircuit className="h-5 w-5 text-navy-700" />
              {data.interactiveStats.practiceCompleted}
            </p>
          </Card>
          <Card className="p-4">
            <p className="text-xs text-slate-500">Questions Attempted</p>
            <p className="text-2xl font-bold text-navy-900 mt-1">
              {data.interactiveStats.totalQuestionsAttempted}
            </p>
          </Card>
          <Card className="p-4">
            <p className="text-xs text-slate-500">Correct Answers</p>
            <p className="text-2xl font-bold text-emerald-700 mt-1 flex items-center gap-1.5">
              <CheckCircle2 className="h-5 w-5" />
              {data.interactiveStats.totalCorrectAnswers}
            </p>
          </Card>
          <Card className="p-4">
            <p className="text-xs text-slate-500">Incorrect Answers</p>
            <p className="text-2xl font-bold text-red-600 mt-1 flex items-center gap-1.5">
              <XCircle className="h-5 w-5" />
              {data.interactiveStats.totalIncorrectAnswers}
            </p>
          </Card>
          <Card className="p-4">
            <p className="text-xs text-slate-500">Best / Avg Score</p>
            <p className="text-xl font-bold text-navy-900 mt-1 flex items-center gap-1.5">
              <Trophy className="h-5 w-5 text-amber-500" />
              {data.interactiveStats.bestScore}% / {data.interactiveStats.averageScore}%
            </p>
          </Card>
        </div>
      </div>

      {/* SECTION B: MANUAL PDF PRACTICE METRICS (SEPARATE) */}
      <div className="space-y-4">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-500">
          Manual PDF Practice Marks (Self-Reported)
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-xl">
          <Card className="p-5 flex items-center gap-4 border-teal-200 bg-teal-50/30">
            <FileText className="h-8 w-8 text-teal-700" />
            <div>
              <p className="text-xs text-slate-600">PDF Papers Completed</p>
              <p className="text-2xl font-bold text-navy-900">
                {data.pdfStats.pdfPapersCompleted}
              </p>
            </div>
          </Card>
          <Card className="p-5 flex items-center gap-4 border-teal-200 bg-teal-50/30">
            <Trophy className="h-8 w-8 text-teal-700" />
            <div>
              <p className="text-xs text-slate-600">PDF Practice Average</p>
              <p className="text-2xl font-bold text-navy-900">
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
            <CardTitle className="text-base">Weekly Trend</CardTitle>
          </CardHeader>
          <CardContent>
            <WeeklyPerformanceChart data={data.weeklyChart} />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Monthly Trend</CardTitle>
          </CardHeader>
          <CardContent>
            <MonthlyPerformanceChart data={data.monthlyChart} />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Subject Comparison</CardTitle>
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
            <CardTitle>Unit-wise Performance</CardTitle>
            <CardDescription>
              Accuracy across syllabus units from completed interactive quizzes.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {data.unitStats.map((u) => (
              <div
                key={u.unitId}
                className="rounded-xl border border-slate-200 p-4 space-y-2"
              >
                <div className="flex items-center justify-between text-sm">
                  <span className="font-semibold text-navy-900">
                    Unit {u.unitNumber}: {u.title}
                  </span>
                  <span className="font-bold text-navy-900">{u.averageScore}%</span>
                </div>
                <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-navy-800 rounded-full"
                    style={{ width: `${u.averageScore}%` }}
                  />
                </div>
                <p className="text-xs text-slate-500">
                  {u.correct} / {u.attempted} questions correct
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
            <CardTitle>Recent Quiz History</CardTitle>
          </CardHeader>
          <CardContent>
            {data.recentQuizzes.length === 0 ? (
              <p className="text-sm text-slate-500 text-center py-6">
                No interactive quizzes completed yet.
              </p>
            ) : (
              <div className="divide-y divide-slate-100">
                {data.recentQuizzes.map((q) => (
                  <div key={q.id} className="py-3 flex items-center justify-between gap-2">
                    <div>
                      <p className="text-sm font-medium text-navy-900">
                        {q.challenge?.title ||
                          (q.submission_type === "daily_challenge"
                            ? "Daily Challenge"
                            : "Practice Quiz")}
                      </p>
                      <p className="text-xs text-slate-500">
                        {q.subject?.name} • {formatDateTime(q.submitted_at)}
                      </p>
                    </div>
                    {q.answers_unlocked ? (
                      <Badge variant="success">
                        {q.correct_count}/{q.total_questions} ({q.score_percentage}%)
                      </Badge>
                    ) : (
                      <Badge variant="warning">
                        <Lock className="h-3 w-3 mr-1" />
                        Locked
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
            <CardTitle>PDF Practice History</CardTitle>
          </CardHeader>
          <CardContent>
            {data.pdfHistory.length === 0 ? (
              <p className="text-sm text-slate-500 text-center py-6">
                No manual PDF marks recorded yet.
              </p>
            ) : (
              <div className="divide-y divide-slate-100">
                {data.pdfHistory.map((r) => (
                  <div key={r.id} className="py-3 flex items-center justify-between gap-2">
                    <div>
                      <p className="text-sm font-medium text-navy-900">
                        {r.pdf?.title || "PDF Practice Paper"}
                      </p>
                      <p className="text-xs text-slate-500">
                        {r.pdf?.subject?.name} • {formatDateTime(r.submitted_at)}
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
