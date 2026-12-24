"use client";

import React, { useEffect, useState, useCallback } from "react";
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
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Dialog } from "@/components/ui/dialog";
import { AuthPromptDialog } from "@/components/auth/AuthPromptDialog";
import { useToast } from "@/components/ui/toast";
import { formatDate } from "@/lib/utils";
import type { PdfResource, PdfPracticeRecord } from "@/types/database";

export default function PdfLibraryPage() {
  const { toast } = useToast();
  const [pdfs, setPdfs] = useState<PdfResource[]>([]);
  const [records, setRecords] = useState<PdfPracticeRecord[]>([]);
  const [authenticated, setAuthenticated] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [subjectFilter, setSubjectFilter] = useState<"all" | "physics" | "chemistry">("all");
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

  const recordByPdfId = new Map<string, PdfPracticeRecord>();
  for (const r of records) {
    recordByPdfId.set(r.pdf_id, r);
  }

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
    const q = search.trim().toLowerCase();
    const matchesSearch =
      !q ||
      pdf.title.toLowerCase().includes(q) ||
      (pdf.description || "").toLowerCase().includes(q);
    return matchesSubject && matchesSearch;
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
        title: "Marks Recorded!",
        message: "Your PDF practice score has been saved to your Performance Dashboard.",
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
          <h1 className="text-3xl font-bold text-navy-900 tracking-tight">
            PDF Learning Library
          </h1>
          <p className="text-slate-600 mt-1">
            View or download A/L Physics & Chemistry papers and submit your manual
            marks to unlock progressive sets.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(["all", "physics", "chemistry"] as const).map((tab) => (
            <Button
              key={tab}
              variant={subjectFilter === tab ? "default" : "outline"}
              size="sm"
              onClick={() => setSubjectFilter(tab)}
              className="capitalize"
            >
              {tab === "physics" && <Atom className="h-3.5 w-3.5" />}
              {tab === "chemistry" && <FlaskConical className="h-3.5 w-3.5" />}
              {tab}
            </Button>
          ))}
        </div>
      </div>

      {/* Search */}
      <div className="relative max-w-md">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
        <Input
          placeholder="Search PDFs by title or topic..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="pl-9"
        />
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-20 text-slate-500 gap-2">
          <Loader2 className="h-5 w-5 animate-spin" />
          <span>Loading PDF resources...</span>
        </div>
      ) : filteredPdfs.length === 0 ? (
        <Card className="p-10 text-center max-w-lg mx-auto">
          <FileText className="h-10 w-10 text-slate-400 mx-auto mb-3" />
          <h3 className="font-semibold text-navy-900">No PDFs Available</h3>
          <p className="text-sm text-slate-600 mt-1">
            No published PDF resources match your current filter.
          </p>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredPdfs.map((pdf) => {
            const locked = isPdfLocked(pdf);
            const record = recordByPdfId.get(pdf.id);

            return (
              <Card
                key={pdf.id}
                className={`flex flex-col justify-between transition-all ${
                  locked ? "opacity-75 bg-slate-50" : "hover:shadow-md"
                }`}
              >
                <CardHeader className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <Badge
                      variant={
                        pdf.subject?.slug === "physics" ? "physics" : "chemistry"
                      }
                    >
                      {pdf.subject?.name}
                    </Badge>
                    {pdf.is_structured_set && pdf.set_order && (
                      <Badge variant="outline">Set #{pdf.set_order}</Badge>
                    )}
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
                    <span>Uploaded {formatDate(pdf.created_at)}</span>
                    <span>{pdf.total_questions} Questions</span>
                  </div>

                  {record && (
                    <div className="rounded-lg bg-emerald-50 border border-emerald-200 px-3 py-2 text-xs text-emerald-800 flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5 font-medium">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Marks Recorded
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
                              View PDF
                            </>
                          ) : (
                            <>
                              <Lock className="h-3.5 w-3.5" />
                              Login to View PDF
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
                          Submit Marks ({pdf.total_questions} Qs)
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
        title="Submit PDF Practice Marks"
        description={marksPdf?.title}
      >
        {marksPdf && (
          <form onSubmit={handleSubmitMarks} className="space-y-4">
            <div className="rounded-lg bg-slate-50 border border-slate-200 p-3 text-sm text-navy-900">
              Total Questions: <strong>{marksPdf.total_questions}</strong>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="marks">Obtained Marks</Label>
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
              <Label htmlFor="notes">Self-Review Notes (Optional)</Label>
              <Input
                id="notes"
                placeholder="Topics to revise..."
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
                Cancel
              </Button>
              <Button type="submit" disabled={submittingMarks}>
                {submittingMarks ? "Saving..." : "Submit Marks"}
              </Button>
            </div>
          </form>
        )}
      </Dialog>
      <AuthPromptDialog
        open={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        title="Sign In to Access PDF Library"
        description="Please log in or create a free student account to view, download, and submit marks for A/L Physics and Chemistry PDFs."
        redirectPath="/pdf-library"
      />
    </div>
  );
}
