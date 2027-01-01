"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Atom,
  FlaskConical,
  Lock,
  Unlock,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Loader2,
  AlertCircle,
  Clock,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { AuthPromptDialog } from "@/components/auth/AuthPromptDialog";
import { useToast } from "@/components/ui/toast";
import { useI18n } from "@/i18n/provider";
import { translateSubjectName } from "@/i18n/utils";
import { formatDateTime } from "@/lib/utils";
import { invalidateStudentDashboardCache } from "@/lib/student-dashboard-client";
import {
  PdfCardGrid,
  PdfDocumentCard,
} from "@/components/student/PdfDocumentCard";

type Availability =
  | "available"
  | "completed"
  | "locked"
  | "pending_onboarding"
  | "awaiting_next_day";

interface Paper {
  id: string;
  global_order: number;
  title: string;
  description: string | null;
  unit_id: string | null;
  unit?: { id: string; unit_number: number; title: string } | null;
  set_order: number | null;
  total_questions: number;
  file_url: string | null;
  availability_status: Availability;
  lock_reason: string | null;
  is_next: boolean;
  answer_status: "locked" | "preparing" | "available" | "none";
  answer_unlock_at: string | null;
  answer: {
    id: string;
    title: string;
    file_url: string | null;
  } | null;
  previous_paper?: { id: string; title: string } | null;
  submission: {
    id: string;
    attempt_date: string;
    submitted_at: string;
    answers_unlock_at: string;
    obtained_marks: number | null;
    percentage: number | null;
    unlocked: boolean;
  } | null;
  practice_access: boolean;
}

interface UnitGroup {
  id: string;
  unit_number: number;
  title: string;
  papers: Paper[];
  completed_count: number;
  total_count: number;
  content_available?: boolean;
  access_state?:
    | "no_content"
    | "accessible"
    | "request_access"
    | "pending"
    | "approved";
  is_authorized?: boolean;
  has_practice_access: boolean;
  can_request_practice: boolean;
  practice_request: {
    id: string;
    status: string;
    reason?: string | null;
    requested_at?: string;
  } | null;
}

interface DailyPayload {
  configured: boolean;
  authenticated: boolean;
  needs_onboarding: boolean;
  is_working_day: boolean;
  weekend_optional?: boolean;
  sl_display_date: string;
  next_paper_at: string | null;
  attempted_today: boolean;
  today_by_subject?: Record<
    string,
    { attempted: boolean; subject_id: string; slug: string; name: string }
  >;
  day_activity_complete?: boolean;
  streaks: { current: number; best: number };
  subject: { id: string; name: string; slug: string };
  subjects: { id: string; name: string; slug: string }[];
  units: { id: string; unit_number: number; title: string; subject_id: string }[];
  units_with_content?: {
    id: string;
    unit_number: number;
    title: string;
    subject_id: string;
  }[];
  unit_groups: UnitGroup[];
  completed_papers: Paper[];
  next_paper: Paper | null;
  content_note?: string;
  progression: {
    starting_unit_id: string;
    current_streak: number;
    best_streak: number;
    starting_unit?: { unit_number: number; title: string } | null;
  } | null;
}

type MainTab = "questions" | "answers" | "completed";
type PdfNoticeState =
  | "locked"
  | "answer-locked"
  | "preparing"
  | "unavailable"
  | "error";

interface PdfNotice {
  state: PdfNoticeState;
  title: string;
  previousPaper?: { id: string; title: string } | null;
}

const pdfNoticeContent: Record<
  PdfNoticeState,
  { title: string; message: string }
> = {
  locked: {
    title: "Paper Locked",
    message: "Complete your previous Daily Paper to unlock this paper.",
  },
  "answer-locked": {
    title: "Answers Locked",
    message: "Answers will be available at 8:00 AM tomorrow.",
  },
  preparing: {
    title: "Paper Preparing",
    message: "This paper is being prepared. Please check again later.",
  },
  unavailable: {
    title: "PDF Unavailable",
    message: "This PDF is currently unavailable.",
  },
  error: {
    title: "Unable to Load Paper",
    message: "We couldn’t load this paper. Please try again.",
  },
};

export default function DailyPapersPage() {
  const { dict, t } = useI18n();
  const { toast } = useToast();
  const [subject, setSubject] = useState<"physics" | "chemistry">("physics");
  const [data, setData] = useState<DailyPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [mainTab, setMainTab] = useState<MainTab>("questions");
  const [expandedUnits, setExpandedUnits] = useState<Set<string>>(new Set());
  const [authOpen, setAuthOpen] = useState(false);
  const [viewingUrl, setViewingUrl] = useState<string | null>(null);
  const [viewingTitle, setViewingTitle] = useState("");
  const [pdfNotice, setPdfNotice] = useState<PdfNotice | null>(null);
  const [marksPaper, setMarksPaper] = useState<Paper | null>(null);
  const [marks, setMarks] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [onboardingUnitId, setOnboardingUnitId] = useState("");
  const [savingOnboard, setSavingOnboard] = useState(false);
  const [requestUnit, setRequestUnit] = useState<UnitGroup | null>(null);
  const [requestReason, setRequestReason] = useState("");
  const [requestingUnitId, setRequestingUnitId] = useState<string | null>(null);
  const lastLoadedAtRef = useRef(0);
  const refreshInProgressRef = useRef(false);
  const viewerObjectUrlRef = useRef<string | null>(null);

  const load = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const res = await fetch(`/api/daily-papers?subject=${subject}`, {
        cache: "no-store",
      });
      const json = await res.json();
      setData(json);
      lastLoadedAtRef.current = Date.now();
      if (!silent && json.unit_groups?.length) {
        const next = json.next_paper as Paper | null;
        const open = new Set<string>();
        if (next?.unit_id) open.add(next.unit_id);
        else if (json.unit_groups[0]) open.add(json.unit_groups[0].id);
        setExpandedUnits(open);
      }
    } finally {
      if (!silent) setLoading(false);
    }
  }, [subject]);

  const refreshQuietly = useCallback(async () => {
    if (refreshInProgressRef.current) return;
    refreshInProgressRef.current = true;
    try {
      await load(true);
    } catch (error) {
      toast({
        title: dict.studentDashboard.dailyRefreshError,
        message:
          error instanceof Error ? error.message : dict.common.networkError,
        type: "error",
      });
    } finally {
      refreshInProgressRef.current = false;
    }
  }, [load, toast]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    const papers = data?.completed_papers || [];
    const now = Date.now();
    const nextUnlockAt = papers.reduce((next, paper) => {
      if (paper.answer_status !== "locked") return next;
      const timestamp = paper.submission?.answers_unlock_at;
      if (!timestamp) return next;
      const unlockAt = Date.parse(timestamp);
      return Number.isFinite(unlockAt) && unlockAt > now
        ? Math.min(next, unlockAt)
        : next;
    }, Number.POSITIVE_INFINITY);

    if (!Number.isFinite(nextUnlockAt)) return;
    const timer = window.setTimeout(
      () => {
        if (document.visibilityState === "visible") {
          void refreshQuietly();
        }
      },
      Math.max(0, nextUnlockAt - Date.now() + 50)
    );
    return () => window.clearTimeout(timer);
  }, [data?.completed_papers, refreshQuietly]);

  const refreshDueAnswersOnReturn = useCallback(() => {
    if (document.visibilityState !== "visible") return;
    const now = Date.now();
    const hasDueUnresolvedAnswer = (data?.completed_papers || []).some(
      (paper) => {
        const timestamp = paper.submission?.answers_unlock_at;
        if (!timestamp || paper.answer_status === "available") return false;
        const unlockAt = Date.parse(timestamp);
        return Number.isFinite(unlockAt) && unlockAt <= now;
      }
    );

    if (!hasDueUnresolvedAnswer || now - lastLoadedAtRef.current < 30_000) {
      return;
    }
    void refreshQuietly();
  }, [data?.completed_papers, refreshQuietly]);

  useEffect(() => {
    window.addEventListener("focus", refreshDueAnswersOnReturn);
    document.addEventListener("visibilitychange", refreshDueAnswersOnReturn);
    return () => {
      window.removeEventListener("focus", refreshDueAnswersOnReturn);
      document.removeEventListener(
        "visibilitychange",
        refreshDueAnswersOnReturn
      );
    };
  }, [refreshDueAnswersOnReturn]);

  const toggleUnit = (id: string) => {
    setExpandedUnits((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleOnboard = async () => {
    if (!data?.subject || !onboardingUnitId) return;
    setSavingOnboard(true);
    try {
      const res = await fetch("/api/daily-papers/onboarding", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          subjectId: data.subject.id,
          unitId: onboardingUnitId,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast({
          title: dict.common.error,
          message: json.error || dict.studentDashboard.dailyActionFailed,
          type: "error",
        });
        return;
      }
      toast({
        title: dict.studentDashboard.dailyOnboardingSaved,
        message: json.message || dict.studentDashboard.dailyOnboardingSaved,
        type: "success",
      });
      await load();
    } finally {
      setSavingOnboard(false);
    }
  };

  const handleSubmitMarks = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!marksPaper) return;
    const value = Number.parseInt(String(marks).trim(), 10);
    if (!Number.isFinite(value) || value < 1 || value > 10) {
      toast({
        title: dict.studentDashboard.dailyInvalidMarks,
        message: dict.studentDashboard.dailyInvalidMarksDesc,
        type: "error",
      });
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch("/api/daily-papers/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pdfId: marksPaper.id, obtainedMarks: value }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast({
          title: dict.studentDashboard.dailySubmitError,
          message: json.error || dict.studentDashboard.dailyActionFailed,
          type: "error",
        });
        return;
      }
      invalidateStudentDashboardCache();
      toast({
        title: dict.studentDashboard.dailySubmitSuccess,
        message: json.message || dict.studentDashboard.dailySubmitSuccess,
        type: "success",
      });
      setMarksPaper(null);
      setMarks("");
      await load();
    } finally {
      setSubmitting(false);
    }
  };

  const requestPractice = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!requestUnit || !data?.subject) return;
    const reason = requestReason.trim();
    if (reason.length < 10) {
      toast({
        title: dict.studentDashboard.dailyReasonRequired,
        message: dict.studentDashboard.dailyReasonRequiredDesc,
        type: "error",
      });
      return;
    }
    setRequestingUnitId(requestUnit.id);
    try {
      const res = await fetch("/api/daily-papers/practice-request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ unitId: requestUnit.id, reason }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast({
          title: dict.studentDashboard.dailyRequestFailed,
          message: json.error || dict.studentDashboard.dailyActionFailed,
          type: "error",
        });
        return;
      }
      toast({
        title: dict.studentDashboard.dailyRequestSuccess,
        message: json.message || dict.studentDashboard.dailyRequestSuccess,
        type: "success",
      });
      setRequestUnit(null);
      setRequestReason("");
      await load();
    } finally {
      setRequestingUnitId(null);
    }
  };

  const closePdfViewer = useCallback(() => {
    if (viewerObjectUrlRef.current) {
      URL.revokeObjectURL(viewerObjectUrlRef.current);
      viewerObjectUrlRef.current = null;
    }
    setViewingUrl(null);
  }, []);

  useEffect(
    () => () => {
      if (viewerObjectUrlRef.current) {
        URL.revokeObjectURL(viewerObjectUrlRef.current);
      }
    },
    []
  );

  const openPdf = async (
    url: string | null,
    title: string,
    fallbackNotice: PdfNoticeState = "unavailable"
  ) => {
    if (!data?.authenticated) {
      setAuthOpen(true);
      return;
    }
    if (!url) {
      setPdfNotice({ state: fallbackNotice, title });
      return;
    }

    try {
      const response = await fetch(url, { cache: "no-store" });
      if (response.status === 401) {
        setAuthOpen(true);
        return;
      }
      if (!response.ok) {
        const serverState = response.headers.get("X-Pdf-Access-State");
        const validStates: PdfNoticeState[] = [
          "locked",
          "answer-locked",
          "preparing",
          "unavailable",
          "error",
        ];
        const state = validStates.includes(serverState as PdfNoticeState)
          ? (serverState as PdfNoticeState)
          : response.status >= 500
            ? "error"
            : fallbackNotice;
        setPdfNotice({ state, title });
        return;
      }

      if (!response.headers.get("Content-Type")?.includes("application/pdf")) {
        setPdfNotice({ state: "unavailable", title });
        return;
      }

      const pdfBlob = await response.blob();
      if (pdfBlob.size === 0) {
        setPdfNotice({ state: "unavailable", title });
        return;
      }

      closePdfViewer();
      const objectUrl = URL.createObjectURL(pdfBlob);
      viewerObjectUrlRef.current = objectUrl;
      setViewingTitle(title);
      setViewingUrl(objectUrl);
    } catch {
      setPdfNotice({ state: "error", title });
    }
  };

  const showPdfNotice = (
    state: PdfNoticeState,
    paper: Paper,
    includePreviousPaper = false
  ) => {
    setPdfNotice({
      state,
      title: paper.title,
      previousPaper: includePreviousPaper
        ? paper.previous_paper
        : null,
    });
  };

  const handleLockedPaperClick = (paper: Paper) => {
    if (!data?.authenticated) {
      setAuthOpen(true);
      return;
    }
    showPdfNotice("locked", paper, true);
  };

  const openPreviousPaper = () => {
    if (!pdfNotice?.previousPaper) return;
    const previousPaper = pdfNotice.previousPaper;
    setPdfNotice(null);
    void openPdf(
      `/api/pdfs/${previousPaper.id}/file`,
      previousPaper.title,
      "error"
    );
  };

  const statusBadge = (status: Availability) => {
    if (status === "available")
      return <Badge className="bg-emerald-600 text-white">{dict.practice.statusAvailable}</Badge>;
    if (status === "completed")
      return <Badge className="bg-navy-900 text-white">{dict.practice.statusCompleted}</Badge>;
    if (status === "awaiting_next_day")
      return <Badge variant="outline">{dict.practice.statusUpcoming}</Badge>;
    return (
      <Badge variant="outline" className="gap-1">
        <Lock className="h-3 w-3" /> {dict.practice.statusLocked}
      </Badge>
    );
  };

  const completedQuestions = data?.completed_papers || [];
  const answerGroups = (data?.unit_groups || [])
    .map((group) => ({
      ...group,
      answers: group.papers.filter(
        (paper) =>
          paper.answer_status !== "none" &&
          (paper.practice_access || Boolean(paper.submission))
      ),
    }))
    .filter((group) => group.answers.length > 0);
  const dailyAnswers = answerGroups.flatMap((group) => group.answers);
  const unlockedAnswers = dailyAnswers.filter(
    (p) => p.answer_status === "available" && p.answer?.file_url
  );

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20 text-slate-500 gap-2">
        <Loader2 className="h-5 w-5 animate-spin" />
        <span>{dict.practice.loadingPractice}</span>
      </div>
    );
  }

  if (!data?.configured) {
    return (
      <Card className="p-8 text-center max-w-lg mx-auto">
        <AlertCircle className="h-8 w-8 text-amber-500 mx-auto mb-2" />
        <p className="font-semibold">Database not configured</p>
      </Card>
    );
  }

  return (
    <div className="space-y-4 sm:space-y-5 pb-10">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <p className="text-xs uppercase tracking-wider text-navy-500 font-semibold">
            {dict.studentDashboard.dailyEyebrow}
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold text-navy-900 dark:text-[#F1F5F9] tracking-tight">
            {translateSubjectName(data.subject.slug || data.subject.name, dict)}
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-[#A1AAB8] mt-0.5">
            {dict.studentDashboard.dailySubtitle} · {data.sl_display_date}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {(["physics", "chemistry"] as const).map((slug) => {
            const done = data.today_by_subject?.[slug]?.attempted;
            return (
              <Button
                key={slug}
                size="sm"
                variant={subject === slug ? "default" : "outline"}
                onClick={() => setSubject(slug)}
              >
                {slug === "physics" ? (
                  <Atom className="h-3.5 w-3.5" />
                ) : (
                  <FlaskConical className="h-3.5 w-3.5" />
                )}
                {slug === "physics"
                  ? dict.common.physics
                  : dict.common.chemistry}
                {done ? (
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                ) : null}
              </Button>
            );
          })}
        </div>
      </div>

      {/* Dual-subject daily completion */}
      {data.authenticated && (
        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs dark:border-[#293140] dark:bg-[#171B24]">
          <span className="font-semibold text-navy-900 dark:text-[#F1F5F9]">
            {dict.studentDashboard.dailyTodayLabel}
          </span>
          <Badge
            variant="outline"
            className={
              data.today_by_subject?.physics?.attempted
                ? "border-emerald-300 text-emerald-700 dark:text-emerald-300"
                : ""
            }
          >
            {dict.common.physics}:{" "}
            {data.today_by_subject?.physics?.attempted
              ? dict.studentDashboard.dailyDone
              : dict.studentDashboard.dailyPending}
          </Badge>
          <Badge
            variant="outline"
            className={
              data.today_by_subject?.chemistry?.attempted
                ? "border-emerald-300 text-emerald-700 dark:text-emerald-300"
                : ""
            }
          >
            {dict.common.chemistry}:{" "}
            {data.today_by_subject?.chemistry?.attempted
              ? dict.studentDashboard.dailyDone
              : dict.studentDashboard.dailyPending}
          </Badge>
          {data.day_activity_complete ? (
            <span className="text-emerald-700 dark:text-emerald-300 font-medium">
              · {dict.studentDashboard.dailyDayComplete}
            </span>
          ) : null}
        </div>
      )}

      {!data.authenticated && (
        <Card className="p-4 border-amber-200 bg-amber-50 dark:bg-[#1D2330] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p className="text-sm text-amber-900 dark:text-amber-200">
            {dict.studentDashboard.dailySignInPrompt}
          </p>
          <Button size="sm" className="w-full sm:w-auto shrink-0" onClick={() => setAuthOpen(true)}>
            {dict.auth.signIn}
          </Button>
        </Card>
      )}

      {/* Onboarding — only units with Drive-synced content */}
      {data.authenticated && data.needs_onboarding && (
        <Card className="p-5 border-navy-200">
          <CardHeader className="p-0 pb-3">
            <CardTitle className="text-lg">
              {dict.studentDashboard.dailyChooseUnitTitle}
            </CardTitle>
            <p className="text-sm text-slate-600 dark:text-[#A1AAB8]">
              {t("studentDashboard.dailyChooseUnitDesc", {
                subject: translateSubjectName(data.subject.slug || data.subject.name, dict),
              })}
            </p>
          </CardHeader>
          <CardContent className="p-0 space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {(data.units_with_content || data.units || []).map((u) => (
                <button
                  key={u.id}
                  type="button"
                  onClick={() => setOnboardingUnitId(u.id)}
                  className={`text-left rounded-xl border px-3 py-2.5 transition-colors ${
                    onboardingUnitId === u.id
                      ? "border-navy-900 bg-navy-50 dark:bg-[#1D2330]"
                      : "border-slate-200 hover:border-navy-300 dark:border-[#293140]"
                  }`}
                >
                  <p className="text-sm font-semibold text-navy-900 dark:text-[#F1F5F9]">
                    {dict.common.unit} {String(u.unit_number).padStart(2, "0")}
                  </p>
                  <p className="text-xs text-slate-600 dark:text-[#A1AAB8]">
                    {u.title}
                  </p>
                </button>
              ))}
            </div>
            {(data.units_with_content || []).length === 0 && (
              <p className="text-sm text-amber-700 dark:text-amber-300">
                {dict.studentDashboard.dailyNoContentUnits}
              </p>
            )}
            <Button
              disabled={
                !onboardingUnitId ||
                savingOnboard ||
                (data.units_with_content || []).length === 0
              }
              onClick={handleOnboard}
            >
              {savingOnboard ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : null}
              {dict.studentDashboard.dailyStartUnitBtn}
            </Button>
          </CardContent>
        </Card>
      )}

      {data.progression && (
        <p className="text-xs text-slate-500">
          {dict.studentDashboard.dailyStartingUnit}: {dict.common.unit}{" "}
          {data.progression.starting_unit?.unit_number ?? "—"} —{" "}
          {data.progression.starting_unit?.title ?? ""}
          {data.weekend_optional && ` · ${dict.studentDashboard.dailyWeekendOptional}`}
          {data.attempted_today && ` · ${dict.studentDashboard.dailyTodaySubmitted}`}
        </p>
      )}

      {/* Tabs: Daily Questions | Daily Answers | Completed Papers */}
      <div className="flex items-center gap-1.5 overflow-x-auto border-b border-slate-200 dark:border-[#293140] pb-2">
        {(
          [
            ["questions", dict.studentDashboard.dailyTabQuestions, null as number | null],
            [
              "answers",
              dict.studentDashboard.dailyTabAnswers,
              unlockedAnswers.length > 0 ? unlockedAnswers.length : null,
            ],
            [
              "completed",
              dict.studentDashboard.dailyTabCompleted,
              completedQuestions.length > 0 ? completedQuestions.length : null,
            ],
          ] as const
        ).map(([key, label, count]) => (
          <Button
            key={key}
            size="sm"
            variant={mainTab === key ? "default" : "ghost"}
            className="shrink-0 whitespace-nowrap"
            onClick={() => setMainTab(key)}
          >
            {label}
            {count != null ? ` (${count})` : ""}
          </Button>
        ))}
      </div>

      {/* QUESTIONS — unit accordion */}
      {mainTab === "questions" && (
        <div className="space-y-3">
          {(data.unit_groups || []).some(
            (g) => g.access_state === "no_content" || g.content_available === false
          ) && (
            <p className="text-xs text-slate-500 dark:text-[#A1AAB8]">
              {dict.studentDashboard.dailyContentNotice}
            </p>
          )}
          {(data.unit_groups || []).map((group) => {
              const noContent =
                group.access_state === "no_content" ||
                group.content_available === false;
              const open = expandedUnits.has(group.id) && !noContent;
              const reqStatus = group.practice_request?.status;
              return (
                <Card
                  key={group.id}
                  className={`overflow-hidden ${
                    noContent ? "opacity-60" : ""
                  }`}
                >
                  <div className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center">
                    <button
                      type="button"
                      disabled={noContent}
                      className={`flex w-full min-w-0 min-h-[44px] flex-col sm:flex-row sm:items-center justify-between gap-2 sm:gap-3 text-left ${
                        noContent
                          ? "cursor-not-allowed"
                          : "hover:bg-slate-50 dark:hover:bg-[#1D2330]"
                      }`}
                      onClick={() => {
                        if (!noContent) toggleUnit(group.id);
                      }}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        {noContent ? (
                          <Lock className="h-4 w-4 shrink-0 text-slate-400" />
                        ) : open ? (
                          <ChevronDown className="h-4 w-4 shrink-0" />
                        ) : (
                          <ChevronRight className="h-4 w-4 shrink-0" />
                        )}
                        <div className="min-w-0">
                          <p className="font-semibold text-navy-900 dark:text-[#F1F5F9]">
                            {dict.common.unit} {String(group.unit_number).padStart(2, "0")} —{" "}
                            {group.title}
                          </p>
                          <p className="text-xs text-slate-500">
                            {noContent
                              ? dict.studentDashboard.dailyContentNotAvailable
                              : t("studentDashboard.dailyCompletedCount", {
                                  done: group.completed_count,
                                  total: group.total_count,
                                })}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0 flex-wrap justify-start sm:justify-end pl-6 sm:pl-0">
                      {noContent && (
                        <Badge variant="outline" className="text-[10px]">
                          {dict.studentDashboard.dailyNotUploaded}
                        </Badge>
                      )}
                      {!noContent && group.is_authorized && (
                        <Badge className="bg-navy-900 text-white text-[10px]">
                          {dict.studentDashboard.dailyAccessible}
                        </Badge>
                      )}
                      {!noContent && group.has_practice_access && (
                        <Badge className="bg-emerald-600 text-white text-[10px]">
                          {dict.admin.practiceReqFilterApproved}
                        </Badge>
                      )}
                      {!noContent && group.access_state === "pending" && (
                        <Badge
                          variant="outline"
                          className="border-amber-400 text-amber-700 dark:text-amber-300"
                        >
                          {dict.admin.practiceReqFilterPending}
                        </Badge>
                      )}
                      {!noContent &&
                        reqStatus === "rejected" &&
                        group.access_state === "request_access" && (
                          <Badge
                            variant="outline"
                            className="border-red-300 text-red-700 dark:text-red-300"
                          >
                            {dict.admin.practiceReqFilterRejected}
                          </Badge>
                        )}
                      </div>
                    </button>
                    {!noContent && group.can_request_practice && (
                        <Button
                          size="sm"
                          variant="outline"
                          className="min-h-[44px] sm:min-h-[32px] w-full sm:w-auto text-xs"
                          onClick={() => {
                            setRequestUnit(group);
                            setRequestReason("");
                          }}
                        >
                          {dict.studentDashboard.requestAccessTitle}
                        </Button>
                      )}
                  </div>

                  {open && (
                    <div className="border-t border-slate-100 dark:border-[#293140] p-3 sm:p-4">
                      <PdfCardGrid>
                        {group.papers.map((paper) => {
                          const canView =
                            paper.availability_status === "available" ||
                            paper.availability_status === "completed" ||
                            paper.practice_access;
                          const locked =
                            !canView &&
                            paper.availability_status !== "available";
                          return (
                            <PdfDocumentCard
                              key={paper.id}
                              title={
                                paper.title ||
                                `Question ${String(
                                  paper.set_order || paper.global_order
                                ).padStart(2, "0")}`
                              }
                              subjectLabel={data.subject.name}
                              subjectSlug={data.subject.slug}
                              unitLabel={`Unit ${String(
                                group.unit_number
                              ).padStart(2, "0")}`}
                              yearLabel={
                                paper.set_order
                                  ? `#${String(paper.set_order).padStart(2, "0")}`
                                  : null
                              }
                              statusSlot={
                                <>
                                  {paper.practice_access ? (
                                    <Badge className="bg-emerald-600 text-white">
                                      Approved access
                                    </Badge>
                                  ) : (
                                    statusBadge(paper.availability_status)
                                  )}
                                  {paper.is_next && (
                                    <Badge className="bg-blue-600 text-white text-[10px]">
                                      Next
                                    </Badge>
                                  )}
                                </>
                              }
                              locked={locked}
                              lockReason={paper.lock_reason}
                              accent={
                                paper.availability_status === "completed"
                                  ? "completed"
                                  : "question"
                              }
                              primaryLabel="View"
                              onPrimary={
                                canView
                                  ? () =>
                                      openPdf(
                                        paper.file_url ||
                                          `/api/pdfs/${paper.id}/file`,
                                        paper.title
                                      )
                                  : undefined
                              }
                              primaryDisabled={!canView}
                              onLockedPrimary={() =>
                                handleLockedPaperClick(paper)
                              }
                              secondaryLabel={
                                paper.availability_status === "available"
                                  ? "Submit"
                                  : undefined
                              }
                              onSecondary={
                                paper.availability_status === "available"
                                  ? () => {
                                      if (!data.authenticated) {
                                        setAuthOpen(true);
                                        return;
                                      }
                                      setMarksPaper(paper);
                                      setMarks("");
                                    }
                                  : undefined
                              }
                            />
                          );
                        })}
                      </PdfCardGrid>
                    </div>
                  )}
                </Card>
              );
            })}

          {(data.unit_groups || []).every((g) => g.total_count === 0) && (
            <Card className="p-8 text-center text-slate-500">
              {dict.studentDashboard.dailyQuestionsEmpty}
            </Card>
          )}
        </div>
      )}

      {/* DAILY ANSWERS — unlocked + locked answer list */}
      {mainTab === "answers" && (
        <div className="space-y-3">
          <p className="text-xs text-slate-600 dark:text-[#A1AAB8]">
            {dict.studentDashboard.dailyAnswersNotice}
          </p>
          {answerGroups.length === 0 ? (
            <Card className="p-8 text-center text-slate-500">
              {dict.studentDashboard.dailyAnswersEmpty}
            </Card>
          ) : (
            answerGroups.map((group) => (
              <Card
                key={group.id}
                className="space-y-3 p-4 sm:p-5"
              >
                <h2 className="font-semibold text-navy-900 dark:text-[#F1F5F9]">
                  Unit {String(group.unit_number).padStart(2, "0")} — {group.title}
                </h2>
                <PdfCardGrid>
                  {group.answers.map((paper) => {
                    const answerAvailable =
                      paper.answer_status === "available" &&
                      Boolean(paper.answer?.file_url);
                    return (
                      <PdfDocumentCard
                        key={paper.id}
                        title={
                          paper.answer?.title || `Answer — ${paper.title}`
                        }
                        subjectLabel={data.subject.name}
                        subjectSlug={data.subject.slug}
                        unitLabel={`Unit ${String(group.unit_number).padStart(2, "0")}`}
                        subtitle={`For: ${paper.title}`}
                        accent="answer"
                        locked={!answerAvailable}
                        lockReason={
                          paper.answer_status === "locked"
                            ? `Unlocks ${
                                paper.answer_unlock_at
                                  ? formatDateTime(paper.answer_unlock_at)
                                  : "at 8:00 AM next day"
                              }`
                            : paper.answer_status === "preparing"
                              ? "Answer is being prepared."
                              : null
                        }
                        statusSlot={
                          answerAvailable ? (
                            <Badge className="bg-emerald-600 text-white text-[10px] gap-1">
                              <Unlock className="h-3 w-3" /> View Answers
                            </Badge>
                          ) : paper.answer_status === "preparing" ? (
                            <Badge className="bg-amber-500/10 text-amber-700 dark:text-amber-300 text-[10px] gap-1">
                              <Clock className="h-3 w-3" /> Answers Preparing
                            </Badge>
                          ) : (
                            <Badge variant="outline" className="text-[10px] gap-1">
                              <Clock className="h-3 w-3" /> Answers Locked
                            </Badge>
                          )
                        }
                        primaryLabel={
                          answerAvailable
                            ? "View Answers"
                            : paper.answer_status === "preparing"
                              ? "Answers Preparing"
                              : "Answers Locked"
                        }
                        onPrimary={
                          answerAvailable
                            ? () =>
                                openPdf(
                                  paper.answer!.file_url,
                                  paper.answer!.title || `Answer — ${paper.title}`
                                )
                            : undefined
                        }
                        primaryDisabled={!answerAvailable}
                        onLockedPrimary={() =>
                          showPdfNotice(
                            paper.answer_status === "preparing"
                              ? "preparing"
                              : "answer-locked",
                            paper
                          )
                        }
                      />
                    );
                  })}
                </PdfCardGrid>
              </Card>
            ))
          )}
        </div>
      )}

      {/* COMPLETED PAPERS — Questions + Answers buttons per submission */}
      {mainTab === "completed" && (
        <div className="space-y-3">
          <p className="text-sm text-slate-600 dark:text-[#A1AAB8]">
            All papers you have submitted. Open the question PDF anytime; open
            the answer PDF after it unlocks at 8:00 AM the next day.
          </p>
          {completedQuestions.length === 0 ? (
            <Card className="p-8 text-center text-slate-500">
              No completed papers yet. Submit a Daily Paper to see it here.
            </Card>
          ) : (
            <PdfCardGrid>
              {completedQuestions.map((paper) => {
                const answerAvailable =
                  paper.answer_status === "available" &&
                  Boolean(paper.answer?.file_url);
                return (
                  <PdfDocumentCard
                    key={paper.id}
                    title={paper.title}
                    subjectLabel={data.subject.name}
                    subjectSlug={data.subject.slug}
                    unitLabel={
                      paper.unit
                        ? `Unit ${String(paper.unit.unit_number).padStart(2, "0")}`
                        : null
                    }
                    subtitle={
                      paper.submission
                        ? `Submitted ${formatDateTime(
                            paper.submission.submitted_at
                          )}${
                            paper.submission.obtained_marks != null
                              ? ` · ${paper.submission.obtained_marks}/10`
                              : ""
                          }`
                        : null
                    }
                    accent="completed"
                    statusSlot={
                      answerAvailable ? (
                        <Badge className="bg-emerald-600 text-white text-[10px]">
                          View Answers
                        </Badge>
                      ) : paper.answer_status === "preparing" ? (
                        <Badge className="bg-amber-500/10 text-amber-700 dark:text-amber-300 text-[10px]">
                          Answers Preparing
                        </Badge>
                      ) : (
                        <Badge variant="outline" className="text-[10px]">
                          Answers Locked
                        </Badge>
                      )
                    }
                    primaryLabel="Questions"
                    onPrimary={() =>
                      openPdf(
                        paper.file_url || `/api/pdfs/${paper.id}/file`,
                        paper.title
                      )
                    }
                    secondaryLabel={
                      answerAvailable
                        ? "View Answers"
                        : paper.answer_status === "preparing"
                          ? "Answers Preparing"
                          : "Answers Locked"
                    }
                    onSecondary={() => {
                      if (!answerAvailable) return;
                      openPdf(
                        paper.answer!.file_url,
                        paper.answer!.title || `Answer — ${paper.title}`
                      );
                    }}
                    secondaryDisabled={!answerAvailable}
                    onLockedSecondary={() =>
                      showPdfNotice(
                        paper.answer_status === "preparing"
                          ? "preparing"
                          : "answer-locked",
                        paper
                      )
                    }
                  />
                );
              })}
            </PdfCardGrid>
          )}
        </div>
      )}

      {/* Marks dialog */}
      <Dialog
        open={Boolean(marksPaper)}
        onClose={() => setMarksPaper(null)}
        title="Your Score"
        description={marksPaper?.title}
      >
        {marksPaper && (
          <form onSubmit={handleSubmitMarks} className="space-y-4">
            <div className="rounded-xl bg-slate-50 dark:bg-[#11141B] border border-slate-200 dark:border-[#293140] p-4 text-center">
              <p className="text-xs uppercase tracking-wider text-slate-500 mb-2">
                {dict.studentDashboard.yourScore}
              </p>
              <div className="flex items-center justify-center gap-2 text-3xl font-bold text-navy-900 dark:text-[#F1F5F9]">
                <Input
                  type="number"
                  min={1}
                  max={10}
                  step={1}
                  inputMode="numeric"
                  className="w-20 text-center text-2xl font-bold h-12"
                  value={marks}
                  onChange={(e) => setMarks(e.target.value)}
                  required
                />
                <span className="text-slate-400">/</span>
                <span>10</span>
              </div>
              <p className="text-xs text-slate-500 mt-2">
                {dict.studentDashboard.scoreHint}
              </p>
            </div>
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setMarksPaper(null)}
              >
                {dict.common.cancel}
              </Button>
              <Button type="submit" disabled={submitting}>
                {submitting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : null}
                {dict.common.submit}
              </Button>
            </div>
          </form>
        )}
      </Dialog>

      {/* PDF viewer */}
      <Dialog
        open={Boolean(viewingUrl)}
        onClose={closePdfViewer}
        title={viewingTitle}
        maxWidth="max-w-5xl"
      >
        {viewingUrl && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-end gap-2">
              <a
                href={viewingUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[44px] sm:min-h-[40px] items-center justify-center rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-navy-900 hover:bg-slate-50 dark:border-[#293140] dark:bg-[#11141B] dark:text-[#F1F5F9] dark:hover:bg-[#1D2330]"
              >
                {dict.common.view} (PDF)
              </a>
              <a
                href={viewingUrl}
                download={`${(viewingTitle || "paper").trim().replace(/\.pdf$/i, "") || "paper"}.pdf`}
                className="inline-flex min-h-[44px] sm:min-h-[40px] items-center justify-center rounded-lg bg-navy-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-navy-800 dark:bg-navy-500 dark:hover:bg-navy-400"
              >
                {dict.studentDashboard.downloadPdf}
              </a>
            </div>
            <iframe
              src={viewingUrl}
              title={viewingTitle}
              className="w-full h-[60vh] sm:h-[75vh] rounded-xl border border-slate-200 bg-slate-100 dark:border-[#293140]"
            />
          </div>
        )}
      </Dialog>

      <Dialog
        open={Boolean(pdfNotice)}
        onClose={() => setPdfNotice(null)}
        title={
          pdfNotice
            ? pdfNotice.state === "locked"
              ? dict.studentDashboard.paperLocked
              : pdfNotice.state === "answer-locked"
                ? dict.studentDashboard.answersLocked
                : pdfNotice.state === "preparing"
                  ? dict.studentDashboard.paperPreparing
                  : pdfNotice.state === "unavailable"
                    ? dict.studentDashboard.paperUnavailable
                    : dict.studentDashboard.paperLoadError
            : undefined
        }
        description={
          pdfNotice
            ? pdfNotice.state === "locked"
              ? dict.studentDashboard.paperLockedDesc
              : pdfNotice.state === "answer-locked"
                ? dict.studentDashboard.answersLockedDesc
                : pdfNotice.state === "preparing"
                  ? dict.studentDashboard.paperPreparingDesc
                  : pdfNotice.state === "unavailable"
                    ? dict.studentDashboard.paperUnavailableDesc
                    : dict.studentDashboard.paperLoadErrorDesc
            : undefined
        }
        maxWidth="max-w-md"
      >
        {pdfNotice && (
          <div className="space-y-6">
            <div className="flex items-start gap-4">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-300">
                <Lock className="h-5 w-5" aria-hidden="true" />
              </div>
              <p className="min-w-0 pt-0.5 text-sm font-medium leading-6 text-slate-700 dark:text-slate-200">
                {pdfNotice.title}
              </p>
            </div>
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <Button
                type="button"
                variant="outline"
                className="w-full sm:w-auto"
                onClick={() => setPdfNotice(null)}
              >
                {dict.common.close}
              </Button>
              {pdfNotice.state === "locked" &&
                pdfNotice.previousPaper && (
                  <Button
                    type="button"
                    className="w-full sm:w-auto"
                    onClick={openPreviousPaper}
                  >
                    {dict.studentDashboard.goToPreviousPaper}
                  </Button>
                )}
            </div>
          </div>
        )}
      </Dialog>

      {/* Request Access form */}
      <Dialog
        open={Boolean(requestUnit)}
        onClose={() => {
          setRequestUnit(null);
          setRequestReason("");
        }}
        title={dict.studentDashboard.requestAccessTitle}
        description={dict.studentDashboard.requestAccessDesc}
      >
        {requestUnit && data && (
          <form onSubmit={requestPractice} className="space-y-4">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm dark:border-[#293140] dark:bg-[#11141B] space-y-1">
              <p>
                <span className="text-slate-500">Subject:</span>{" "}
                <strong>{data.subject.name}</strong>
              </p>
              <p>
                <span className="text-slate-500">Unit:</span>{" "}
                <strong>
                  Unit {String(requestUnit.unit_number).padStart(2, "0")} —{" "}
                  {requestUnit.title}
                </strong>
              </p>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="access-reason">
                Why do you need access to this unit?
              </Label>
              <Textarea
                id="access-reason"
                value={requestReason}
                onChange={(e) => setRequestReason(e.target.value)}
                placeholder="Explain briefly why you need additional practice access…"
                required
                minLength={10}
                maxLength={1000}
                rows={4}
              />
              <p className="text-[11px] text-slate-500">
                {requestReason.trim().length}/1000 · minimum 10 characters
              </p>
            </div>
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setRequestUnit(null);
                  setRequestReason("");
                }}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={
                  requestingUnitId === requestUnit.id ||
                  requestReason.trim().length < 10
                }
              >
                {requestingUnitId === requestUnit.id ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : null}
                Submit request
              </Button>
            </div>
          </form>
        )}
      </Dialog>

      <AuthPromptDialog
        open={authOpen}
        onClose={() => setAuthOpen(false)}
        title={dict.auth.loginRequiredTitle}
        description={dict.auth.loginRequiredDesc}
        redirectPath="/dashboard/daily-mcqs"
      />
    </div>
  );
}
