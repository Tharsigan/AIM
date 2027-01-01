"use client";

import React, { useCallback, useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { BarChart3, RefreshCw } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ChartSkeleton, DashboardSkeleton } from "@/components/ui/skeleton";
import { useI18n } from "@/i18n/provider";

const AdminAnalyticsChart = dynamic(
  () =>
    import("@/components/admin/AdminAnalyticsChart").then(
      (m) => m.AdminAnalyticsChart
    ),
  { ssr: false, loading: () => <ChartSkeleton /> }
);

interface OverviewStats {
  totalStudents: number;
  physicsPdfs: number;
  chemistryPdfs: number;
  totalMcqs: number;
  approvedMcqs: number;
  publishedChallenges: number;
  upcomingChallenges: number;
}

export default function AdminAnalyticsPage() {
  const { dict } = useI18n();
  const [data, setData] = useState<OverviewStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadAnalytics = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const r = await fetch("/api/admin/overview", { cache: "no-store" });
      const d = await r.json();
      if (!r.ok || d.error) {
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
    void loadAnalytics();
  }, [loadAnalytics]);

  if (loading) {
    return <DashboardSkeleton />;
  }

  if (errorMsg) {
    return (
      <Card className="p-8 text-center space-y-3 max-w-lg mx-auto">
        <p className="font-semibold text-navy-900 dark:text-[#F1F5F9]">{dict.common.error}</p>
        <p className="text-sm text-slate-600 dark:text-[#A1AAB8]">{errorMsg}</p>
        <Button variant="outline" size="sm" onClick={() => void loadAnalytics()}>
          <RefreshCw className="h-4 w-4" />
          {dict.common.refresh}
        </Button>
      </Card>
    );
  }

  const contentChart = [
    { name: dict.admin.physicsPdfs, count: data?.physicsPdfs ?? 0 },
    { name: dict.admin.chemistryPdfs, count: data?.chemistryPdfs ?? 0 },
    { name: dict.admin.approvedMcqs, count: data?.approvedMcqs ?? 0 },
    { name: dict.admin.publishedChallenges, count: data?.publishedChallenges ?? 0 },
  ];

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold text-navy-900 dark:text-[#F1F5F9] tracking-tight">
          {dict.admin.analyticsTitle}
        </h1>
        <p className="text-slate-600 dark:text-[#A1AAB8] mt-1">
          {dict.admin.analyticsSubtitle}
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        <Card className="p-6">
          <p className="text-xs text-slate-500 dark:text-[#A1AAB8] uppercase font-semibold">
            {dict.admin.mcqApprovalRate}
          </p>
          <p className="text-3xl font-bold text-navy-900 dark:text-[#F1F5F9] mt-2">
            {data && data.totalMcqs > 0
              ? `${Math.round((data.approvedMcqs / data.totalMcqs) * 100)}%`
              : "0%"}
          </p>
          <p className="text-xs text-slate-500 dark:text-[#A1AAB8] mt-1">
            {data?.approvedMcqs ?? 0} / {data?.totalMcqs ?? 0} MCQ
          </p>
        </Card>

        <Card className="p-6">
          <p className="text-xs text-slate-500 dark:text-[#A1AAB8] uppercase font-semibold">
            {dict.admin.totalPdfLibrary}
          </p>
          <p className="text-3xl font-bold text-navy-900 dark:text-[#F1F5F9] mt-2">
            {(data?.physicsPdfs ?? 0) + (data?.chemistryPdfs ?? 0)}
          </p>
          <p className="text-xs text-slate-500 dark:text-[#A1AAB8] mt-1">
            {data?.physicsPdfs ?? 0} {dict.common.physics} • {data?.chemistryPdfs ?? 0}{" "}
            {dict.common.chemistry}
          </p>
        </Card>

        <Card className="p-6">
          <p className="text-xs text-slate-500 dark:text-[#A1AAB8] uppercase font-semibold">
            {dict.admin.activeScheduledChallenges}
          </p>
          <p className="text-3xl font-bold text-navy-900 dark:text-[#F1F5F9] mt-2">
            {(data?.publishedChallenges ?? 0) + (data?.upcomingChallenges ?? 0)}
          </p>
          <p className="text-xs text-slate-500 dark:text-[#A1AAB8] mt-1">
            {data?.publishedChallenges ?? 0} {dict.admin.statusPublished} •{" "}
            {data?.upcomingChallenges ?? 0} {dict.admin.statusScheduled}
          </p>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <BarChart3 className="h-5 w-5" />
            {dict.admin.resourceDistribution}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <AdminAnalyticsChart data={contentChart} />
        </CardContent>
      </Card>
    </div>
  );
}
