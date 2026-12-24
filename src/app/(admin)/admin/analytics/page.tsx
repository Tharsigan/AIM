"use client";

import React, { useEffect, useState } from "react";
import { BarChart3, Loader2 } from "lucide-react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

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
  const [data, setData] = useState<OverviewStats | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/admin/overview")
      .then((r) => r.json())
      .then((d) => setData(d))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24 text-slate-500 gap-2">
        <Loader2 className="h-5 w-5 animate-spin" />
        <span>Loading analytics...</span>
      </div>
    );
  }

  const contentChart = [
    { name: "Physics PDFs", count: data?.physicsPdfs ?? 0 },
    { name: "Chemistry PDFs", count: data?.chemistryPdfs ?? 0 },
    { name: "Approved MCQs", count: data?.approvedMcqs ?? 0 },
    { name: "Published Quizzes", count: data?.publishedChallenges ?? 0 },
  ];

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold text-navy-900 tracking-tight">
          Platform Analytics
        </h1>
        <p className="text-slate-600 mt-1">
          Content pipeline, MCQ approval rate, and challenge coverage.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        <Card className="p-6">
          <p className="text-xs text-slate-500 uppercase font-semibold">
            MCQ Approval Rate
          </p>
          <p className="text-3xl font-bold text-navy-900 mt-2">
            {data && data.totalMcqs > 0
              ? `${Math.round((data.approvedMcqs / data.totalMcqs) * 100)}%`
              : "0%"}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            {data?.approvedMcqs ?? 0} of {data?.totalMcqs ?? 0} extracted MCQs approved
          </p>
        </Card>

        <Card className="p-6">
          <p className="text-xs text-slate-500 uppercase font-semibold">
            Total PDF Library
          </p>
          <p className="text-3xl font-bold text-navy-900 mt-2">
            {(data?.physicsPdfs ?? 0) + (data?.chemistryPdfs ?? 0)}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            {data?.physicsPdfs ?? 0} Physics • {data?.chemistryPdfs ?? 0} Chemistry
          </p>
        </Card>

        <Card className="p-6">
          <p className="text-xs text-slate-500 uppercase font-semibold">
            Active & Scheduled Challenges
          </p>
          <p className="text-3xl font-bold text-navy-900 mt-2">
            {(data?.publishedChallenges ?? 0) + (data?.upcomingChallenges ?? 0)}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            {data?.publishedChallenges ?? 0} live • {data?.upcomingChallenges ?? 0}{" "}
            upcoming
          </p>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <BarChart3 className="h-5 w-5" />
            Resource Distribution
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={contentChart}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="name" tick={{ fontSize: 12, fill: "#64748b" }} />
                <YAxis tick={{ fontSize: 12, fill: "#64748b" }} />
                <Tooltip />
                <Bar dataKey="count" fill="#0B1F3A" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
