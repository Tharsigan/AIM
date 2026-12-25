"use client";

import React, { useEffect, useState, useCallback, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import {
  FileText,
  Download,
  Eye,
  Search,
  Lock,
  CheckCircle2,
  Atom,
  FlaskConical,
  Loader2,
  ClipboardCheck,
  Heart,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Dialog } from "@/components/ui/dialog";
import { AuthPromptDialog } from "@/components/auth/AuthPromptDialog";
import { useToast } from "@/components/ui/toast";
import { useI18n } from "@/i18n/provider";
import { translateSubjectName } from "@/i18n/utils";
import { formatDate } from "@/lib/utils";
import type { PdfResource, PdfPracticeRecord } from "@/types/database";

function PdfLibraryContent() {
  const searchParams = useSearchParams();
  const initialSubject = searchParams.get("subject");
  const { toast } = useToast();
  const { dict } = useI18n();
  const [pdfs, setPdfs] = useState<PdfResource[]>([]);
  const [records, setRecords] = useState<PdfPracticeRecord[]>([]);
  const [authenticated, setAuthenticated] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [subjectFilter, setSubjectFilter] = useState<"all" | "physics" | "chemistry">(
    initialSubject === "physics" || initialSubject === "chemistry"
      ? initialSubject
      : "all"
  );
  const [pdfTypeFilter, setPdfTypeFilter] = useState<"all" | "question" | "answer">("all");
  const [collectionFilter, setCollectionFilter] = useState<"all" | "liked" | "marked">("all");
  const [likedIds, setLikedIds] = useState<string[]>([]);
  const [search, setSearch] = useState("");

  const [viewingPdf, setViewingPdf] = useState<PdfResource | null>(null);
  const [marksPdf, setMarksPdf] = useState<PdfResource | null>(null);
  const [obtainedMarks, setObtainedMarks] = useState("");
  const [notes, setNotes] = useState("");
  const [submittingMarks, setSubmittingMarks] = useState(false);

  const loadLibrary = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/pdf-library", { cache: "no-store" });
      const data = await res.json();
      setAuthenticated(Boolean(data.authenticated));
      setPdfs(data.pdfs || []);
      setRecords(data.records || []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadLibrary();
  }, [loadLibrary]);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem("aim_liked_pdfs");
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          setLikedIds(parsed.filter((id): id is string => typeof id === "string"));
        }
      }
    } catch {
      // Ignore storage errors
    }
  }, []);

  const toggleLike = (pdfId: string) => {
    setLikedIds((prev) => {
      const next = prev.includes(pdfId)
        ? prev.filter((id) => id !== pdfId)
        : [...prev, pdfId];
      try {
        window.localStorage.setItem("aim_liked_pdfs", JSON.stringify(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  };

  const recordByPdfId = new Map<string, PdfPracticeRecord>();
  for (const r of records) {
    recordByPdfId.set(r.pdf_id, r);
  }
  const likedSet = new Set(likedIds);

  // Progressive Unlock check for structured PDF sets
  const isPdfLocked = (pdf: PdfResource): boolean => {
    if (!pdf.is_structured_set || !pdf.set_order || pdf.set_order <= 1) {
      return false;
    }
    const prevSet = pdfs.find(
      (p) =>
        p.subject_id === pdf.subject_id &&
        p.is_structured_set &&
        p.set_order === (pdf.set_order || 1) - 1
    );
    if (!prevSet) return false;
    return !recordByPdfId.has(prevSet.id);
  };

  const filteredPdfs = pdfs.filter((pdf) => {
    const matchesSubject =
      subjectFilter === "all" || pdf.subject?.slug === subjectFilter;
    const effectiveType = pdf.pdf_type === "answer" ? "answer" : "question";
    const matchesType =
      pdfTypeFilter === "all" || effectiveType === pdfTypeFilter;
    const matchesCollection =
      collectionFilter === "all" ||
      (collectionFilter === "liked" && likedSet.has(pdf.id)) ||
      (collectionFilter === "marked" && recordByPdfId.has(pdf.id));
    const q = search.trim().toLowerCase();
    const matchesSearch =
      !q ||
      pdf.title.toLowerCase().includes(q) ||
      (pdf.description || "").toLowerCase().includes(q);
    return matchesSubject && matchesType && matchesCollection && matchesSearch;
  });

  const handleSubmitMarks = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!marksPdf) return;
    const numericMarks = Number(obtainedMarks);
    const total = marksPdf.total_questions || 10;

    if (Number.isNaN(numericMarks) || numericMarks < 0 || numericMarks > total) {
      toast({
        title: "Invalid Marks",
        message: `Obtained marks must be between 0 and ${total}.`,
        type: "error",
      });
      return;
    }

    setSubmittingMarks(true);
    try {
      const res = await fetch("/api/pdf-practice", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          pdfId: marksPdf.id,
          obtainedMarks: numericMarks,
          notes,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast({
          title: res.status === 401 ? "Login Required" : "Submission Error",
          message: data.error || "Could not save marks.",
          type: "error",
        });
        return;
      }

      toast({
        title: dict.pdfLibrary.recordSaved,
        message: dict.pdfLibrary.recordSaved,
        type: "success",
      });
      setMarksPdf(null);
      setObtainedMarks("");
      setNotes("");
      await loadLibrary();
    } finally {
      setSubmittingMarks(false);
    }
  };

  return (
    <div className="container mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-navy-900 dark:text-[#F1F5F9] tracking-tight">
            {dict.pdfLibrary.title}
          </h1>
          <p className="text-slate-600 dark:text-[#A1AAB8] mt-1">
            {dict.pdfLibrary.subtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(["all", "physics", "chemistry"] as const).map((tab) => (
            <Button
              key={tab}
              variant={subjectFilter === tab ? "default" : "outline"}
              size="sm"
              className="min-h-[40px]"
              onClick={() => setSubjectFilter(tab)}
            >
              {tab === "physics" && <Atom className="h-3.5 w-3.5" />}
              {tab === "chemistry" && <FlaskConical className="h-3.5 w-3.5" />}
              {tab === "all"
                ? dict.pdfLibrary.allSubjects
                : tab === "physics"
                ? dict.common.physics
                : dict.common.chemistry}
            </Button>
          ))}
        </div>
      </div>

      {/* Search & Quick Filters (Liked / Marked) */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <Input
            placeholder={`${dict.common.search}...`}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(["all", "question", "answer"] as const).map((typeTab) => (
            <Button
              key={typeTab}
              type="button"
              variant={pdfTypeFilter === typeTab ? "default" : "outline"}
              size="sm"
              className="min-h-[40px]"
              onClick={() => setPdfTypeFilter(typeTab)}
            >
              {typeTab === "all"
                ? dict.common.all
                : typeTab === "question"
                ? dict.common.questions
                : dict.common.answers}
            </Button>
          ))}

          <Button
            type="button"
            variant={collectionFilter === "liked" ? "default" : "outline"}
            size="sm"
            className="min-h-[40px]"
            aria-pressed={collectionFilter === "liked"}
            onClick={() =>
              setCollectionFilter((prev) => (prev === "liked" ? "all" : "liked"))
            }
          >
            <Heart
              className={`h-4 w-4 ${
                collectionFilter === "liked"
                  ? "fill-current"
                  : "text-rose-500"
              }`}
            />
            <span>Liked ({likedIds.length})</span>
          </Button>

          <Button
            type="button"
            variant={collectionFilter === "marked" ? "default" : "outline"}
            size="sm"
            className="min-h-[40px]"
            aria-pressed={collectionFilter === "marked"}
            onClick={() =>
              setCollectionFilter((prev) => (prev === "marked" ? "all" : "marked"))
            }
          >
            <CheckCircle2
              className={`h-4 w-4 ${
                collectionFilter === "marked"
                  ? "text-white"
                  : "text-emerald-600"
              }`}
            />
            <span>Marked ({records.length})</span>
          </Button>
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-20 text-slate-500 gap-2">
          <Loader2 className="h-5 w-5 animate-spin" />
          <span>{dict.common.loading}</span>
        </div>
      ) : filteredPdfs.length === 0 ? (
        <Card className="p-10 text-center max-w-lg mx-auto">
          <FileText className="h-10 w-10 text-slate-400 mx-auto mb-3" />
          <h3 className="font-semibold text-navy-900">{dict.pdfLibrary.noPdfs}</h3>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredPdfs.map((pdf) => {
            const locked = isPdfLocked(pdf);
            const record = recordByPdfId.get(pdf.id);
            const isLiked = likedSet.has(pdf.id);

            return (
              <Card
                key={pdf.id}
                className={`flex flex-col justify-between transition-all ${
                  locked ? "opacity-75 bg-slate-50 dark:bg-[#11141B]" : "hover:shadow-md"
                }`}
              >
                <CardHeader className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 flex-wrap">
                      <Badge
                        variant={
                          pdf.subject?.slug === "physics" ? "physics" : "chemistry"
                        }
                      >
                        {translateSubjectName(pdf.subject?.slug || pdf.subject?.name, dict)}
                      </Badge>
                      <Badge variant="outline">
                        {pdf.pdf_type === "answer"
                          ? dict.common.answers
                          : dict.common.questions}
                      </Badge>
                      {pdf.is_structured_set && pdf.set_order && (
                        <Badge variant="outline">#{pdf.set_order}</Badge>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => toggleLike(pdf.id)}
                      aria-pressed={isLiked}
                      aria-label={isLiked ? `Unlike ${pdf.title}` : `Like ${pdf.title}`}
                      title={isLiked ? "Remove from liked" : "Like PDF to view later"}
                      className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border transition-colors ${
                        isLiked
                          ? "border-rose-200 bg-rose-50 text-rose-600 dark:border-rose-800/70 dark:bg-rose-950/40 dark:text-rose-400"
                          : "border-slate-200 bg-white text-slate-400 hover:text-rose-500 hover:border-rose-200 dark:border-[#293140] dark:bg-[#1D2330] dark:text-[#A1AAB8] dark:hover:text-rose-400"
                      }`}
                    >
                      <Heart className={`h-4 w-4 ${isLiked ? "fill-current" : ""}`} />
                    </button>
                  </div>
                  <CardTitle className="text-lg leading-snug">{pdf.title}</CardTitle>
                  {pdf.description && (
                    <p className="text-xs text-slate-600 line-clamp-2">
                      {pdf.description}
                    </p>
                  )}
                </CardHeader>

                <CardContent className="space-y-4">
                  <div className="flex items-center justify-between text-xs text-slate-500">
                    <span>{formatDate(pdf.created_at)}</span>
                    <span>
                      {pdf.total_questions} {dict.common.questions}
                    </span>
                  </div>

                  {record && (
                    <div className="rounded-lg bg-emerald-50 border border-emerald-200 px-3 py-2 text-xs text-emerald-800 flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5 font-medium">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        {dict.common.marks}
                      </span>
                      <span className="font-bold">
                        {record.obtained_marks} / {record.total_questions} (
                        {record.percentage}%)
                      </span>
                    </div>
                  )}

                  {locked ? (
                    <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800 flex items-center gap-2">
                      <Lock className="h-4 w-4 shrink-0" />
                      <span>
                        Complete and submit marks for Set #{(pdf.set_order || 2) - 1}{" "}
                        to unlock.
                      </span>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      <div className="flex gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          className="flex-1"
                          onClick={() => {
                            if (!authenticated) {
                              setAuthModalOpen(true);
                              return;
                            }
                            setViewingPdf(pdf);
                          }}
                        >
                          {authenticated ? (
                            <>
                              <Eye className="h-3.5 w-3.5" />
                              {dict.pdfLibrary.openPdf}
                            </>
                          ) : (
                            <>
                              <Lock className="h-3.5 w-3.5" />
                              {dict.nav.login}
                            </>
                          )}
                        </Button>
                        {authenticated ? (
                          <a
                            href={pdf.public_url}
                            download
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center justify-center h-8 px-3 rounded-md border border-slate-200 text-xs font-medium text-navy-900 hover:bg-slate-50"
                          >
                            <Download className="h-3.5 w-3.5" />
                          </a>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setAuthModalOpen(true)}
                            className="inline-flex items-center justify-center h-8 px-3 rounded-md border border-slate-200 text-xs font-medium text-slate-400 hover:bg-slate-50 hover:text-navy-900"
                            title="Sign in to download"
                          >
                            <Download className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>

                      {!record && (
                        <Button
                          size="sm"
                          className="w-full"
                          onClick={() => {
                            if (!authenticated) {
                              setAuthModalOpen(true);
                              return;
                            }
                            setMarksPdf(pdf);
                            setObtainedMarks("");
                            setNotes("");
                          }}
                        >
                          <ClipboardCheck className="h-3.5 w-3.5" />
                          {dict.pdfLibrary.recordMarks} ({pdf.total_questions})
                        </Button>
                      )}
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Inline PDF Viewer Modal */}
      <Dialog
        open={Boolean(viewingPdf)}
        onClose={() => setViewingPdf(null)}
        title={viewingPdf?.title}
        maxWidth="max-w-5xl"
      >
        {viewingPdf && (
          <div className="space-y-3">
            <iframe
              src={viewingPdf.public_url}
              title={viewingPdf.title}
              className="w-full h-[65vh] sm:h-[70vh] rounded-xl border border-slate-200 bg-slate-100"
            />
            <div className="flex flex-wrap items-center justify-between gap-2">
              <a
                href={viewingPdf.public_url}
                target="_blank"
                rel="noopener noreferrer"
              >
                <Button variant="default" size="sm">
                  <Eye className="h-4 w-4" />
                  Open PDF in New Tab
                </Button>
              </a>
              <a
                href={viewingPdf.public_url}
                download
                target="_blank"
                rel="noopener noreferrer"
              >
                <Button variant="outline" size="sm">
                  <Download className="h-4 w-4" />
                  Download Original PDF
                </Button>
              </a>
            </div>
          </div>
        )}
      </Dialog>

      {/* Manual Marks Entry Modal */}
      <Dialog
        open={Boolean(marksPdf)}
        onClose={() => setMarksPdf(null)}
        title={dict.pdfLibrary.recordMarks}
        description={marksPdf?.title}
      >
        {marksPdf && (
          <form onSubmit={handleSubmitMarks} className="space-y-4">
            <div className="rounded-lg bg-slate-50 border border-slate-200 dark:bg-[#11141B] dark:border-[#293140] p-3 text-sm text-navy-900 dark:text-[#F1F5F9]">
              {dict.pdfLibrary.totalQuestions}:{" "}
              <strong>{marksPdf.total_questions}</strong>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="marks">{dict.pdfLibrary.obtainedMarks}</Label>
              <Input
                id="marks"
                type="number"
                min={0}
                max={marksPdf.total_questions}
                placeholder={`0 - ${marksPdf.total_questions}`}
                value={obtainedMarks}
                onChange={(e) => setObtainedMarks(e.target.value)}
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="notes">{dict.pdfLibrary.notesOptional}</Label>
              <Input
                id="notes"
                placeholder={dict.pdfLibrary.notesPlaceholder}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setMarksPdf(null)}
              >
                {dict.common.cancel}
              </Button>
              <Button type="submit" disabled={submittingMarks}>
                {submittingMarks
                  ? dict.pdfLibrary.savingRecord
                  : dict.pdfLibrary.saveRecord}
              </Button>
            </div>
          </form>
        )}
      </Dialog>
      <AuthPromptDialog
        open={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        title={dict.auth.loginRequiredTitle}
        description={dict.pdfLibrary.loginToViewPdf}
        redirectPath="/pdf-library"
      />
    </div>
  );
}

export default function PdfLibraryPage() {
  return (
    <Suspense
      fallback={
        <div className="container mx-auto px-4 sm:px-6 py-20 flex items-center justify-center text-slate-500 gap-2">
          <Loader2 className="h-5 w-5 animate-spin" />
        </div>
      }
    >
      <PdfLibraryContent />
    </Suspense>
  );
}
