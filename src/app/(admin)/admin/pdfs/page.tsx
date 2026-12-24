"use client";

import React, { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import {
  Upload,
  Sparkles,
  Trash2,
  Eye,
  Loader2,
  FileText,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Dialog } from "@/components/ui/dialog";
import { useToast } from "@/components/ui/toast";
import { formatDate } from "@/lib/utils";
import type { PdfResource, Subject, Unit } from "@/types/database";

const STATUS_BADGE: Record<string, "default" | "secondary" | "success" | "warning" | "destructive" | "outline"> = {
  draft: "outline",
  processing: "secondary",
  awaiting_review: "warning",
  approved: "success",
  scheduled: "secondary",
  published: "success",
  failed: "destructive",
};

export default function AdminPdfsPage() {
  const { toast } = useToast();
  const [pdfs, setPdfs] = useState<PdfResource[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [units, setUnits] = useState<Unit[]>([]);
  const [loading, setLoading] = useState(true);

  // Upload form
  const [file, setFile] = useState<File | null>(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [subjectId, setSubjectId] = useState("");
  const [unitId, setUnitId] = useState("");
  const [status, setStatus] = useState("published");
  const [totalQuestions, setTotalQuestions] = useState("10");
  const [isStructuredSet, setIsStructuredSet] = useState(false);
  const [setOrder, setSetOrder] = useState("1");
  const [uploading, setUploading] = useState(false);

  const [extractingId, setExtractingId] = useState<string | null>(null);
  const [previewPdf, setPreviewPdf] = useState<PdfResource | null>(null);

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
      setUnits(subjData.units || []);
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

  const filteredUnits = units.filter((u) => u.subject_id === subjectId);

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file || !title || !subjectId) {
      toast({
        title: "Missing Fields",
        message: "Please select a PDF file, title, and subject.",
        type: "error",
      });
      return;
    }

    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("title", title);
      fd.append("description", description);
      fd.append("subjectId", subjectId);
      if (unitId) fd.append("unitId", unitId);
      fd.append("status", status);
      fd.append("totalQuestions", totalQuestions);
      fd.append("isStructuredSet", String(isStructuredSet));
      if (isStructuredSet) fd.append("setOrder", setOrder);

      const res = await fetch("/api/admin/pdfs", {
        method: "POST",
        body: fd,
      });
      const data = await res.json();
      if (!res.ok) {
        toast({ title: "Upload Failed", message: data.error, type: "error" });
        return;
      }

      toast({
        title: "PDF Uploaded",
        message: "Original PDF preserved in Supabase Storage.",
        type: "success",
      });
      setFile(null);
      setTitle("");
      setDescription("");
      await loadData();
    } finally {
      setUploading(false);
    }
  };

  const handleExtract = async (pdf: PdfResource) => {
    setExtractingId(pdf.id);
    try {
      const res = await fetch(`/api/admin/pdfs/${pdf.id}/extract`, {
        method: "POST",
      });
      const data = await res.json();
      if (!res.ok) {
        toast({
          title: "AI Extraction Failed",
          message: data.error || "Could not extract MCQs.",
          type: "error",
        });
        await loadData();
        return;
      }

      toast({
        title: "AI Extraction Complete!",
        message: `Extracted ${data.extractedCount} MCQs. Please review and approve them in MCQ Management.`,
        type: "success",
      });
      await loadData();
    } finally {
      setExtractingId(null);
    }
  };

  const handlePublishToggle = async (pdf: PdfResource) => {
    const nextStatus = pdf.status === "published" ? "draft" : "published";
    const res = await fetch("/api/admin/pdfs", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: pdf.id, status: nextStatus }),
    });
    if (res.ok) {
      toast({ title: `PDF marked as ${nextStatus}`, type: "success" });
      await loadData();
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Delete this PDF permanently from storage?")) return;
    const res = await fetch(`/api/admin/pdfs?id=${id}`, { method: "DELETE" });
    if (res.ok) {
      toast({ title: "PDF Deleted", type: "success" });
      await loadData();
    }
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold text-navy-900 tracking-tight">
          PDF Management & AI Extraction
        </h1>
        <p className="text-slate-600 mt-1">
          Upload Physics and Chemistry PDFs to Supabase Storage and extract MCQs
          with Google Gemini AI. Original PDFs are always preserved.
        </p>
      </div>

      {/* Upload Form */}
      <Card>
        <CardHeader>
          <CardTitle>Upload New PDF Resource</CardTitle>
          <CardDescription>
            Supports text-based and scanned A/L Physics & Chemistry MCQ PDFs.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleUpload} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="subject">Subject</Label>
                <Select
                  id="subject"
                  value={subjectId}
                  onChange={(e) => {
                    setSubjectId(e.target.value);
                    setUnitId("");
                  }}
                >
                  {subjects.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="unit">Unit (Optional)</Label>
                <Select
                  id="unit"
                  value={unitId}
                  onChange={(e) => setUnitId(e.target.value)}
                >
                  <option value="">General / Mixed Units</option>
                  {filteredUnits.map((u) => (
                    <option key={u.id} value={u.id}>
                      Unit {u.unit_number}: {u.title}
                    </option>
                  ))}
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="status">Initial Status</Label>
                <Select
                  id="status"
                  value={status}
                  onChange={(e) => setStatus(e.target.value)}
                >
                  <option value="published">Published (Visible in Library)</option>
                  <option value="draft">Draft (Hidden)</option>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="title">PDF Title</Label>
                <Input
                  id="title"
                  placeholder="e.g. 2024 A/L Physics Mechanics Paper 01"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="pdfFile">PDF File</Label>
                <Input
                  id="pdfFile"
                  type="file"
                  accept="application/pdf"
                  onChange={(e) => setFile(e.target.files?.[0] || null)}
                  required
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="description">Description</Label>
              <Textarea
                id="description"
                placeholder="Topics covered, year, or instructions for students..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-center">
              <div className="space-y-1.5">
                <Label htmlFor="totalQ">Total Questions</Label>
                <Input
                  id="totalQ"
                  type="number"
                  min={1}
                  max={100}
                  value={totalQuestions}
                  onChange={(e) => setTotalQuestions(e.target.value)}
                />
              </div>

              <label className="flex items-center gap-2 text-sm text-navy-900 pt-5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isStructuredSet}
                  onChange={(e) => setIsStructuredSet(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300"
                />
                <span>Progressive Unlock Set</span>
              </label>

              {isStructuredSet && (
                <div className="space-y-1.5">
                  <Label htmlFor="setOrder">Set Order (#)</Label>
                  <Input
                    id="setOrder"
                    type="number"
                    min={1}
                    value={setOrder}
                    onChange={(e) => setSetOrder(e.target.value)}
                  />
                </div>
              )}
            </div>

            <Button type="submit" disabled={uploading}>
              {uploading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Upload className="h-4 w-4" />
              )}
              {uploading ? "Uploading PDF..." : "Upload PDF"}
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* PDFs List */}
      <Card>
        <CardHeader>
          <CardTitle>Uploaded PDFs ({pdfs.length})</CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="py-10 text-center text-slate-500">Loading PDFs...</div>
          ) : pdfs.length === 0 ? (
            <div className="py-10 text-center text-slate-500">
              <FileText className="h-8 w-8 mx-auto mb-2 text-slate-400" />
              No PDFs uploaded yet.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {pdfs.map((pdf) => (
                <div
                  key={pdf.id}
                  className="py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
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
                      {pdf.is_structured_set && pdf.set_order && (
                        <Badge variant="outline">Set #{pdf.set_order}</Badge>
                      )}
                    </div>
                    <h3 className="font-semibold text-navy-900">{pdf.title}</h3>
                    <p className="text-xs text-slate-500">
                      Uploaded {formatDate(pdf.created_at)} • {pdf.total_questions}{" "}
                      Questions
                    </p>
                    {pdf.ai_error && (
                      <p className="text-xs text-red-600 flex items-center gap-1">
                        <AlertCircle className="h-3.5 w-3.5" />
                        {pdf.ai_error}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setPreviewPdf(pdf)}
                    >
                      <Eye className="h-3.5 w-3.5" />
                      Preview
                    </Button>

                    <Button
                      size="sm"
                      onClick={() => handleExtract(pdf)}
                      disabled={extractingId === pdf.id}
                    >
                      {extractingId === pdf.id ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Sparkles className="h-3.5 w-3.5" />
                      )}
                      {extractingId === pdf.id ? "Extracting..." : "AI Extract MCQs"}
                    </Button>

                    {pdf.status === "awaiting_review" && (
                      <Link href={`/admin/mcqs?pdfId=${pdf.id}`}>
                        <Button variant="secondary" size="sm">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Review MCQs
                        </Button>
                      </Link>
                    )}

                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handlePublishToggle(pdf)}
                    >
                      {pdf.status === "published" ? "Unpublish" : "Publish"}
                    </Button>

                    <Button
                      variant="ghost"
                      size="sm"
                      className="text-red-600 hover:bg-red-50"
                      onClick={() => handleDelete(pdf.id)}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog
        open={Boolean(previewPdf)}
        onClose={() => setPreviewPdf(null)}
        title={previewPdf?.title}
        maxWidth="max-w-5xl"
      >
        {previewPdf && (
          <iframe
            src={previewPdf.public_url}
            title={previewPdf.title}
            className="w-full h-[70vh] rounded-xl border border-slate-200"
          />
        )}
      </Dialog>
    </div>
  );
}
