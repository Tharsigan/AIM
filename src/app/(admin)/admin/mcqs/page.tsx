"use client";

import React, { useEffect, useState, useCallback, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import {
  CheckCircle2,
  Edit3,
  Trash2,
  Plus,
  Loader2,
  AlertTriangle,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Dialog } from "@/components/ui/dialog";
import { MathText } from "@/components/ui/math-text";
import { useToast } from "@/components/ui/toast";
import type { ExtractedQuestion, Subject, Unit, QuestionOption } from "@/types/database";

function McqManagementContent() {
  const searchParams = useSearchParams();
  const pdfIdFilter = searchParams.get("pdfId") || "";
  const { toast } = useToast();

  const [questions, setQuestions] = useState<ExtractedQuestion[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [units, setUnits] = useState<Unit[]>([]);
  const [loading, setLoading] = useState(true);
  const [approvalFilter, setApprovalFilter] = useState<"all" | "pending" | "approved">("all");

  // Edit / Create Modal state
  const [editingQ, setEditingQ] = useState<Partial<ExtractedQuestion> | null>(null);
  const [isNew, setIsNew] = useState(false);
  const [saving, setSaving] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const url = pdfIdFilter
        ? `/api/admin/mcqs?pdfId=${pdfIdFilter}`
        : "/api/admin/mcqs";
      const [qRes, subjRes] = await Promise.all([
        fetch(url),
        fetch("/api/subjects"),
      ]);
      const qData = await qRes.json();
      const subjData = await subjRes.json();
      setQuestions(qData.questions || []);
      setSubjects(subjData.subjects || []);
      setUnits(subjData.units || []);
    } finally {
      setLoading(false);
    }
  }, [pdfIdFilter]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const filteredQuestions = questions.filter((q) => {
    if (approvalFilter === "pending") return !q.is_approved;
    if (approvalFilter === "approved") return q.is_approved;
    return true;
  });

  const openNewModal = () => {
    setIsNew(true);
    setEditingQ({
      subject_id: subjects[0]?.id || "",
      unit_id: null,
      question_text: "",
      options: [
        { key: "1", text: "" },
        { key: "2", text: "" },
        { key: "3", text: "" },
        { key: "4", text: "" },
        { key: "5", text: "" },
      ],
      correct_option: "1",
      explanation: "",
      difficulty: "medium",
      is_approved: true,
    });
  };

  const handleSaveQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingQ) return;
    setSaving(true);
    try {
      const url = isNew ? "/api/admin/mcqs" : `/api/admin/mcqs/${editingQ.id}`;
      const method = isNew ? "POST" : "PATCH";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          subject_id: editingQ.subject_id,
          unit_id: editingQ.unit_id || null,
          question_text: editingQ.question_text,
          options: editingQ.options,
          correct_option: editingQ.correct_option || null,
          explanation: editingQ.explanation || "",
          difficulty: editingQ.difficulty || "medium",
          is_approved: editingQ.is_approved,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast({ title: "Save Failed", message: data.error, type: "error" });
        return;
      }
      toast({
        title: isNew ? "MCQ Created" : "MCQ Updated",
        type: "success",
      });
      setEditingQ(null);
      await loadData();
    } finally {
      setSaving(false);
    }
  };

  const handleApprove = async (q: ExtractedQuestion) => {
    if (!q.correct_option) {
      toast({
        title: "Answer Required",
        message: "Edit this question to set the correct answer before approving.",
        type: "error",
      });
      return;
    }
    const res = await fetch(`/api/admin/mcqs/${q.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ is_approved: !q.is_approved }),
    });
    if (res.ok) {
      toast({
        title: q.is_approved ? "Moved to Pending" : "MCQ Approved!",
        type: "success",
      });
      await loadData();
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Remove this MCQ permanently?")) return;
    const res = await fetch(`/api/admin/mcqs/${id}`, { method: "DELETE" });
    if (res.ok) {
      toast({ title: "MCQ Removed", type: "success" });
      await loadData();
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-navy-900 tracking-tight">
            MCQ Management & Review
          </h1>
          <p className="text-slate-600 mt-1">
            Review AI-extracted questions, edit equations/answers, and approve MCQs
            for Daily Challenges and Practice Mode.
          </p>
        </div>

        <Button onClick={openNewModal}>
          <Plus className="h-4 w-4" />
          Add MCQ Manually
        </Button>
      </div>

      <div className="flex items-center gap-2">
        {(["all", "pending", "approved"] as const).map((tab) => (
          <Button
            key={tab}
            variant={approvalFilter === tab ? "default" : "outline"}
            size="sm"
            onClick={() => setApprovalFilter(tab)}
            className="capitalize"
          >
            {tab}
          </Button>
        ))}
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-20 text-slate-500 gap-2">
          <Loader2 className="h-5 w-5 animate-spin" />
          <span>Loading MCQs...</span>
        </div>
      ) : filteredQuestions.length === 0 ? (
        <Card className="p-10 text-center text-slate-500">
          No MCQs found for this filter.
        </Card>
      ) : (
        <div className="space-y-4">
          {filteredQuestions.map((q) => (
            <Card key={q.id} className="p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge
                    variant={q.subject?.slug === "physics" ? "physics" : "chemistry"}
                  >
                    {q.subject?.name}
                  </Badge>
                  {q.unit && (
                    <Badge variant="outline">
                      Unit {q.unit.unit_number}: {q.unit.title}
                    </Badge>
                  )}
                  <Badge variant={q.is_approved ? "success" : "warning"}>
                    {q.is_approved ? "Approved" : "Awaiting Review"}
                  </Badge>
                  {!q.correct_option && (
                    <Badge variant="destructive">
                      <AlertTriangle className="h-3 w-3 mr-1" />
                      Unverified Answer
                    </Badge>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setIsNew(false);
                      setEditingQ(q);
                    }}
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                    Edit
                  </Button>
                  <Button
                    variant={q.is_approved ? "secondary" : "default"}
                    size="sm"
                    onClick={() => handleApprove(q)}
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    {q.is_approved ? "Unapprove" : "Approve"}
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="text-red-600 hover:bg-red-50"
                    onClick={() => handleDelete(q.id)}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </div>

              <div className="text-sm font-medium text-navy-900">
                {q.question_number ? `Q${q.question_number}. ` : ""}
                <MathText text={q.question_text} />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                {(q.options || []).map((opt) => (
                  <div
                    key={opt.key}
                    className={`rounded-lg border px-3 py-2 ${
                      q.correct_option === opt.key
                        ? "border-emerald-400 bg-emerald-50 text-emerald-900 font-semibold"
                        : "border-slate-200 bg-slate-50 text-slate-700"
                    }`}
                  >
                    <span className="font-bold mr-1.5">({opt.key})</span>
                    <MathText text={opt.text} />
                  </div>
                ))}
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Edit / Create MCQ Modal */}
      <Dialog
        open={Boolean(editingQ)}
        onClose={() => setEditingQ(null)}
        title={isNew ? "Add New MCQ" : "Review & Edit MCQ"}
        maxWidth="max-w-2xl"
      >
        {editingQ && (
          <form onSubmit={handleSaveQuestion} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="space-y-1.5">
                <Label>Subject</Label>
                <Select
                  value={editingQ.subject_id || ""}
                  onChange={(e) =>
                    setEditingQ({ ...editingQ, subject_id: e.target.value, unit_id: null })
                  }
                >
                  {subjects.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Unit</Label>
                <Select
                  value={editingQ.unit_id || ""}
                  onChange={(e) =>
                    setEditingQ({ ...editingQ, unit_id: e.target.value || null })
                  }
                >
                  <option value="">General</option>
                  {units
                    .filter((u) => u.subject_id === editingQ.subject_id)
                    .map((u) => (
                      <option key={u.id} value={u.id}>
                        Unit {u.unit_number}: {u.title}
                      </option>
                    ))}
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Difficulty</Label>
                <Select
                  value={editingQ.difficulty || "medium"}
                  onChange={(e) =>
                    setEditingQ({
                      ...editingQ,
                      difficulty: e.target.value as "easy" | "medium" | "hard",
                    })
                  }
                >
                  <option value="easy">Easy</option>
                  <option value="medium">Medium</option>
                  <option value="hard">Hard</option>
                </Select>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label>Question Text (supports $LaTeX$)</Label>
              <Textarea
                rows={3}
                value={editingQ.question_text || ""}
                onChange={(e) =>
                  setEditingQ({ ...editingQ, question_text: e.target.value })
                }
                required
              />
            </div>

            <div className="space-y-2">
              <Label>Answer Options</Label>
              {(editingQ.options || []).map((opt, idx) => (
                <div key={opt.key} className="flex items-center gap-2">
                  <span className="w-7 text-center font-bold text-xs text-navy-900">
                    {opt.key}
                  </span>
                  <Input
                    value={opt.text}
                    onChange={(e) => {
                      const next = [...(editingQ.options || [])] as QuestionOption[];
                      next[idx] = { ...next[idx], text: e.target.value };
                      setEditingQ({ ...editingQ, options: next });
                    }}
                    required
                  />
                </div>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label>Correct Answer Option</Label>
                <Select
                  value={editingQ.correct_option || ""}
                  onChange={(e) =>
                    setEditingQ({ ...editingQ, correct_option: e.target.value })
                  }
                >
                  <option value="">Unverified</option>
                  {(editingQ.options || []).map((o) => (
                    <option key={o.key} value={o.key}>
                      Option {o.key}
                    </option>
                  ))}
                </Select>
              </div>

              <label className="flex items-center gap-2 text-sm text-navy-900 pt-6 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(editingQ.is_approved)}
                  onChange={(e) =>
                    setEditingQ({ ...editingQ, is_approved: e.target.checked })
                  }
                  className="h-4 w-4 rounded border-slate-300"
                />
                <span>Approve for Student Quizzes</span>
              </label>
            </div>

            <div className="space-y-1.5">
              <Label>Explanation (Optional)</Label>
              <Textarea
                rows={2}
                value={editingQ.explanation || ""}
                onChange={(e) =>
                  setEditingQ({ ...editingQ, explanation: e.target.value })
                }
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setEditingQ(null)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? "Saving..." : "Save MCQ"}
              </Button>
            </div>
          </form>
        )}
      </Dialog>
    </div>
  );
}

export default function AdminMcqsPage() {
  return (
    <Suspense fallback={<div className="py-10 text-center">Loading...</div>}>
      <McqManagementContent />
    </Suspense>
  );
}
