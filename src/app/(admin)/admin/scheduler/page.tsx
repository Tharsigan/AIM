"use client";

import React, { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import {
  CalendarClock,
  Sparkles,
  CheckCircle2,
  Loader2,
  Upload,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/components/ui/toast";
import { formatDateTime } from "@/lib/utils";
import type { PdfResource, Subject } from "@/types/database";

const STATUS_BADGE: Record<string, "default" | "secondary" | "success" | "warning" | "destructive" | "outline"> = {
  draft: "outline",
  processing: "secondary",
  awaiting_review: "warning",
  approved: "success",
  scheduled: "secondary",
  published: "success",
  failed: "destructive",
};

export default function DailyPdfSchedulerPage() {
  const { toast } = useToast();
  const [pdfs, setPdfs] = useState<PdfResource[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [loading, setLoading] = useState(true);

  // Batch upload state
  const [files, setFiles] = useState<FileList | null>(null);
  const [subjectId, setSubjectId] = useState("");
  const [startDate, setStartDate] = useState("");
  const [uploading, setUploading] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [pdfRes, subjRes] = await Promise.all([
        fetch("/api/admin/pdfs"),
        fetch("/api/subjects"),
      ]);
      const pdfData = await pdfRes.json();
      const subjData = await subjRes.json();
      setPdfs(pdfData.pdfs || []);
      const subjs: Subject[] = subjData.subjects || [];
      setSubjects(subjs);
      if (subjs.length > 0 && !subjectId) {
        setSubjectId(subjs[0].id);
      }
    } finally {
      setLoading(false);
    }
  }, [subjectId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleBatchUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!files || files.length === 0 || !subjectId || !startDate) {
      toast({
        title: "Missing Information",
        message: "Select PDF files, subject, and starting publication date.",
        type: "error",
      });
      return;
    }

    setUploading(true);
    try {
      const baseDate = new Date(startDate);
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        const pubDate = new Date(baseDate);
        pubDate.setDate(baseDate.getDate() + i);

        const fd = new FormData();
        fd.append("file", file);
        fd.append("title", file.name.replace(/\.pdf$/i, ""));
        fd.append("subjectId", subjectId);
        fd.append("status", "scheduled");
        fd.append("scheduledPublishAt", pubDate.toISOString());
        fd.append("isStructuredSet", "true");
        fd.append("setOrder", String(i + 1));
        fd.append("totalQuestions", "10");

        await fetch("/api/admin/pdfs", { method: "POST", body: fd });
      }
      toast({
        title: "Batch Scheduled!",
        message: `${files.length} PDFs uploaded and scheduled for consecutive days.`,
        type: "success",
      });
      setFiles(null);
      await loadData();
    } finally {
      setUploading(false);
    }
  };

  const handleScheduleDateChange = async (pdfId: string, newDate: string) => {
    if (!newDate) return;
    const res = await fetch("/api/admin/pdfs", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: pdfId,
        scheduled_publish_at: new Date(newDate).toISOString(),
        status: "scheduled",
      }),
    });
    if (res.ok) {
      toast({ title: "Schedule Updated", type: "success" });
      await loadData();
    }
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold text-navy-900 tracking-tight">
          Daily PDF & Quiz Scheduler
        </h1>
        <p className="text-slate-600 mt-1">
          Batch-upload multiple PDFs, assign publication dates, extract MCQs, and
          schedule approved challenges. Unreviewed AI questions are never
          auto-published.
        </p>
      </div>

      {/* Multi-PDF Batch Scheduler */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <CalendarClock className="h-5 w-5" />
            Batch Schedule Multiple PDFs
          </CardTitle>
          <CardDescription>
            Each selected PDF will be scheduled for consecutive days starting from
            your chosen date.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form
            onSubmit={handleBatchUpload}
            className="grid grid-cols-1 md:grid-cols-4 gap-4 items-end"
          >
            <div className="space-y-1.5">
              <Label>Subject</Label>
              <Select
                value={subjectId}
                onChange={(e) => setSubjectId(e.target.value)}
              >
                {subjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label>Start Publication Date</Label>
              <Input
                type="datetime-local"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label>Select Multiple PDFs</Label>
              <Input
                type="file"
                accept="application/pdf"
                multiple
                onChange={(e) => setFiles(e.target.files)}
                required
              />
            </div>

            <Button type="submit" disabled={uploading}>
              {uploading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Upload className="h-4 w-4" />
              )}
              {uploading ? "Scheduling..." : "Upload & Schedule"}
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* Pipeline Table */}
      <Card>
        <CardHeader>
          <CardTitle>Scheduled & Queued PDFs</CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="py-10 text-center text-slate-500">Loading...</div>
          ) : pdfs.length === 0 ? (
            <div className="py-10 text-center text-slate-500">
              No PDFs in the scheduler queue.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {pdfs.map((pdf) => (
                <div
                  key={pdf.id}
                  className="py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <Badge
                        variant={
                          pdf.subject?.slug === "physics" ? "physics" : "chemistry"
                        }
                      >
                        {pdf.subject?.name}
                      </Badge>
                      <Badge variant={STATUS_BADGE[pdf.status] || "outline"}>
                        {pdf.status.replace("_", " ")}
                      </Badge>
                    </div>
                    <p className="font-semibold text-navy-900 text-sm">
                      {pdf.title}
                    </p>
                    <p className="text-xs text-slate-500">
                      {pdf.scheduled_publish_at
                        ? `Scheduled: ${formatDateTime(pdf.scheduled_publish_at)}`
                        : "Not scheduled yet"}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <Input
                      type="datetime-local"
                      className="w-52 h-8 text-xs"
                      onChange={(e) =>
                        handleScheduleDateChange(pdf.id, e.target.value)
                      }
                    />
                    <Link href={`/admin/mcqs?pdfId=${pdf.id}`}>
                      <Button variant="outline" size="sm">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Review MCQs
                      </Button>
                    </Link>
                    <Link href="/admin/challenges">
                      <Button size="sm">
                        <Sparkles className="h-3.5 w-3.5" />
                        Schedule Quiz
                      </Button>
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
