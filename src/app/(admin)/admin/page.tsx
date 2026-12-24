"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Users,
  FileText,
  ListChecks,
  CalendarCheck,
  CalendarClock,
  Atom,
  FlaskConical,
  Loader2,
  ArrowRight,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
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
  const [data, setData] = useState<AdminOverview | null>(null);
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
        <span>Loading admin overview...</span>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-navy-900 tracking-tight">
            Admin Overview
          </h1>
          <p className="text-slate-600 mt-1">
            Manage A/L Physics & Chemistry PDFs, AI MCQ extraction, daily
            challenges, and students.
          </p>
        </div>
        <div className="flex gap-2">
          <Link href="/admin/pdfs">
            <Button size="sm">
              Upload PDF
              <ArrowRight className="h-4 w-4" />
            </Button>
          </Link>
        </div>
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
        <Card className="p-5 flex items-center gap-4">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-navy-100 text-navy-900">
            <Users className="h-6 w-6" />
          </div>
          <div>
            <p className="text-xs font-medium text-slate-500">Registered Students</p>
            <p className="text-2xl font-bold text-navy-900">
              {data?.totalStudents ?? 0}
            </p>
          </div>
        </Card>

        <Card className="p-5 flex items-center gap-4">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
            <Atom className="h-6 w-6" />
          </div>
          <div>
            <p className="text-xs font-medium text-slate-500">Physics PDFs</p>
            <p className="text-2xl font-bold text-navy-900">
              {data?.physicsPdfs ?? 0}
            </p>
          </div>
        </Card>

        <Card className="p-5 flex items-center gap-4">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
            <FlaskConical className="h-6 w-6" />
          </div>
          <div>
            <p className="text-xs font-medium text-slate-500">Chemistry PDFs</p>
            <p className="text-2xl font-bold text-navy-900">
              {data?.chemistryPdfs ?? 0}
            </p>
          </div>
        </Card>

        <Card className="p-5 flex items-center gap-4">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
            <ListChecks className="h-6 w-6" />
          </div>
          <div>
            <p className="text-xs font-medium text-slate-500">
              Total MCQs (Approved)
            </p>
            <p className="text-2xl font-bold text-navy-900">
              {data?.totalMcqs ?? 0}{" "}
              <span className="text-sm font-normal text-slate-500">
                ({data?.approvedMcqs ?? 0} approved)
              </span>
            </p>
          </div>
        </Card>

        <Card className="p-5 flex items-center gap-4">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-navy-100 text-navy-900">
            <CalendarCheck className="h-6 w-6" />
          </div>
          <div>
            <p className="text-xs font-medium text-slate-500">Published Challenges</p>
            <p className="text-2xl font-bold text-navy-900">
              {data?.publishedChallenges ?? 0}
            </p>
          </div>
        </Card>

        <Card className="p-5 flex items-center gap-4">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-amber-50 text-amber-700">
            <CalendarClock className="h-6 w-6" />
          </div>
          <div>
            <p className="text-xs font-medium text-slate-500">Upcoming Challenges</p>
            <p className="text-2xl font-bold text-navy-900">
              {data?.upcomingChallenges ?? 0}
            </p>
          </div>
        </Card>
      </div>

      {/* Recent Student Activities */}
      <Card>
        <CardHeader>
          <CardTitle>Recent Student Activities</CardTitle>
        </CardHeader>
        <CardContent>
          {!data?.recentSubmissions || data.recentSubmissions.length === 0 ? (
            <p className="text-sm text-slate-500 py-6 text-center">
              No student quiz submissions yet.
            </p>
          ) : (
            <div className="divide-y divide-slate-100">
              {data.recentSubmissions.map((sub) => (
                <div
                  key={sub.id}
                  className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                >
                  <div>
                    <p className="text-sm font-medium text-navy-900">
                      {sub.student?.full_name || sub.student?.email || "Student"}
                    </p>
                    <p className="text-xs text-slate-500">
                      {sub.subject?.name} •{" "}
                      {sub.submission_type === "daily_challenge"
                        ? "Daily Challenge"
                        : "Practice Quiz"}{" "}
                      • {formatDateTime(sub.submitted_at)}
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
