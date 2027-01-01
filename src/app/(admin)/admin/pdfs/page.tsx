"use client";

import React, { useEffect, useState, useCallback } from "react";
import {
  Upload,
  Trash2,
  Eye,
  Pencil,
  RefreshCw,
  CheckCircle2,
  CheckSquare,
  Atom,
  FlaskConical,
  Loader2,
  FileText,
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
import { useI18n } from "@/i18n/provider";
import { translatePdfStatus, translateSubjectName } from "@/i18n/utils";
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
  const { dict, t } = useI18n();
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
  const [pdfType, setPdfType] = useState<"question" | "answer">("question");
  const [totalQuestions, setTotalQuestions] = useState("10");
  const [isStructuredSet, setIsStructuredSet] = useState(false);
  const [setOrder, setSetOrder] = useState("1");
  const [uploading, setUploading] = useState(false);
  const [syncingDrive, setSyncingDrive] = useState(false);
  const [approvingAll, setApprovingAll] = useState(false);

  const [subjectFilter, setSubjectFilter] = useState<"all" | "physics" | "chemistry">("all");
  const [sortBy, setSortBy] = useState<"date_desc" | "date_asc" | "name_asc" | "name_desc">("date_desc");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const [previewPdf, setPreviewPdf] = useState<PdfResource | null>(null);
  const [editingPdf, setEditingPdf] = useState<PdfResource | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [editPdfType, setEditPdfType] = useState<"question" | "answer">("question");
  const [savingEdit, setSavingEdit] = useState(false);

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
        title: dict.admin.pdfMissingFields,
        message: dict.admin.pdfMissingFieldsDesc,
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
      fd.append("pdfType", pdfType);
      fd.append("totalQuestions", totalQuestions);
      fd.append("isStructuredSet", String(isStructuredSet));
      if (isStructuredSet) fd.append("setOrder", setOrder);

      const res = await fetch("/api/admin/pdfs", {
        method: "POST",
        body: fd,
      });
      const data = await res.json();
      if (!res.ok) {
        toast({ title: dict.admin.pdfUploadFailed, message: data.error, type: "error" });
        return;
      }

      toast({
        title: dict.admin.pdfUploaded,
        message: dict.admin.pdfUploadedDesc,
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

  const handlePublishToggle = async (pdf: PdfResource) => {
    const nextStatus = pdf.status === "published" ? "draft" : "published";
    if (
      pdf.status === "published" &&
      (pdf.submission_count || 0) > 0 &&
      !confirm(
        t("admin.pdfUnpublishConfirm", { count: pdf.submission_count || 0 })
      )
    ) {
      return;
    }
    const res = await fetch("/api/admin/pdfs", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: pdf.id, status: nextStatus }),
    });
    const data = await res.json();
    if (!res.ok) {
      toast({
        title: dict.admin.pdfStatusUpdateFailed,
        message: data.error || dict.admin.pdfStatusUpdateFailed,
        type: "error",
      });
      return;
    }
    toast({ title: dict.admin.pdfStatusUpdated, type: "success" });
    await loadData();
  };

  const handleSequenceChange = async (pdf: PdfResource, newOrder: number) => {
    if (!newOrder || newOrder < 1 || newOrder === pdf.set_order) return;
    if (
      (pdf.status === "published" || (pdf.submission_count || 0) > 0) &&
      !confirm(dict.admin.pdfSeqChangeConfirm)
    ) {
      return;
    }
    const res = await fetch("/api/admin/pdfs", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: pdf.id, set_order: newOrder }),
    });
    const data = await res.json();
    if (!res.ok) {
      toast({
        title: dict.admin.pdfSeqUpdateFailed,
        message: data.error || dict.admin.pdfSeqUpdateFailed,
        type: "error",
      });
      return;
    }
    toast({
      title: t("admin.pdfSeqUpdated", { order: newOrder }),
      type: "success",
    });
    await loadData();
  };

  const handleDelete = async (id: string) => {
    if (!confirm(dict.admin.pdfDeleteConfirm)) return;
    const res = await fetch(`/api/admin/pdfs?id=${id}`, { method: "DELETE" });
    if (res.ok) {
      toast({ title: dict.admin.pdfDeleted, type: "success" });
      await loadData();
    } else {
      const data = await res.json().catch(() => ({}));
      toast({
        title: dict.common.error,
        message: data.error || dict.admin.pdfDeleteFailed,
        type: "error",
      });
    }
  };

  const openEditModal = (pdf: PdfResource) => {
    setEditingPdf(pdf);
    setEditTitle(pdf.title);
    setEditDescription(pdf.description || "");
    setEditPdfType(pdf.pdf_type === "answer" ? "answer" : "question");
  };

  const handleSyncDrive = async () => {
    setSyncingDrive(true);
    try {
      const res = await fetch("/api/admin/pdfs/sync-drive", { method: "POST" });
      const data = await res.json();
      if (!res.ok) {
        toast({
          title: dict.admin.pdfDriveSyncFailed,
          message: data.error || dict.admin.pdfDriveSyncFailed,
          type: "error",
        });
        return;
      }
      if (!data.configured) {
        toast({
          title: dict.admin.pdfDriveNotConfigured,
          message: data.errors?.[0] || dict.admin.pdfDriveNotConfigured,
          type: "error",
        });
        return;
      }
      toast({
        title: dict.admin.pdfDriveSyncComplete,
        message:
          data.message ||
          `Synced ${data.syncedCount || 0}, skipped ${data.skippedCount || 0}.`,
        type: "success",
      });
      if (data.errors?.length > 0) {
        toast({
          title: dict.admin.pdfDrivePartialIssues,
          message: data.errors[0],
          type: "error",
        });
      }
      await loadData();
    } finally {
      setSyncingDrive(false);
    }
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingPdf) return;
    const trimmed = editTitle.trim();
    if (!trimmed) {
      toast({ title: dict.admin.pdfTitleRequired, message: dict.admin.pdfTitleRequiredDesc, type: "error" });
      return;
    }

    setSavingEdit(true);
    try {
      const res = await fetch("/api/admin/pdfs", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: editingPdf.id,
          title: trimmed,
          description: editDescription.trim(),
          pdf_type: editPdfType,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast({
          title: dict.admin.pdfUpdateFailed,
          message: data.error || dict.admin.pdfUpdateFailed,
          type: "error",
        });
        return;
      }
      toast({ title: dict.admin.pdfUpdated, message: dict.admin.pdfUpdatedDesc, type: "success" });
      setEditingPdf(null);
      await loadData();
    } finally {
      setSavingEdit(false);
    }
  };

  const filteredAndSortedPdfs = pdfs
    .filter((pdf) => subjectFilter === "all" || pdf.subject?.slug === subjectFilter)
    .sort((a, b) => {
      if (sortBy === "name_asc") return a.title.localeCompare(b.title);
      if (sortBy === "name_desc") return b.title.localeCompare(a.title);
      const timeA = new Date(a.created_at).getTime();
      const timeB = new Date(b.created_at).getTime();
      return sortBy === "date_asc" ? timeA - timeB : timeB - timeA;
    });

  const filteredIds = filteredAndSortedPdfs.map((p) => p.id);
  const allFilteredSelected =
    filteredIds.length > 0 && filteredIds.every((id) => selectedIds.includes(id));

  const toggleSelectAll = () => {
    if (allFilteredSelected) {
      setSelectedIds((prev) => prev.filter((id) => !filteredIds.includes(id)));
    } else {
      setSelectedIds((prev) => Array.from(new Set([...prev, ...filteredIds])));
    }
  };

  const toggleSelectOne = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleApproveAll = async () => {
    const selectedInView = selectedIds.filter((id) => filteredIds.includes(id));
    const targetIds =
      selectedInView.length > 0
        ? selectedInView
        : filteredAndSortedPdfs
            .filter((p) => p.status !== "published")
            .map((p) => p.id);

    if (targetIds.length === 0) {
      toast({
        title: dict.admin.pdfApproveAllEmpty,
        message: dict.admin.pdfApproveAllEmpty,
        type: "info",
      });
      return;
    }

    setApprovingAll(true);
    try {
      const res = await fetch("/api/admin/pdfs", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids: targetIds, status: "published" }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast({
          title: dict.admin.pdfApproveAllFailed,
          message: data.error || dict.admin.pdfApproveAllFailed,
          type: "error",
        });
        return;
      }
      toast({
        title: dict.admin.pdfApproveAllSuccess,
        message: `${data.updatedCount ?? targetIds.length}`,
        type: "success",
      });
      setSelectedIds((prev) => prev.filter((id) => !targetIds.includes(id)));
      await loadData();
    } finally {
      setApprovingAll(false);
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-navy-900 dark:text-[#F1F5F9] tracking-tight">
            {dict.admin.pdfsTitle}
          </h1>
          <p className="text-slate-600 dark:text-[#A1AAB8] mt-1">
            {dict.admin.pdfsSubtitle}
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          onClick={handleSyncDrive}
          disabled={syncingDrive}
          className="shrink-0"
        >
          {syncingDrive ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <RefreshCw className="h-4 w-4" />
          )}
          {syncingDrive ? dict.admin.pdfSyncingDrive : dict.admin.pdfSyncDrive}
        </Button>
      </div>

      {/* Upload Form */}
      <Card>
        <CardHeader>
          <CardTitle>{dict.admin.uploadPdfTitle}</CardTitle>
          <CardDescription>
            {dict.admin.pdfsSubtitle}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleUpload} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="subject">{dict.admin.selectSubject}</Label>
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
                      {translateSubjectName(s.slug || s.name, dict)}
                    </option>
                  ))}
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="unit">{dict.admin.selectUnit}</Label>
                <Select
                  id="unit"
                  value={unitId}
                  onChange={(e) => setUnitId(e.target.value)}
                >
                  <option value="">{dict.common.allUnits}</option>
                  {filteredUnits.map((u) => (
                    <option key={u.id} value={u.id}>
                      {dict.common.unit} {u.unit_number}: {u.title}
                    </option>
                  ))}
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="pdfType">{dict.admin.pdfTypeLabel}</Label>
                <Select
                  id="pdfType"
                  value={pdfType}
                  onChange={(e) =>
                    setPdfType(e.target.value === "answer" ? "answer" : "question")
                  }
                >
                  <option value="question">{dict.common.questions}</option>
                  <option value="answer">{dict.common.answers}</option>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="status">{dict.admin.initialStatus}</Label>
                <Select
                  id="status"
                  value={status}
                  onChange={(e) => setStatus(e.target.value)}
                >
                  <option value="published">{dict.admin.statusPublished}</option>
                  <option value="awaiting_review">{dict.admin.pdfPendingApproval}</option>
                  <option value="draft">{dict.admin.statusDraft}</option>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="title">{dict.admin.pdfTitleLabel}</Label>
                <Input
                  id="title"
                  placeholder="e.g. 2024 A/L Physics Mechanics Paper 01"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="pdfFile">{dict.admin.choosePdfFile}</Label>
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
              <Label htmlFor="description">{dict.admin.pdfDescLabel}</Label>
              <Textarea
                id="description"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-center">
              <div className="space-y-1.5">
                <Label htmlFor="totalQ">{dict.pdfLibrary.totalQuestions}</Label>
                <Input
                  id="totalQ"
                  type="number"
                  min={1}
                  max={100}
                  value={totalQuestions}
                  onChange={(e) => setTotalQuestions(e.target.value)}
                />
              </div>

              <label className="flex items-center gap-2 text-sm text-navy-900 dark:text-[#F1F5F9] pt-5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isStructuredSet}
                  onChange={(e) => setIsStructuredSet(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300"
                />
                <span>{dict.admin.structuredSet}</span>
              </label>

              {isStructuredSet && (
                <div className="space-y-1.5">
                  <Label htmlFor="setOrder">{dict.admin.sequenceNumber}</Label>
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
              {uploading ? dict.admin.uploading : dict.admin.uploadBtn}
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* PDFs List */}
      <Card>
        <CardHeader className="space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <CardTitle>
              PDF ({filteredAndSortedPdfs.length}
              {subjectFilter !== "all" ? ` / ${pdfs.length}` : ""})
            </CardTitle>

            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={toggleSelectAll}
                disabled={filteredAndSortedPdfs.length === 0}
              >
                <CheckSquare className="h-3.5 w-3.5" />
                {allFilteredSelected ? "Deselect All" : "Select All"}
              </Button>

              <Button
                type="button"
                size="sm"
                onClick={handleApproveAll}
                disabled={approvingAll || filteredAndSortedPdfs.length === 0}
              >
                {approvingAll ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <CheckCircle2 className="h-3.5 w-3.5" />
                )}
                {selectedIds.some((id) => filteredIds.includes(id))
                  ? `Approve Selected (${selectedIds.filter((id) => filteredIds.includes(id)).length})`
                  : "Approve All"}
              </Button>
            </div>
          </div>

          {/* Subject Filter & Sort Controls */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
            <div className="flex flex-wrap items-center gap-2">
              {(["all", "physics", "chemistry"] as const).map((tab) => (
                <Button
                  key={tab}
                  type="button"
                  variant={subjectFilter === tab ? "default" : "outline"}
                  size="sm"
                  onClick={() => setSubjectFilter(tab)}
                >
                  {tab === "physics" && <Atom className="h-3.5 w-3.5" />}
                  {tab === "chemistry" && <FlaskConical className="h-3.5 w-3.5" />}
                  {tab === "all"
                    ? dict.common.allSubjects
                    : tab === "physics"
                    ? dict.common.physics
                    : dict.common.chemistry}
                </Button>
              ))}
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center gap-2 w-full sm:w-auto">
              <Label htmlFor="admin-pdf-sort" className="text-xs text-slate-500 whitespace-nowrap">
                {dict.admin.pdfSortBy}
              </Label>
              <Select
                id="admin-pdf-sort"
                value={sortBy}
                onChange={(e) =>
                  setSortBy(
                    e.target.value as "date_desc" | "date_asc" | "name_asc" | "name_desc"
                  )
                }
                className="w-full sm:w-48 min-h-[44px] sm:min-h-[36px] text-xs"
              >
                <option value="date_desc">{dict.admin.pdfSortDateDesc}</option>
                <option value="date_asc">{dict.admin.pdfSortDateAsc}</option>
                <option value="name_asc">{dict.admin.pdfSortNameAsc}</option>
                <option value="name_desc">{dict.admin.pdfSortNameDesc}</option>
              </Select>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="py-10 text-center text-slate-500">{dict.common.loading}</div>
          ) : filteredAndSortedPdfs.length === 0 ? (
            <div className="py-10 text-center text-slate-500">
              <FileText className="h-8 w-8 mx-auto mb-2 text-slate-400" />
              {dict.common.noData}
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-[#293140]">
              {filteredAndSortedPdfs.map((pdf) => (
                <div
                  key={pdf.id}
                  className="py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                >
                  <div className="flex items-start gap-3">
                    <input
                      type="checkbox"
                      checked={selectedIds.includes(pdf.id)}
                      onChange={() => toggleSelectOne(pdf.id)}
                      aria-label={`Select ${pdf.title}`}
                      className="mt-1.5 h-4 w-4 rounded border-slate-300 cursor-pointer shrink-0"
                    />
                    <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge
                        variant={
                          pdf.subject?.slug === "physics" ? "physics" : "chemistry"
                        }
                      >
                        {translateSubjectName(pdf.subject?.slug || pdf.subject?.name, dict)}
                      </Badge>
                      <Badge variant={STATUS_BADGE[pdf.status] || "outline"}>
                        {translatePdfStatus(pdf.status, dict)}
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
                    <h3 className="font-semibold text-navy-900 dark:text-[#F1F5F9]">{pdf.title}</h3>
                    <p className="text-xs text-slate-500 dark:text-[#A1AAB8]">
                      {formatDate(pdf.created_at)} •{" "}
                      {pdf.unit
                        ? `${dict.common.unit} ${pdf.unit.unit_number}: ${pdf.unit.title}`
                        : dict.common.none}{" "}
                      • {dict.admin.sequenceNumber}{pdf.set_order ?? "-"}
                      {(pdf.submission_count || 0) > 0
                        ? ` • ${pdf.submission_count}`
                        : ""}
                    </p>
                    {pdf.ai_error && (
                      <p className="text-xs text-red-600 flex items-center gap-1">
                        <AlertCircle className="h-3.5 w-3.5" />
                        {pdf.ai_error}
                      </p>
                    )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <div className="flex items-center gap-1">
                      <span className="text-[11px] text-slate-500">Seq #</span>
                      <Input
                        type="number"
                        min={1}
                        defaultValue={pdf.set_order ?? ""}
                        onBlur={(e) => {
                          const val = Number(e.target.value);
                          if (val && val !== pdf.set_order) {
                            handleSequenceChange(pdf, val);
                          }
                        }}
                        className="w-20 min-h-[44px] sm:min-h-[32px] text-xs"
                      />
                    </div>

                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => openEditModal(pdf)}
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      {dict.common.edit}
                    </Button>

                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setPreviewPdf(pdf)}
                    >
                      <Eye className="h-3.5 w-3.5" />
                      {dict.common.preview}
                    </Button>

                    <Button
                      variant={pdf.status === "awaiting_review" ? "default" : "outline"}
                      size="sm"
                      onClick={() => handlePublishToggle(pdf)}
                    >
                      {pdf.status === "awaiting_review" && (
                        <CheckCircle2 className="h-3.5 w-3.5" />
                      )}
                      {pdf.status === "published"
                        ? dict.admin.unpublish
                        : pdf.status === "awaiting_review"
                        ? dict.admin.pdfApprovePublish
                        : dict.admin.publish}
                    </Button>

                    <Button
                      variant="ghost"
                      size="sm"
                      aria-label={dict.common.delete}
                      className="text-red-600 hover:bg-red-50 min-w-[44px] sm:min-w-[32px]"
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
            src={`/api/pdfs/${previewPdf.id}/file`}
            title={previewPdf.title}
            className="w-full h-[70vh] rounded-xl border border-slate-200"
          />
        )}
      </Dialog>

      <Dialog
        open={Boolean(editingPdf)}
        onClose={() => setEditingPdf(null)}
        title={dict.common.edit}
        description={editingPdf?.title}
      >
        {editingPdf && (
          <form onSubmit={handleSaveEdit} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="edit-pdf-title">{dict.admin.pdfTitleLabel}</Label>
              <Input
                id="edit-pdf-title"
                value={editTitle}
                onChange={(e) => setEditTitle(e.target.value)}
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="edit-pdf-type">PDF Type</Label>
              <Select
                id="edit-pdf-type"
                value={editPdfType}
                onChange={(e) =>
                  setEditPdfType(e.target.value === "answer" ? "answer" : "question")
                }
              >
                <option value="question">{dict.common.questions}</option>
                <option value="answer">{dict.common.answers}</option>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="edit-pdf-desc">{dict.admin.pdfDescLabel}</Label>
              <Textarea
                id="edit-pdf-desc"
                rows={2}
                value={editDescription}
                onChange={(e) => setEditDescription(e.target.value)}
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setEditingPdf(null)}
              >
                {dict.common.cancel}
              </Button>
              <Button type="submit" disabled={savingEdit}>
                {savingEdit ? dict.common.saving : dict.common.save}
              </Button>
            </div>
          </form>
        )}
      </Dialog>
    </div>
  );
}
