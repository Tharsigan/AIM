"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Check,
  Loader2,
  X,
  ClipboardList,
  Search,
  Eye,
  Atom,
  FlaskConical,
} from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Dialog } from "@/components/ui/dialog";
import { useToast } from "@/components/ui/toast";
import { useI18n } from "@/i18n/provider";
import { translateSubjectName } from "@/i18n/utils";

interface PracticeRequest {
  id: string;
  status: "pending" | "approved" | "rejected";
  reason?: string | null;
  admin_note?: string;
  requested_at: string;
  reviewed_at?: string | null;
  student_id: string;
  student?: {
    id: string;
    full_name: string;
    email: string;
    school?: string | null;
  } | null;
  subject?: { id: string; name: string; slug: string } | null;
  unit?: { id: string; unit_number: number; title: string } | null;
}

type StatusFilter = "all" | "pending" | "approved" | "rejected";
type SubjectFilter = "all" | "physics" | "chemistry";
const RESPONSE_WINDOW_MS = 72 * 60 * 60 * 1000;

function formatColomboDateTime(value: string | number) {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en-LK", {
    timeZone: "Asia/Colombo",
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  }).format(date);
}

function formatElapsedDuration(milliseconds: number) {
  const totalMinutes = Math.floor(milliseconds / 60_000);
  const days = Math.floor(totalMinutes / (24 * 60));
  const hours = Math.floor((totalMinutes % (24 * 60)) / 60);
  const minutes = totalMinutes % 60;
  if (days) return `${days}d ${hours}h`;
  if (hours) return `${hours}h ${minutes}m`;
  return `${minutes}m`;
}

function getRequestAge(requestedAt: string, now: number) {
  const requestedMs = new Date(requestedAt).getTime();
  return Number.isFinite(requestedMs)
    ? Math.max(0, now - requestedMs)
    : null;
}

function statusBadge(status: PracticeRequest["status"]) {
  if (status === "pending") {
    return (
      <Badge
        variant="outline"
        className="border-amber-400 text-amber-700 dark:text-amber-300"
      >
        Pending
      </Badge>
    );
  }
  if (status === "approved") {
    return <Badge className="bg-emerald-600 text-white">Approved</Badge>;
  }
  return (
    <Badge variant="outline" className="border-red-300 text-red-700 dark:text-red-300">
      Rejected
    </Badge>
  );
}

export default function AdminPracticeRequestsPage() {
  const { toast } = useToast();
  const { dict, t } = useI18n();
  const [requests, setRequests] = useState<PracticeRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [actingId, setActingId] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("pending");
  const [subjectFilter, setSubjectFilter] = useState<SubjectFilter>("all");
  const [search, setSearch] = useState("");
  const [detail, setDetail] = useState<PracticeRequest | null>(null);
  const [now, setNow] = useState<number | null>(null);
  const [confirm, setConfirm] = useState<{
    request: PracticeRequest;
    action: "approved" | "rejected";
  } | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/practice-requests", {
        cache: "no-store",
      });
      const data = await res.json();
      if (!res.ok) {
        toast({
          title: "Error",
          message: data.error || "Failed to load requests.",
          type: "error",
        });
        return;
      }
      setRequests(data.requests || []);
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    const updateNow = () => setNow(Date.now());
    updateNow();
    const timer = window.setInterval(updateNow, 60_000);
    return () => window.clearInterval(timer);
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return requests.filter((r) => {
      if (statusFilter !== "all" && r.status !== statusFilter) return false;
      if (
        subjectFilter !== "all" &&
        (r.subject?.slug || "").toLowerCase() !== subjectFilter
      ) {
        return false;
      }
      if (!q) return true;
      const name = (r.student?.full_name || "").toLowerCase();
      const email = (r.student?.email || "").toLowerCase();
      const id = (r.student?.id || r.student_id || "").toLowerCase();
      const unit = (r.unit?.title || "").toLowerCase();
      return (
        name.includes(q) ||
        email.includes(q) ||
        id.includes(q) ||
        unit.includes(q)
      );
    });
  }, [requests, statusFilter, subjectFilter, search]);

  const counts = useMemo(() => {
    const c = { all: requests.length, pending: 0, approved: 0, rejected: 0 };
    for (const r of requests) c[r.status] += 1;
    return c;
  }, [requests]);

  const review = async (
    requestId: string,
    status: "approved" | "rejected"
  ) => {
    setActingId(requestId);
    try {
      const res = await fetch("/api/admin/practice-requests", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ requestId, status }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast({ title: dict.common.error, message: data.error, type: "error" });
        return;
      }
      toast({
        title:
          status === "approved"
            ? dict.admin.practiceReqFilterApproved
            : dict.admin.practiceReqFilterRejected,
        message: data.message,
        type: "success",
      });
      setConfirm(null);
      setDetail(null);
      await load();
    } finally {
      setActingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-navy-900 dark:text-[#F1F5F9]">
          {dict.admin.practiceReqTitle}
        </h1>
        <p className="text-sm text-slate-600 dark:text-[#A1AAB8] mt-1">
          {dict.admin.practiceReqSubtitle}
        </p>
      </div>

      {/* Filters */}
      <Card className="p-3 sm:p-4 space-y-3">
        <div className="flex flex-col lg:flex-row gap-3 lg:items-center lg:justify-between">
          <div className="flex flex-wrap gap-2">
            {(
              [
                ["all", dict.admin.practiceReqFilterAll],
                ["pending", dict.admin.practiceReqFilterPending],
                ["approved", dict.admin.practiceReqFilterApproved],
                ["rejected", dict.admin.practiceReqFilterRejected],
              ] as const
            ).map(([key, label]) => (
              <Button
                key={key}
                size="sm"
                variant={statusFilter === key ? "default" : "outline"}
                onClick={() => setStatusFilter(key)}
              >
                {label} ({counts[key]})
              </Button>
            ))}
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              variant={subjectFilter === "all" ? "default" : "outline"}
              onClick={() => setSubjectFilter("all")}
            >
              {dict.common.allSubjects}
            </Button>
            <Button
              size="sm"
              variant={subjectFilter === "physics" ? "default" : "outline"}
              onClick={() => setSubjectFilter("physics")}
            >
              <Atom className="h-3.5 w-3.5" />
              {dict.common.physics}
            </Button>
            <Button
              size="sm"
              variant={subjectFilter === "chemistry" ? "default" : "outline"}
              onClick={() => setSubjectFilter("chemistry")}
            >
              <FlaskConical className="h-3.5 w-3.5" />
              {dict.common.chemistry}
            </Button>
          </div>
        </div>
        <div className="relative">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <Input
            className="pl-9"
            placeholder={`${dict.common.search}...`}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </Card>

      {loading ? (
        <div className="flex items-center gap-2 text-slate-500 py-12 justify-center">
          <Loader2 className="h-5 w-5 animate-spin" />
          {dict.common.loading}
        </div>
      ) : filtered.length === 0 ? (
        <Card className="p-10 text-center text-slate-500">
          <ClipboardList className="h-8 w-8 mx-auto mb-2 opacity-50" />
          {dict.admin.practiceReqEmpty}
        </Card>
      ) : (
        <>
          <div className="md:hidden space-y-3">
            {filtered.map((r) => {
              const ageMs =
                r.status === "pending" && now !== null
                  ? getRequestAge(r.requested_at, now)
                  : null;
              const overdue = ageMs !== null && ageMs > RESPONSE_WINDOW_MS;
              return (
                <Card key={r.id} className="p-4 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-semibold text-navy-900 dark:text-[#F1F5F9] truncate">
                        {r.student?.full_name || "Student"}
                      </p>
                      <p className="text-xs text-slate-500 truncate">
                        {r.student?.email}
                      </p>
                    </div>
                    {statusBadge(r.status)}
                  </div>
                  <div className="rounded-lg bg-slate-50 dark:bg-[#11141B] p-2.5 text-xs space-y-1">
                    <p className="font-medium text-navy-900 dark:text-[#F1F5F9]">
                      {r.subject?.name ? translateSubjectName(r.subject.name, dict) : "—"} ·{" "}
                      {dict.common.unit}{" "}
                      {r.unit?.unit_number != null
                        ? String(r.unit.unit_number).padStart(2, "0")
                        : "—"}
                    </p>
                    <p className="text-slate-600 dark:text-[#A1AAB8] line-clamp-2">
                      {r.reason ||
                        (r.admin_note?.startsWith("Student reason:")
                          ? r.admin_note.replace(/^Student reason:\s*/, "")
                          : dict.admin.practiceReqNoReason)}
                    </p>
                    <p className="text-slate-500">
                      {formatColomboDateTime(r.requested_at)}
                    </p>
                    {overdue && (
                      <Badge className="bg-red-600 text-white">
                        {dict.admin.practiceReqOverdue}
                      </Badge>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      className="flex-1"
                      onClick={() => setDetail(r)}
                    >
                      <Eye className="h-3.5 w-3.5" />
                      {dict.common.view}
                    </Button>
                    {r.status === "pending" && (
                      <>
                        <Button
                          size="sm"
                          className="flex-1"
                          disabled={actingId === r.id}
                          onClick={() =>
                            setConfirm({ request: r, action: "approved" })
                          }
                        >
                          <Check className="h-3.5 w-3.5" />
                          {dict.admin.practiceReqApprove}
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          className="flex-1"
                          disabled={actingId === r.id}
                          onClick={() =>
                            setConfirm({ request: r, action: "rejected" })
                          }
                        >
                          <X className="h-3.5 w-3.5" />
                          {dict.admin.practiceReqReject}
                        </Button>
                      </>
                    )}
                  </div>
                </Card>
              );
            })}
          </div>
          <div className="hidden md:block overflow-x-auto rounded-xl border border-slate-200 dark:border-[#293140]">
            <table className="w-full min-w-[800px] text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-500 dark:bg-[#11141B] dark:text-[#A1AAB8]">
              <tr>
                <th className="px-3 py-3 font-semibold">{dict.admin.practiceReqColStudent}</th>
                <th className="px-3 py-3 font-semibold">{dict.admin.practiceReqColSubjectUnit}</th>
                <th className="px-3 py-3 font-semibold">{dict.admin.practiceReqColReason}</th>
                <th className="px-3 py-3 font-semibold">{dict.admin.practiceReqColRequested}</th>
                <th className="px-3 py-3 font-semibold">{dict.admin.practiceReqColStatus}</th>
                <th className="px-3 py-3 font-semibold text-right">{dict.admin.practiceReqColActions}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-[#293140]">
              {filtered.map((r) => {
                const ageMs =
                  r.status === "pending" && now !== null
                    ? getRequestAge(r.requested_at, now)
                    : null;
                const deadline =
                  ageMs !== null
                    ? new Date(
                        new Date(r.requested_at).getTime() + RESPONSE_WINDOW_MS
                      )
                    : null;
                const overdue = ageMs !== null && ageMs > RESPONSE_WINDOW_MS;
                return (
                <tr
                  key={r.id}
                  className="bg-white dark:bg-[#171B24] hover:bg-slate-50/80 dark:hover:bg-[#1D2330]"
                >
                  <td className="px-3 py-3 align-top">
                    <p className="font-semibold text-navy-900 dark:text-[#F1F5F9]">
                      {r.student?.full_name || "Student"}
                    </p>
                    <p className="text-xs text-slate-500 truncate max-w-[180px]">
                      {r.student?.email}
                    </p>
                    <p className="text-[10px] text-slate-400 font-mono mt-0.5">
                      {(r.student?.id || r.student_id || "").slice(0, 8)}…
                    </p>
                  </td>
                  <td className="px-3 py-3 align-top">
                    <p className="font-medium text-navy-900 dark:text-[#F1F5F9]">
                      {r.subject?.name ? translateSubjectName(r.subject.name, dict) : "—"}
                    </p>
                    <p className="text-xs text-slate-600 dark:text-[#A1AAB8]">
                      {dict.common.unit}{" "}
                      {r.unit?.unit_number != null
                        ? String(r.unit.unit_number).padStart(2, "0")
                        : "—"}
                      {r.unit?.title ? ` — ${r.unit.title}` : ""}
                    </p>
                  </td>
                  <td className="px-3 py-3 align-top max-w-[220px]">
                    <p className="text-xs text-slate-600 dark:text-[#A1AAB8] line-clamp-3">
                      {r.reason ||
                        (r.admin_note?.startsWith("Student reason:")
                          ? r.admin_note.replace(/^Student reason:\s*/, "")
                          : "—")}
                    </p>
                  </td>
                  <td className="px-3 py-3 align-top text-xs text-slate-500">
                    <div className="space-y-1 whitespace-nowrap">
                      <p>{formatColomboDateTime(r.requested_at)}</p>
                      {ageMs !== null && deadline && (
                        <>
                          <p className="text-slate-600 dark:text-[#A1AAB8]">
                            {t("admin.practiceReqPendingAge", {
                              duration: formatElapsedDuration(ageMs),
                            })}
                          </p>
                          <p>
                            {t("admin.practiceReqDeadline", {
                              date: formatColomboDateTime(deadline.getTime()),
                            })}
                          </p>
                          {overdue && (
                            <Badge className="bg-red-600 text-white">
                              {dict.admin.practiceReqOverdue}
                            </Badge>
                          )}
                        </>
                      )}
                    </div>
                  </td>
                  <td className="px-3 py-3 align-top">{statusBadge(r.status)}</td>
                  <td className="px-3 py-3 align-top">
                    <div className="flex flex-wrap gap-1.5 justify-end">
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-8"
                        onClick={() => setDetail(r)}
                      >
                        <Eye className="h-3.5 w-3.5" />
                        {dict.common.view}
                      </Button>
                      {r.status === "pending" && (
                        <>
                          <Button
                            size="sm"
                            className="h-8"
                            disabled={actingId === r.id}
                            onClick={() =>
                              setConfirm({ request: r, action: "approved" })
                            }
                          >
                            <Check className="h-3.5 w-3.5" />
                            {dict.admin.practiceReqApprove}
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-8"
                            disabled={actingId === r.id}
                            onClick={() =>
                              setConfirm({ request: r, action: "rejected" })
                            }
                          >
                            <X className="h-3.5 w-3.5" />
                            {dict.admin.practiceReqReject}
                          </Button>
                        </>
                      )}
                    </div>
                  </td>
                </tr>
                );
              })}
            </tbody>
          </table>
          </div>
        </>
      )}

      {/* Detail dialog */}
      <Dialog
        open={Boolean(detail)}
        onClose={() => setDetail(null)}
        title={dict.admin.practiceReqDetailTitle}
        maxWidth="max-w-lg"
      >
        {detail && (
          <div className="space-y-3 text-sm">
            <div className="flex items-center gap-2">
              {statusBadge(detail.status)}
              <span className="text-xs text-slate-500">
                {formatColomboDateTime(detail.requested_at)} · {dict.common.slTime}
              </span>
            </div>
            {detail.status === "pending" && now !== null && (
              <div className="rounded-lg border border-slate-200 dark:border-[#293140] p-3 text-xs">
                {(() => {
                  const ageMs = getRequestAge(detail.requested_at, now);
                  if (ageMs === null) return null;
                  const deadline = new Date(
                    new Date(detail.requested_at).getTime() +
                      RESPONSE_WINDOW_MS
                  );
                  const overdue = ageMs > RESPONSE_WINDOW_MS;
                  return (
                    <div className="space-y-1">
                      <p>
                        {t("admin.practiceReqPendingAge", {
                          duration: formatElapsedDuration(ageMs),
                        })}
                      </p>
                      <p>
                        {t("admin.practiceReqDeadline", {
                          date: formatColomboDateTime(deadline.getTime()),
                        })}
                      </p>
                      {overdue && (
                        <Badge className="bg-red-600 text-white">
                          {dict.admin.practiceReqOverdue}
                        </Badge>
                      )}
                    </div>
                  );
                })()}
              </div>
            )}
            <div className="rounded-xl border border-slate-200 dark:border-[#293140] p-3 space-y-1.5">
              <p>
                <span className="text-slate-500">{dict.admin.practiceReqColStudent}:</span>{" "}
                <strong>{detail.student?.full_name}</strong>
              </p>
              <p>
                <span className="text-slate-500">{dict.studentDashboard.email}:</span>{" "}
                {detail.student?.email}
              </p>
              <p>
                <span className="text-slate-500">ID:</span>{" "}
                <span className="font-mono text-xs">
                  {detail.student?.id || detail.student_id}
                </span>
              </p>
              <p>
                <span className="text-slate-500">{dict.admin.selectSubject}:</span>{" "}
                {detail.subject?.name
                  ? translateSubjectName(detail.subject.name, dict)
                  : "—"}
              </p>
              <p>
                <span className="text-slate-500">{dict.common.unit}:</span>{" "}
                {dict.common.unit}{" "}
                {detail.unit?.unit_number != null
                  ? String(detail.unit.unit_number).padStart(2, "0")
                  : "—"}
                {detail.unit?.title ? ` — ${detail.unit.title}` : ""}
              </p>
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">
                {dict.admin.practiceReqColReason}
              </p>
              <p className="rounded-xl bg-slate-50 dark:bg-[#11141B] border border-slate-200 dark:border-[#293140] p-3 text-slate-700 dark:text-[#A1AAB8]">
                {detail.reason ||
                  (detail.admin_note?.startsWith("Student reason:")
                    ? detail.admin_note.replace(/^Student reason:\s*/, "")
                    : dict.admin.practiceReqNoReason)}
              </p>
            </div>
            {detail.status === "pending" && (
              <div className="flex justify-end gap-2 pt-1">
                <Button
                  variant="outline"
                  onClick={() =>
                    setConfirm({ request: detail, action: "rejected" })
                  }
                >
                  {dict.admin.practiceReqReject}
                </Button>
                <Button
                  onClick={() =>
                    setConfirm({ request: detail, action: "approved" })
                  }
                >
                  {dict.admin.practiceReqApproveBtn}
                </Button>
              </div>
            )}
          </div>
        )}
      </Dialog>

      {/* Confirm approve/reject */}
      <Dialog
        open={Boolean(confirm)}
        onClose={() => setConfirm(null)}
        title={
          confirm?.action === "approved"
            ? dict.admin.practiceReqApproveTitle
            : dict.admin.practiceReqRejectTitle
        }
        description={
          confirm?.action === "approved"
            ? dict.admin.practiceReqApproveDesc
            : dict.admin.practiceReqRejectDesc
        }
      >
        {confirm && (
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setConfirm(null)}>
              {dict.common.cancel}
            </Button>
            <Button
              disabled={actingId === confirm.request.id}
              className={
                confirm.action === "rejected"
                  ? "bg-red-600 hover:bg-red-700 text-white"
                  : undefined
              }
              onClick={() => review(confirm.request.id, confirm.action)}
            >
              {actingId === confirm.request.id ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : confirm.action === "approved" ? (
                <Check className="h-4 w-4" />
              ) : (
                <X className="h-4 w-4" />
              )}
              {confirm.action === "approved" ? "Confirm approve" : "Confirm reject"}
            </Button>
          </div>
        )}
      </Dialog>
    </div>
  );
}
