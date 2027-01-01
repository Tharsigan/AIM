"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Users,
  Atom,
  FlaskConical,
  Loader2,
  ArrowRight,
  RefreshCw,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/i18n/provider";
import { translateSubjectName } from "@/i18n/utils";
import { formatDateTime } from "@/lib/utils";

interface AdminOverview {
  totalStudents: number;
  physicsPdfs: number;
  chemistryPdfs: number;
  totalMcqs: number;
  approvedMcqs: number;
  publishedChallenges: number;
  upcomingChallenges: number;
  recentSubmissions: {
    id: string;
    submission_type: string;
    score_percentage: number;
    submitted_at: string;
    student?: { full_name: string; email: string };
    subject?: { name: string };
  }[];
}

export default function AdminOverviewPage() {
  const { dict } = useI18n();
  const [data, setData] = useState<AdminOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadOverview = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/admin/overview", { cache: "no-store" });
      const d = await res.json();
      if (!res.ok || d.error) {
        setErrorMsg(d.error || dict.common.networkError);
        return;
      }
      setData(d);
    } catch {
      setErrorMsg(dict.common.networkError);
    } finally {
      setLoading(false);
    }
  }, [dict.common.networkError]);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24 text-slate-500 gap-2">
        <Loader2 className="h-5 w-5 animate-spin" />
        <span>{dict.common.loading}</span>
      </div>
    );
  }

  if (errorMsg) {
    return (
      <Card className="p-8 text-center space-y-3 max-w-lg mx-auto">
        <p className="font-semibold text-navy-900 dark:text-[#F1F5F9]">{dict.common.error}</p>
        <p className="text-sm text-slate-600 dark:text-[#A1AAB8]">{errorMsg}</p>
        <Button variant="outline" size="sm" onClick={() => void loadOverview()}>
          <RefreshCw className="h-4 w-4" />
          {dict.common.refresh}
        </Button>
      </Card>
    );
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-navy-900 dark:text-[#F1F5F9] tracking-tight">
            {dict.admin.overviewTitle}
          </h1>
          <p className="text-slate-600 dark:text-[#A1AAB8] mt-1">
            {dict.admin.overviewSubtitle}
          </p>
        </div>
        <div className="flex gap-2">
          <Link href="/admin/pdfs">
            <Button size="sm">
              {dict.admin.uploadBtn}
              <ArrowRight className="h-4 w-4" />
            </Button>
          </Link>
        </div>
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
        <Card className="p-5 flex items-center gap-4">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-navy-100 text-navy-900 dark:bg-[#1D2330] dark:text-[#F1F5F9]">
            <Users className="h-6 w-6" />
          </div>
          <div>
            <p className="text-xs font-medium text-slate-500 dark:text-[#A1AAB8]">{dict.admin.totalStudents}</p>
            <p className="text-2xl font-bold text-navy-900 dark:text-[#F1F5F9]">
              {data?.totalStudents ?? 0}
            </p>
          </div>
        </Card>

        <Card className="p-5 flex items-center gap-4">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300">
            <Atom className="h-6 w-6" />
          </div>
          <div>
            <p className="text-xs font-medium text-slate-500 dark:text-[#A1AAB8]">{dict.admin.physicsPdfs}</p>
            <p className="text-2xl font-bold text-navy-900 dark:text-[#F1F5F9]">
              {data?.physicsPdfs ?? 0}
            </p>
          </div>
        </Card>

        <Card className="p-5 flex items-center gap-4">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-teal-50 text-teal-700 dark:bg-teal-950/60 dark:text-teal-300">
            <FlaskConical className="h-6 w-6" />
          </div>
          <div>
            <p className="text-xs font-medium text-slate-500 dark:text-[#A1AAB8]">{dict.admin.chemistryPdfs}</p>
            <p className="text-2xl font-bold text-navy-900 dark:text-[#F1F5F9]">
              {data?.chemistryPdfs ?? 0}
            </p>
          </div>
        </Card>
      </div>

      {/* Recent Student Activities */}
      <Card>
        <CardHeader>
          <CardTitle>{dict.admin.recentSubmissions}</CardTitle>
        </CardHeader>
        <CardContent>
          {!data?.recentSubmissions || data.recentSubmissions.length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-[#A1AAB8] py-6 text-center">
              {dict.common.noData}
            </p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-[#293140]">
              {data.recentSubmissions.map((sub) => (
                <div
                  key={sub.id}
                  className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                >
                  <div>
                    <p className="text-sm font-medium text-navy-900 dark:text-[#F1F5F9]">
                      {sub.student?.full_name || sub.student?.email || "Student"}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-[#A1AAB8]">
                      {translateSubjectName(sub.subject?.name, dict)} •{" "}
                      {dict.nav.dailyMcq} • {formatDateTime(sub.submitted_at)}
                    </p>
                  </div>
                  <Badge variant="secondary">{sub.score_percentage}%</Badge>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
