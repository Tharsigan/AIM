"use client";

import React, { useEffect, useState, useCallback, Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  Atom,
  FlaskConical,
  Clock,
  Lock,
  Unlock,
  CheckCircle2,
  XCircle,
  Send,
  Loader2,
  FileText,
  Flame,
  CalendarDays,
  Target,
  Award,
  Eye,
  BookOpen,
  CalendarClock,
  AlertCircle,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog } from "@/components/ui/dialog";
import { AuthPromptDialog } from "@/components/auth/AuthPromptDialog";
import { MathText } from "@/components/ui/math-text";
import { useToast } from "@/components/ui/toast";
import { formatDateTime } from "@/lib/utils";
import type { Subject, Unit, QuestionOption } from "@/types/database";

interface DailyMcqQuestion {
  id: string;
  question_number: number | null;
  question_text: string;
  options: QuestionOption[];
  difficulty: string;
  has_diagram: boolean;
  diagram_description: string | null;
  selected_option: string | null;
  is_correct?: boolean;
  correct_option?: string;
  explanation?: string;
}

interface DailyMcqPdf {
  id: string;
  pdf_number: number;
  title: string;
  description: string | null;
  subject_id: string;
  unit_id: string | null;
  subject: { id: string; name: string; slug: string };
  unit: { id: string; unit_number: number; title: string } | null;
  public_url: string;
  scheduled_publish_at: string | null;
  question_count: number;
  availability_status: "available" | "completed" | "locked" | "upcoming";
  lock_reason: string | null;
  is_next_in_unit: boolean;
  questions: DailyMcqQuestion[];
  submission: {
    id: string;
    attempt_date: string;
    submitted_at: string;
    answers_unlock_at: string;
    unlocked: boolean;
    total_questions: number;
    correct_count: number | null;
    score_percentage: number | null;
  } | null;
}

interface DailyMcqPayload {
  configured: boolean;
  authenticated: boolean;
  server_time: string;
  sl_date: string;
  sl_display_date: string;
  next_challenge_at: string;
  attempted_today: boolean;
  today_submission: {
    id: string;
    pdf_id: string;
    submitted_at: string;
    answers_unlock_at: string;
  } | null;
  dashboard: {
    totalPdfsCompleted: number;
    totalQuestionsAttempted: number;
    totalCorrectAnswers: number;
    totalIncorrectAnswers: number;
    overallAccuracy: number;
    currentStreak: number;
    totalLearningDays: number;
  };
  subjects: Subject[];
  units: Unit[];
  pdfs: DailyMcqPdf[];
  done_pdfs: DailyMcqPdf[];
  unlocked_answer_pdfs: DailyMcqPdf[];
}

function Countdown({
  targetIso,
  serverOffsetMs,
  onExpire,
}: {
  targetIso: string;
  serverOffsetMs: number;
  onExpire?: () => void;
}) {
  const [text, setText] = useState("--:--:--");

  useEffect(() => {
    const tick = () => {
      const serverNow = Date.now() + serverOffsetMs;
      const diff = new Date(targetIso).getTime() - serverNow;
      if (diff <= 0) {
        setText("00h 00m 00s");
        onExpire?.();
        return;
      }
      const h = Math.floor(diff / 3600000);
      const m = Math.floor((diff % 3600000) / 60000);
      const s = Math.floor((diff % 60000) / 1000);
      setText(
        `${String(h).padStart(2, "0")}h ${String(m).padStart(2, "0")}m ${String(s).padStart(2, "0")}s`
      );
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [targetIso, serverOffsetMs, onExpire]);

  return <span className="font-mono font-bold">{text}</span>;
}

function DailyMcqContent() {
  const searchParams = useSearchParams();
  const initialSubject = searchParams.get("subject") || "physics";
  const { toast } = useToast();

  const [data, setData] = useState<DailyMcqPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [serverOffsetMs, setServerOffsetMs] = useState(0);

  const [selectedSubjectSlug, setSelectedSubjectSlug] = useState<string>(initialSubject);
  const [selectedUnitId, setSelectedUnitId] = useState<string>("");
  const [activeTab, setActiveTab] = useState<"questions" | "done" | "answers">("questions");

  const [activePdf, setActivePdf] = useState<DailyMcqPdf | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [viewPdfFile, setViewPdfFile] = useState<DailyMcqPdf | null>(null);
  const [justSubmittedBanner, setJustSubmittedBanner] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);

  const loadDailyMcq = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/daily-mcq", { cache: "no-store" });
      const json: DailyMcqPayload = await res.json();
      setData(json);
      if (json.server_time) {
        setServerOffsetMs(new Date(json.server_time).getTime() - Date.now());
      }
      // Auto-select first unit of selected subject if none selected
      if (json.subjects?.length && json.units?.length) {
        const subj =
          json.subjects.find((s) => s.slug === selectedSubjectSlug) || json.subjects[0];
        const subjUnits = json.units.filter((u) => u.subject_id === subj.id);
        if (subjUnits.length > 0 && !subjUnits.some((u) => u.id === selectedUnitId)) {
          setSelectedUnitId(subjUnits[0].id);
        }
      }
    } finally {
      setLoading(false);
    }
  }, [selectedSubjectSlug, selectedUnitId]);

  useEffect(() => {
    loadDailyMcq();
  }, [loadDailyMcq]);

  const handleSelectSubject = (slug: string) => {
    setSelectedSubjectSlug(slug);
    setActivePdf(null);
    setAnswers({});
    setJustSubmittedBanner(false);
    const subj = data?.subjects.find((s) => s.slug === slug);
    const subjUnits = (data?.units || []).filter((u) => u.subject_id === subj?.id);
    setSelectedUnitId(subjUnits[0]?.id || "");
  };

  const handleOpenPdf = (pdf: DailyMcqPdf) => {
    if (!data?.authenticated) {
      setAuthModalOpen(true);
      return;
    }
    if (pdf.availability_status === "locked" || pdf.availability_status === "upcoming") {
      toast({
        title: pdf.availability_status === "upcoming" ? "Upcoming Challenge" : "PDF Locked",
        message: pdf.lock_reason || "This PDF is not available right now.",
        type: "info",
      });
      return;
    }
    setActivePdf(pdf);
    setAnswers({});
    setJustSubmittedBanner(false);
  };

  const handleSubmit = async () => {
    if (!activePdf) return;
    if (!data?.authenticated) {
      toast({
        title: "Login Required",
        message: "Please log in as a student to submit today's Daily MCQ Challenge.",
        type: "error",
      });
      return;
    }

    const unanswered = activePdf.questions.filter((q) => !answers[q.id]).length;
    if (unanswered > 0) {
      toast({
        title: "Incomplete Answers",
        message: `Please answer all ${activePdf.questions.length} questions before submitting (${unanswered} remaining).`,
        type: "error",
      });
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/daily-mcq/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pdfId: activePdf.id, answers }),
      });
      const resJson = await res.json();
      if (!res.ok) {
        toast({
          title: "Submission Blocked",
          message: resJson.error || "Could not submit your answers.",
          type: "error",
        });
        await loadDailyMcq();
        return;
      }

      setJustSubmittedBanner(true);
      toast({
        title: resJson.title || "Today’s Daily MCQ Challenge Completed!",
        message: resJson.message || "Your answers will be available tomorrow at 8:00 AM.",
        type: "success",
      });
      setActivePdf(null);
      setAnswers({});
      await loadDailyMcq();
    } finally {
      setSubmitting(false);
    }
  };

  if (loading && !data) {
    return (
      <div className="container mx-auto px-4 py-20 flex items-center justify-center text-slate-500 gap-2">
        <Loader2 className="h-5 w-5 animate-spin" />
        <span>Loading Daily MCQ Challenge...</span>
      </div>
    );
  }

  if (!data || !data.configured) {
    return (
      <div className="container mx-auto px-4 py-12 max-w-xl">
        <Card className="p-8 text-center">
          <AlertCircle className="h-10 w-10 text-amber-500 mx-auto mb-3" />
          <h2 className="font-semibold text-navy-900">Database Not Configured</h2>
          <p className="text-sm text-slate-600 mt-1">
            Configure Supabase environment variables and run the SQL migrations to enable
            the Daily MCQ Challenge.
          </p>
        </Card>
      </div>
    );
  }

  const currentSubject =
    data.subjects.find((s) => s.slug === selectedSubjectSlug) || data.subjects[0];
  const currentUnits = data.units.filter((u) => u.subject_id === currentSubject?.id);

  // PDFs in the selected Subject + Unit
  const unitPdfs = data.pdfs.filter(
    (p) =>
      p.subject_id === currentSubject?.id &&
      (selectedUnitId ? p.unit_id === selectedUnitId : true)
  );

  const statusBadge = (status: DailyMcqPdf["availability_status"]) => {
    switch (status) {
      case "available":
        return <Badge variant="success">Available</Badge>;
      case "completed":
        return <Badge variant="secondary">Completed</Badge>;
      case "upcoming":
        return <Badge variant="warning">Upcoming</Badge>;
      default:
        return (
          <Badge variant="outline" className="text-slate-500">
            <Lock className="h-3 w-3 mr-1" />
            Locked
          </Badge>
        );
    }
  };

  return (
    <div className="container mx-auto px-4 sm:px-6 py-8 max-w-6xl space-y-8">
      {/* HEADER & DAILY STATUS BANNER */}
      <div className="rounded-2xl bg-navy-950 text-white p-6 sm:p-8 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <p className="text-xs uppercase tracking-wider text-navy-300 font-semibold">
              {data.sl_display_date} (Sri Lanka Time)
            </p>
            <h1 className="text-3xl sm:text-4xl font-bold tracking-tight">
              Daily MCQ Challenge
            </h1>
            <p className="text-sm text-slate-300 max-w-2xl">
              Attempt 1 PDF per calendar day. Answers unlock the following day at
              8:00 AM Sri Lanka time.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row gap-3">
            <div className="rounded-xl bg-navy-900 border border-navy-800 px-4 py-3 space-y-1">
              <p className="text-[11px] uppercase tracking-wider text-navy-300">
                Daily Attempt Status
              </p>
              {data.attempted_today ? (
                <p className="text-sm font-semibold text-amber-300 flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4" />
                  Completed Today (1/1 Used)
                </p>
              ) : (
                <p className="text-sm font-semibold text-emerald-400 flex items-center gap-1.5">
                  <Unlock className="h-4 w-4" />
                  Available Today (1/1 Ready)
                </p>
              )}
            </div>

            <div className="rounded-xl bg-navy-900 border border-navy-800 px-4 py-3 space-y-1">
              <p className="text-[11px] uppercase tracking-wider text-navy-300">
                Next Challenge Reset (12:00 AM)
              </p>
              <p className="text-sm text-white flex items-center gap-1.5">
                <Clock className="h-4 w-4 text-sky-300" />
                <Countdown
                  targetIso={data.next_challenge_at}
                  serverOffsetMs={serverOffsetMs}
                  onExpire={loadDailyMcq}
                />
              </p>
            </div>
          </div>
        </div>

        {(data.attempted_today || justSubmittedBanner) && (
          <div className="rounded-xl bg-emerald-950/60 border border-emerald-700/60 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <p className="font-semibold text-emerald-300 text-sm">
                Today’s Daily MCQ Challenge Completed!
              </p>
              <p className="text-xs text-slate-300 mt-0.5">
                Your answers will be available tomorrow at 8:00 AM (Sri Lanka time).
              </p>
            </div>
            {data.today_submission && (
              <span className="text-xs text-emerald-200 font-mono">
                Unlocks: {formatDateTime(data.today_submission.answers_unlock_at)}
              </span>
            )}
          </div>
        )}

        {!data.authenticated && (
          <div className="rounded-xl bg-navy-900 border border-navy-700 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-xs sm:text-sm text-slate-200">
              Sign in as a student to track your unit progress, submit your daily PDF,
              and unlock next-day 8:00 AM answers.
            </p>
            <Link href="/login">
              <Button size="sm" className="bg-white text-navy-950 hover:bg-slate-100">
                Sign In to Attempt
              </Button>
            </Link>
          </div>
        )}
      </div>

      {/* DAILY CHALLENGE MINI PROGRESS DASHBOARD */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
        <Card className="p-3.5">
          <p className="text-[11px] text-slate-500">PDFs Completed</p>
          <p className="text-xl font-bold text-navy-900 mt-1 flex items-center gap-1.5">
            <FileText className="h-4 w-4 text-navy-700" />
            {data.dashboard.totalPdfsCompleted}
          </p>
        </Card>
        <Card className="p-3.5">
          <p className="text-[11px] text-slate-500">Questions Attempted</p>
          <p className="text-xl font-bold text-navy-900 mt-1 flex items-center gap-1.5">
            <Target className="h-4 w-4 text-blue-600" />
            {data.dashboard.totalQuestionsAttempted}
          </p>
        </Card>
        <Card className="p-3.5">
          <p className="text-[11px] text-slate-500">Correct Answers</p>
          <p className="text-xl font-bold text-emerald-700 mt-1 flex items-center gap-1.5">
            <CheckCircle2 className="h-4 w-4" />
            {data.dashboard.totalCorrectAnswers}
          </p>
        </Card>
        <Card className="p-3.5">
          <p className="text-[11px] text-slate-500">Incorrect Answers</p>
          <p className="text-xl font-bold text-red-600 mt-1 flex items-center gap-1.5">
            <XCircle className="h-4 w-4" />
            {data.dashboard.totalIncorrectAnswers}
          </p>
        </Card>
        <Card className="p-3.5">
          <p className="text-[11px] text-slate-500">Overall Accuracy</p>
          <p className="text-xl font-bold text-navy-900 mt-1 flex items-center gap-1.5">
            <Award className="h-4 w-4 text-amber-500" />
            {data.dashboard.overallAccuracy}%
          </p>
        </Card>
        <Card className="p-3.5">
          <p className="text-[11px] text-slate-500">Current Streak</p>
          <p className="text-xl font-bold text-orange-600 mt-1 flex items-center gap-1.5">
            <Flame className="h-4 w-4" />
            {data.dashboard.currentStreak}d
          </p>
        </Card>
        <Card className="p-3.5">
          <p className="text-[11px] text-slate-500">Learning Days</p>
          <p className="text-xl font-bold text-navy-900 mt-1 flex items-center gap-1.5">
            <CalendarDays className="h-4 w-4 text-emerald-600" />
            {data.dashboard.totalLearningDays}
          </p>
        </Card>
      </div>

      {/* SUBJECT SELECTION CARDS */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {data.subjects.map((subj) => {
          const isSelected = currentSubject?.id === subj.id;
          const isPhysics = subj.slug === "physics";
          return (
            <button
              key={subj.id}
              onClick={() => handleSelectSubject(subj.slug)}
              className={`text-left rounded-2xl border p-5 transition-all flex items-start gap-4 ${
                isSelected
                  ? "border-navy-900 bg-navy-50/70 shadow-sm ring-1 ring-navy-900"
                  : "border-slate-200 bg-white hover:border-navy-300"
              }`}
            >
              <div
                className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ${
                  isPhysics
                    ? "bg-blue-100 text-blue-700"
                    : "bg-teal-100 text-teal-700"
                }`}
              >
                {isPhysics ? (
                  <Atom className="h-6 w-6" />
                ) : (
                  <FlaskConical className="h-6 w-6" />
                )}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-lg font-bold text-navy-900">
                    A/L {subj.name}
                  </h2>
                  {isSelected && <Badge>Selected</Badge>}
                </div>
                <p className="text-xs text-slate-600 mt-1 line-clamp-2">
                  {subj.description}
                </p>
              </div>
            </button>
          );
        })}
      </div>

      {/* MAIN TABS: Questions | Done Questions | Answers */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 pb-3">
        <Button
          variant={activeTab === "questions" ? "default" : "outline"}
          size="sm"
          onClick={() => {
            setActiveTab("questions");
            setActivePdf(null);
          }}
        >
          <BookOpen className="h-4 w-4" />
          Questions
        </Button>
        <Button
          variant={activeTab === "done" ? "default" : "outline"}
          size="sm"
          onClick={() => {
            setActiveTab("done");
            setActivePdf(null);
          }}
        >
          <CheckCircle2 className="h-4 w-4" />
          Done Questions ({data.done_pdfs.length})
        </Button>
        <Button
          variant={activeTab === "answers" ? "default" : "outline"}
          size="sm"
          onClick={() => {
            setActiveTab("answers");
            setActivePdf(null);
          }}
        >
          <Unlock className="h-4 w-4" />
          Answers ({data.unlocked_answer_pdfs.length})
        </Button>
      </div>

      {/* TAB 1: QUESTIONS (UNIT SELECTION + SEQUENTIAL PDFs + QUIZ VIEW) */}
      {activeTab === "questions" && (
        <div className="space-y-6">
          {/* Unit Pills from DB */}
          <div className="space-y-2">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              {currentSubject?.name} Units ({currentUnits.length})
            </h3>
            <div className="flex flex-wrap gap-2">
              {currentUnits.map((u) => (
                <Button
                  key={u.id}
                  size="sm"
                  variant={selectedUnitId === u.id ? "default" : "outline"}
                  onClick={() => {
                    setSelectedUnitId(u.id);
                    setActivePdf(null);
                    setAnswers({});
                  }}
                >
                  Unit {u.unit_number}: {u.title}
                </Button>
              ))}
              <Button
                size="sm"
                variant={selectedUnitId === "" ? "default" : "outline"}
                onClick={() => {
                  setSelectedUnitId("");
                  setActivePdf(null);
                }}
              >
                All Units
              </Button>
            </div>
          </div>

          {/* Active PDF Quiz Runner */}
          {activePdf ? (
            <Card className="overflow-hidden">
              <CardHeader className="bg-navy-900 text-white">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <Badge className="bg-white/15 text-white border-white/20 mb-2">
                      {activePdf.subject?.name}
                      {activePdf.unit
                        ? ` • Unit ${activePdf.unit.unit_number}: ${activePdf.unit.title}`
                        : ""}
                    </Badge>
                    <CardTitle className="text-white text-xl">
                      PDF {activePdf.pdf_number} – {activePdf.title}
                    </CardTitle>
                    <CardDescription className="text-navy-200 mt-1">
                      {activePdf.submission
                        ? "Completed Challenge (Read-Only Review)"
                        : `Progress: ${
                            activePdf.questions.filter((q) => answers[q.id]).length
                          } / ${activePdf.questions.length} answered`}
                    </CardDescription>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      className="bg-white text-navy-900 hover:bg-slate-100 border-0"
                      onClick={() => setViewPdfFile(activePdf)}
                    >
                      <Eye className="h-4 w-4" />
                      View PDF
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      className="bg-navy-800 text-white border-navy-700 hover:bg-navy-700"
                      onClick={() => setActivePdf(null)}
                    >
                      Back to PDFs
                    </Button>
                  </div>
                </div>
              </CardHeader>

              <CardContent className="p-6 space-y-6">
                {activePdf.questions.map((q, idx) => {
                  const isSubmitted = Boolean(activePdf.submission);
                  const selected = isSubmitted
                    ? q.selected_option
                    : answers[q.id];

                  return (
                    <div
                      key={q.id}
                      className="rounded-xl border border-slate-200 p-5 space-y-3"
                    >
                      <div className="flex items-start gap-2.5">
                        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-navy-900 text-white text-xs font-bold">
                          {idx + 1}
                        </span>
                        <div className="text-sm sm:text-base font-medium text-navy-900 leading-relaxed">
                          <MathText text={q.question_text} />
                        </div>
                      </div>

                      {q.has_diagram && q.diagram_description && (
                        <div className="rounded-lg bg-slate-50 border border-slate-200 p-3 text-xs text-slate-600">
                          <strong>Diagram Note:</strong> {q.diagram_description}
                        </div>
                      )}

                      <div className="grid grid-cols-1 gap-2 sm:pl-9">
                        {q.options.map((opt) => {
                          const isSelected = selected === opt.key;
                          return (
                            <button
                              key={opt.key}
                              type="button"
                              disabled={isSubmitted}
                              onClick={() =>
                                setAnswers((prev) => ({ ...prev, [q.id]: opt.key }))
                              }
                              className={`flex items-center gap-3 rounded-lg border px-4 py-3 text-left text-sm transition-all ${
                                isSelected
                                  ? "border-navy-900 bg-navy-50 text-navy-900 font-medium"
                                  : "border-slate-200 hover:border-navy-300 hover:bg-slate-50"
                              }`}
                            >
                              <span
                                className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-xs font-semibold ${
                                  isSelected
                                    ? "border-navy-900 bg-navy-900 text-white"
                                    : "border-slate-300 text-slate-600"
                                }`}
                              >
                                {opt.key}
                              </span>
                              <MathText text={opt.text} />
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}

                {!activePdf.submission ? (
                  <div className="pt-4 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-4">
                    <p className="text-xs text-slate-500">
                      Once submitted, you cannot attempt another PDF today. Answers
                      unlock tomorrow at 8:00 AM Sri Lanka time.
                    </p>
                    <Button
                      size="lg"
                      onClick={handleSubmit}
                      disabled={submitting}
                      className="w-full sm:w-auto"
                    >
                      {submitting ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin" />
                          Submitting...
                        </>
                      ) : (
                        <>
                          <Send className="h-4 w-4" />
                          Submit Daily Challenge
                        </>
                      )}
                    </Button>
                  </div>
                ) : (
                  <div className="rounded-xl bg-amber-50 border border-amber-200 p-4 text-sm text-amber-900">
                    {activePdf.submission.unlocked
                      ? "Answers for this PDF are unlocked! Switch to the Answers tab to view solutions and marks."
                      : `Submitted on ${formatDateTime(
                          activePdf.submission.submitted_at
                        )}. Your answers will be available at ${formatDateTime(
                          activePdf.submission.answers_unlock_at
                        )}.`}
                  </div>
                )}
              </CardContent>
            </Card>
          ) : unitPdfs.length === 0 ? (
            <Card className="p-10 text-center">
              <FileText className="h-10 w-10 text-slate-400 mx-auto mb-3" />
              <h3 className="font-semibold text-navy-900">No PDFs in This Unit Yet</h3>
              <p className="text-sm text-slate-600 mt-1">
                Select another unit or check back once the admin uploads and approves
                MCQs for this unit.
              </p>
            </Card>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {unitPdfs.map((pdf) => {
                const isCompleted = pdf.availability_status === "completed";
                const isAvailable = pdf.availability_status === "available";

                return (
                  <Card
                    key={pdf.id}
                    className={`flex flex-col justify-between transition-all ${
                      isCompleted
                        ? "border-emerald-200 bg-emerald-50/20"
                        : isAvailable
                        ? "border-navy-300 shadow-sm hover:shadow-md"
                        : "opacity-80 bg-slate-50"
                    }`}
                  >
                    <CardHeader className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <Badge variant="outline">PDF {pdf.pdf_number}</Badge>
                        {statusBadge(pdf.availability_status)}
                      </div>
                      <CardTitle className="text-base leading-snug">
                        {pdf.title}
                      </CardTitle>
                      <p className="text-xs text-slate-500">
                        {pdf.subject?.name}
                        {pdf.unit
                          ? ` • Unit ${pdf.unit.unit_number}: ${pdf.unit.title}`
                          : ""}
                      </p>
                    </CardHeader>

                    <CardContent className="space-y-4">
                      <div className="flex items-center justify-between text-xs text-slate-600">
                        <span>{pdf.question_count} Questions</span>
                        {pdf.submission && (
                          <span className="font-medium text-emerald-700">
                            Submitted
                          </span>
                        )}
                      </div>

                      {pdf.lock_reason && !isCompleted && (
                        <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg p-2.5">
                          {pdf.lock_reason}
                        </p>
                      )}

                      <div className="flex gap-2">
                        <Button
                          size="sm"
                          variant={isAvailable ? "default" : "outline"}
                          className="flex-1"
                          disabled={
                            pdf.availability_status === "locked" ||
                            pdf.availability_status === "upcoming"
                          }
                          onClick={() => handleOpenPdf(pdf)}
                        >
                          {isAvailable
                            ? "Attempt Challenge"
                            : isCompleted
                            ? "Review Questions"
                            : pdf.availability_status === "upcoming"
                            ? "Upcoming"
                            : "Locked"}
                        </Button>
                        {isAvailable || isCompleted ? (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              if (!data.authenticated) {
                                setAuthModalOpen(true);
                                return;
                              }
                              setViewPdfFile(pdf);
                            }}
                            title="View Original PDF"
                          >
                            <Eye className="h-4 w-4" />
                          </Button>
                        ) : null}
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: DONE QUESTIONS */}
      {activeTab === "done" && (
        <div className="space-y-4">
          {data.done_pdfs.length === 0 ? (
            <Card className="p-10 text-center">
              <CheckCircle2 className="h-10 w-10 text-slate-400 mx-auto mb-3" />
              <h3 className="font-semibold text-navy-900">No Completed PDFs Yet</h3>
              <p className="text-sm text-slate-600 mt-1">
                PDFs you complete and submit will appear here for review.
              </p>
            </Card>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {data.done_pdfs.map((pdf) => (
                <Card key={pdf.id} className="p-5 space-y-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2 mb-1">
                        <Badge
                          variant={
                            pdf.subject?.slug === "physics" ? "physics" : "chemistry"
                          }
                        >
                          {pdf.subject?.name}
                        </Badge>
                        {pdf.unit && (
                          <Badge variant="outline">
                            Unit {pdf.unit.unit_number}: {pdf.unit.title}
                          </Badge>
                        )}
                      </div>
                      <h3 className="font-semibold text-navy-900">{pdf.title}</h3>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Completed on {formatDateTime(pdf.submission!.submitted_at)}
                      </p>
                    </div>
                    {pdf.submission!.unlocked ? (
                      <Badge variant="success">
                        {pdf.submission!.correct_count}/{pdf.submission!.total_questions} (
                        {pdf.submission!.score_percentage}%)
                      </Badge>
                    ) : (
                      <Badge variant="warning">
                        <Lock className="h-3 w-3 mr-1" />
                        Marks Locked
                      </Badge>
                    )}
                  </div>

                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      className="flex-1"
                      onClick={() => {
                        setActiveTab("questions");
                        setActivePdf(pdf);
                      }}
                    >
                      Review Submitted Responses
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setViewPdfFile(pdf)}
                    >
                      <Eye className="h-4 w-4" />
                    </Button>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: ANSWERS (STRICTLY SUBMITTED + UNLOCKED AFTER 8:00 AM NEXT DAY) */}
      {activeTab === "answers" && (
        <div className="space-y-6">
          {data.unlocked_answer_pdfs.length === 0 ? (
            <Card className="p-10 text-center max-w-xl mx-auto">
              <CalendarClock className="h-10 w-10 text-amber-500 mx-auto mb-3" />
              <h3 className="font-semibold text-navy-900">
                No Unlocked Answers Available Yet
              </h3>
              <p className="text-sm text-slate-600 mt-1">
                Answers for submitted PDFs unlock automatically at{" "}
                <strong>8:00 AM Sri Lanka time</strong> on the day following your
                submission.
              </p>
            </Card>
          ) : (
            data.unlocked_answer_pdfs.map((pdf) => (
              <Card key={pdf.id} className="overflow-hidden">
                <CardHeader className="bg-navy-900 text-white">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <Badge className="bg-white/15 text-white border-white/20 mb-1.5">
                        {pdf.subject?.name}
                        {pdf.unit
                          ? ` • Unit ${pdf.unit.unit_number}: ${pdf.unit.title}`
                          : ""}
                      </Badge>
                      <CardTitle className="text-white">{pdf.title}</CardTitle>
                    </div>
                    <div className="text-right">
                      <p className="text-xs text-navy-200">Final Marks</p>
                      <p className="text-2xl font-bold text-emerald-300">
                        {pdf.submission!.correct_count} / {pdf.submission!.total_questions} (
                        {pdf.submission!.score_percentage}%)
                      </p>
                    </div>
                  </div>
                </CardHeader>

                <CardContent className="p-6 space-y-5">
                  {pdf.questions.map((q, idx) => (
                    <div
                      key={q.id}
                      className="rounded-xl border border-slate-200 p-4 space-y-3"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-start gap-2.5">
                          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-navy-900 text-white text-xs font-bold">
                            {idx + 1}
                          </span>
                          <div className="text-sm font-medium text-navy-900">
                            <MathText text={q.question_text} />
                          </div>
                        </div>
                        {q.is_correct ? (
                          <Badge variant="success">Correct</Badge>
                        ) : (
                          <Badge variant="destructive">Incorrect</Badge>
                        )}
                      </div>

                      <div className="grid grid-cols-1 gap-2 sm:pl-8">
                        {q.options.map((opt) => {
                          const isCorrectOpt = q.correct_option === opt.key;
                          const isSelectedOpt = q.selected_option === opt.key;
                          return (
                            <div
                              key={opt.key}
                              className={`flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs sm:text-sm ${
                                isCorrectOpt
                                  ? "border-emerald-500 bg-emerald-50 text-emerald-950 font-medium"
                                  : isSelectedOpt
                                  ? "border-red-400 bg-red-50 text-red-900"
                                  : "border-slate-200 text-slate-700"
                              }`}
                            >
                              <div className="flex items-center gap-2">
                                <span className="font-bold">({opt.key})</span>
                                <MathText text={opt.text} />
                              </div>
                              <div className="flex items-center gap-1.5 text-xs">
                                {isSelectedOpt && (
                                  <span className="font-semibold">Your Answer</span>
                                )}
                                {isCorrectOpt && (
                                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                                )}
                                {!isCorrectOpt && isSelectedOpt && (
                                  <XCircle className="h-4 w-4 text-red-600" />
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>

                      {q.explanation && (
                        <div className="sm:ml-8 rounded-lg bg-emerald-50/70 border border-emerald-200 p-3 text-xs text-emerald-950">
                          <strong className="block mb-0.5">Explanation:</strong>
                          <MathText text={q.explanation} />
                        </div>
                      )}
                    </div>
                  ))}
                </CardContent>
              </Card>
            ))
          )}
        </div>
      )}

      {/* Original PDF Viewer Modal */}
      <Dialog
        open={Boolean(viewPdfFile)}
        onClose={() => setViewPdfFile(null)}
        title={viewPdfFile?.title}
        maxWidth="max-w-5xl"
      >
        {viewPdfFile && (
          <div className="space-y-3">
            <iframe
              src={viewPdfFile.public_url}
              title={viewPdfFile.title}
              className="w-full h-[65vh] rounded-xl border border-slate-200 bg-slate-100"
            />
            <div className="flex justify-end">
              <a
                href={viewPdfFile.public_url}
                target="_blank"
                rel="noopener noreferrer"
              >
                <Button size="sm">Open PDF in New Tab</Button>
              </a>
            </div>
          </div>
        )}
      </Dialog>
      <AuthPromptDialog
        open={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        title="Sign In to View Daily MCQs & PDFs"
        description="Students must log in before viewing Daily MCQ questions or opening PDF papers."
        redirectPath="/practice"
      />
    </div>
  );
}

export default function DailyMcqMainPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-slate-50" />}>
      <DailyMcqContent />
    </Suspense>
  );
}
