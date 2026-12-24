"use client";

import React, { useEffect, useState, useCallback } from "react";
import {
  Plus,
  Trash2,
  CalendarCheck,
  Loader2,
  BookOpen,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { MathText } from "@/components/ui/math-text";
import { useToast } from "@/components/ui/toast";
import { formatDateTime } from "@/lib/utils";
import type { Subject, Unit, ExtractedQuestion, DailyChallenge } from "@/types/database";

export default function AdminChallengesPage() {
  const { toast } = useToast();
  const [challenges, setChallenges] = useState<DailyChallenge[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [units, setUnits] = useState<Unit[]>([]);
  const [approvedMcqs, setApprovedMcqs] = useState<ExtractedQuestion[]>([]);
  const [loading, setLoading] = useState(true);

  // Create Challenge Form
  const [title, setTitle] = useState("");
  const [subjectId, setSubjectId] = useState("");
  const [unitId, setUnitId] = useState("");
  const [pattern, setPattern] = useState<"unit_wise" | "whole_syllabus" | "mixed">("mixed");
  const [difficulty, setDifficulty] = useState<"easy" | "medium" | "hard" | "mixed">("mixed");
  const [status, setStatus] = useState<"published" | "scheduled" | "draft">("published");
  const [publishAt, setPublishAt] = useState("");
  const [releaseDelayHours, setReleaseDelayHours] = useState("12");
  const [selectedQuestionIds, setSelectedQuestionIds] = useState<string[]>([]);
  const [creating, setCreating] = useState(false);

  // Unit Management
  const [newUnitNumber, setNewUnitNumber] = useState("");
  const [newUnitTitle, setNewUnitTitle] = useState("");

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [chRes, subjRes, mcqRes] = await Promise.all([
        fetch("/api/admin/challenges"),
        fetch("/api/subjects"),
        fetch("/api/admin/mcqs?approvedOnly=true"),
      ]);
      const chData = await chRes.json();
      const subjData = await subjRes.json();
      const mcqData = await mcqRes.json();

      setChallenges(chData.challenges || []);
      const subjs: Subject[] = subjData.subjects || [];
      setSubjects(subjs);
      setUnits(subjData.units || []);
      setApprovedMcqs(mcqData.questions || []);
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

  const subjectUnits = units.filter((u) => u.subject_id === subjectId);
  const availableMcqs = approvedMcqs.filter((q) => {
    if (q.subject_id !== subjectId) return false;
    if (pattern === "unit_wise" && unitId && q.unit_id !== unitId) return false;
    return true;
  });

  const toggleQuestion = (id: string) => {
    setSelectedQuestionIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const selectFirstTen = () => {
    setSelectedQuestionIds(availableMcqs.slice(0, 10).map((q) => q.id));
  };

  const handleCreateChallenge = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title || !subjectId || selectedQuestionIds.length === 0) {
      toast({
        title: "Missing Details",
        message: "Provide a title and select at least one approved MCQ.",
        type: "error",
      });
      return;
    }

    setCreating(true);
    try {
      const res = await fetch("/api/admin/challenges", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          subject_id: subjectId,
          unit_id: pattern === "unit_wise" ? unitId || null : null,
          question_pattern: pattern,
          difficulty,
          status,
          publish_at: publishAt ? new Date(publishAt).toISOString() : undefined,
          release_delay_hours: Number(releaseDelayHours) || 12,
          question_ids: selectedQuestionIds,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast({ title: "Creation Failed", message: data.error, type: "error" });
        return;
      }

      toast({ title: "Daily Challenge Created!", type: "success" });
      setTitle("");
      setSelectedQuestionIds([]);
      await loadData();
    } finally {
      setCreating(false);
    }
  };

  const handleDeleteChallenge = async (id: string) => {
    if (!confirm("Delete this challenge?")) return;
    const res = await fetch(`/api/admin/challenges/${id}`, { method: "DELETE" });
    if (res.ok) {
      toast({ title: "Challenge Deleted", type: "success" });
      await loadData();
    }
  };

  const handleAddUnit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!subjectId || !newUnitNumber || !newUnitTitle) return;
    const res = await fetch("/api/admin/units", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        subject_id: subjectId,
        unit_number: Number(newUnitNumber),
        title: newUnitTitle,
      }),
    });
    if (res.ok) {
      toast({ title: "Syllabus Unit Added", type: "success" });
      setNewUnitNumber("");
      setNewUnitTitle("");
      await loadData();
    }
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold text-navy-900 tracking-tight">
          Daily Quiz Management
        </h1>
        <p className="text-slate-600 mt-1">
          Create 10-question Daily MCQ Challenges from approved questions with
          configurable 12-hour answer release schedules.
        </p>
      </div>

      {/* Create Challenge */}
      <Card>
        <CardHeader>
          <CardTitle>Create Daily Challenge</CardTitle>
          <CardDescription>
            Only approved questions can be selected for Daily Challenges.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleCreateChallenge} className="space-y-5">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="space-y-1.5">
                <Label>Challenge Title</Label>
                <Input
                  placeholder="e.g. Day 05 - Mechanics & Kinematics"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label>Subject</Label>
                <Select
                  value={subjectId}
                  onChange={(e) => {
                    setSubjectId(e.target.value);
                    setUnitId("");
                    setSelectedQuestionIds([]);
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
                <Label>Question Pattern</Label>
                <Select
                  value={pattern}
                  onChange={(e) =>
                    setPattern(
                      e.target.value as "unit_wise" | "whole_syllabus" | "mixed"
                    )
                  }
                >
                  <option value="mixed">Mixed Questions</option>
                  <option value="unit_wise">Unit-wise</option>
                  <option value="whole_syllabus">Whole Syllabus</option>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              {pattern === "unit_wise" && (
                <div className="space-y-1.5">
                  <Label>Syllabus Unit</Label>
                  <Select
                    value={unitId}
                    onChange={(e) => setUnitId(e.target.value)}
                  >
                    <option value="">Select Unit</option>
                    {subjectUnits.map((u) => (
                      <option key={u.id} value={u.id}>
                        Unit {u.unit_number}: {u.title}
                      </option>
                    ))}
                  </Select>
                </div>
              )}

              <div className="space-y-1.5">
                <Label>Difficulty</Label>
                <Select
                  value={difficulty}
                  onChange={(e) =>
                    setDifficulty(
                      e.target.value as "easy" | "medium" | "hard" | "mixed"
                    )
                  }
                >
                  <option value="mixed">Mixed</option>
                  <option value="easy">Easy</option>
                  <option value="medium">Medium</option>
                  <option value="hard">Hard</option>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label>Publishing Status</Label>
                <Select
                  value={status}
                  onChange={(e) =>
                    setStatus(
                      e.target.value as "published" | "scheduled" | "draft"
                    )
                  }
                >
                  <option value="published">Publish Immediately</option>
                  <option value="scheduled">Schedule Future</option>
                  <option value="draft">Save as Draft</option>
                </Select>
              </div>

              {status === "scheduled" && (
                <div className="space-y-1.5">
                  <Label>Publish Date & Time</Label>
                  <Input
                    type="datetime-local"
                    value={publishAt}
                    onChange={(e) => setPublishAt(e.target.value)}
                    required
                  />
                </div>
              )}

              <div className="space-y-1.5">
                <Label>Answer Lock (Hours)</Label>
                <Input
                  type="number"
                  min={0}
                  max={72}
                  value={releaseDelayHours}
                  onChange={(e) => setReleaseDelayHours(e.target.value)}
                />
              </div>
            </div>

            {/* Question Picker */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label>
                  Select Questions ({selectedQuestionIds.length} selected)
                </Label>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={selectFirstTen}
                >
                  Auto-select 10 Questions
                </Button>
              </div>

              <div className="max-h-64 overflow-y-auto rounded-xl border border-slate-200 divide-y divide-slate-100 bg-slate-50/50">
                {availableMcqs.length === 0 ? (
                  <p className="p-4 text-xs text-slate-500 text-center">
                    No approved MCQs available for this subject/unit yet.
                  </p>
                ) : (
                  availableMcqs.map((q) => {
                    const checked = selectedQuestionIds.includes(q.id);
                    return (
                      <label
                        key={q.id}
                        className="flex items-start gap-3 p-3 cursor-pointer hover:bg-white text-xs"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleQuestion(q.id)}
                          className="mt-0.5 h-4 w-4 rounded border-slate-300"
                        />
                        <div className="flex-1">
                          <MathText text={q.question_text} />
                        </div>
                        <Badge variant="outline">{q.difficulty}</Badge>
                      </label>
                    );
                  })
                )}
              </div>
            </div>

            <Button type="submit" disabled={creating}>
              {creating ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <CalendarCheck className="h-4 w-4" />
              )}
              Create Daily Challenge
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* Existing Challenges */}
      <Card>
        <CardHeader>
          <CardTitle>Daily Challenges ({challenges.length})</CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="py-8 text-center text-slate-500">Loading...</div>
          ) : challenges.length === 0 ? (
            <div className="py-8 text-center text-slate-500">
              No daily challenges created yet.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {challenges.map((ch) => (
                <div
                  key={ch.id}
                  className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <Badge
                        variant={
                          ch.subject?.slug === "physics" ? "physics" : "chemistry"
                        }
                      >
                        {ch.subject?.name}
                      </Badge>
                      <Badge
                        variant={
                          ch.status === "published"
                            ? "success"
                            : ch.status === "scheduled"
                            ? "secondary"
                            : "outline"
                        }
                      >
                        {ch.status}
                      </Badge>
                    </div>
                    <p className="font-semibold text-navy-900 text-sm">
                      {ch.title}
                    </p>
                    <p className="text-xs text-slate-500">
                      Publish: {formatDateTime(ch.publish_at)} • Answer Lock:{" "}
                      {ch.release_delay_hours}h • {ch.question_count} MCQs
                    </p>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="text-red-600 hover:bg-red-50"
                    onClick={() => handleDeleteChallenge(ch.id)}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Syllabus Unit Management */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <BookOpen className="h-5 w-5" />
            Manage Syllabus Units
          </CardTitle>
          <CardDescription>
            Add new units for Physics or Chemistry.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleAddUnit} className="flex flex-wrap gap-3 items-end">
            <div className="w-28 space-y-1">
              <Label>Unit #</Label>
              <Input
                type="number"
                min={1}
                value={newUnitNumber}
                onChange={(e) => setNewUnitNumber(e.target.value)}
                required
              />
            </div>
            <div className="flex-1 min-w-[200px] space-y-1">
              <Label>Unit Title</Label>
              <Input
                placeholder="e.g. Rotational Dynamics"
                value={newUnitTitle}
                onChange={(e) => setNewUnitTitle(e.target.value)}
                required
              />
            </div>
            <Button type="submit" variant="outline">
              <Plus className="h-4 w-4" />
              Add Unit
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
