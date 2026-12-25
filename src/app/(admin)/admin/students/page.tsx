"use client";

import React, { useEffect, useState, useCallback } from "react";
import { Users, Loader2, Search, ShieldAlert, CheckCircle2 } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/components/ui/toast";
import { useI18n } from "@/i18n/provider";
import { formatDate } from "@/lib/utils";

interface StudentRow {
  id: string;
  email: string;
  full_name: string;
  status: "active" | "suspended";
  school: string | null;
  exam_year: number | null;
  created_at: string;
  quizzes_completed: number;
  pdf_papers_completed: number;
  average_score: number;
}

export default function AdminStudentsPage() {
  const { toast } = useToast();
  const { dict } = useI18n();
  const [students, setStudents] = useState<StudentRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");

  const loadStudents = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/students");
      const data = await res.json();
      setStudents(data.students || []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadStudents();
  }, [loadStudents]);

  const toggleStatus = async (st: StudentRow) => {
    const nextStatus = st.status === "active" ? "suspended" : "active";
    const res = await fetch(`/api/admin/students/${st.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: nextStatus }),
    });
    if (res.ok) {
      toast({
        title: `Student ${nextStatus}`,
        message: `${st.email} is now ${nextStatus}.`,
        type: "success",
      });
      await loadStudents();
    }
  };

  const filtered = students.filter((s) => {
    const q = search.trim().toLowerCase();
    return (
      !q ||
      s.email.toLowerCase().includes(q) ||
      (s.full_name || "").toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-navy-900 dark:text-[#F1F5F9] tracking-tight">
          {dict.admin.studentsTitle}
        </h1>
        <p className="text-slate-600 dark:text-[#A1AAB8] mt-1">
          {dict.admin.studentsSubtitle}
        </p>
      </div>

      <div className="relative max-w-md">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
        <Input
          placeholder={`${dict.common.search}...`}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="pl-9"
        />
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Users className="h-5 w-5" />
            {dict.admin.totalStudents} ({filtered.length})
          </CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex items-center justify-center py-12 text-slate-500 gap-2">
              <Loader2 className="h-5 w-5 animate-spin" />
              <span>{dict.common.loading}</span>
            </div>
          ) : filtered.length === 0 ? (
            <p className="text-sm text-slate-500 py-8 text-center">
              {dict.common.noData}
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="text-xs uppercase text-slate-500 dark:text-[#A1AAB8] border-b border-slate-200 dark:border-[#293140]">
                  <tr>
                    <th className="py-3 px-3">{dict.studentDashboard.fullName}</th>
                    <th className="py-3 px-3">{dict.common.date}</th>
                    <th className="py-3 px-3">MCQ</th>
                    <th className="py-3 px-3">PDF</th>
                    <th className="py-3 px-3">{dict.common.average}</th>
                    <th className="py-3 px-3">{dict.common.status}</th>
                    <th className="py-3 px-3 text-right">{dict.common.actions}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-[#293140]">
                  {filtered.map((st) => (
                    <tr key={st.id} className="hover:bg-slate-50/70 dark:hover:bg-[#1D2330]/50">
                      <td className="py-3 px-3">
                        <p className="font-semibold text-navy-900 dark:text-[#F1F5F9]">
                          {st.full_name || "Unnamed Student"}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-[#A1AAB8]">{st.email}</p>
                      </td>
                      <td className="py-3 px-3 text-xs text-slate-600 dark:text-[#A1AAB8]">
                        {formatDate(st.created_at)}
                      </td>
                      <td className="py-3 px-3 font-medium">
                        {st.quizzes_completed}
                      </td>
                      <td className="py-3 px-3 font-medium">
                        {st.pdf_papers_completed}
                      </td>
                      <td className="py-3 px-3 font-semibold text-navy-900 dark:text-[#F1F5F9]">
                        {st.average_score}%
                      </td>
                      <td className="py-3 px-3">
                        <Badge
                          variant={
                            st.status === "active" ? "success" : "destructive"
                          }
                        >
                          {st.status}
                        </Badge>
                      </td>
                      <td className="py-3 px-3 text-right">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => toggleStatus(st)}
                        >
                          {st.status === "active" ? (
                            <>
                              <ShieldAlert className="h-3.5 w-3.5 text-red-600" />
                              Suspend
                            </>
                          ) : (
                            <>
                              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                              Activate
                            </>
                          )}
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
