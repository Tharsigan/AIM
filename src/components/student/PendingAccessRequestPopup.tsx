"use client";

import React, { useEffect, useMemo, useState } from "react";
import { AlertTriangle, MessageCircle, X } from "lucide-react";
import { Dialog } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { formatDateTime } from "@/lib/utils";
import { useI18n } from "@/i18n/provider";
import { translateSubjectName } from "@/i18n/utils";

const WHATSAPP_NUMBER = "94753605704";

interface OverdueRequest {
  id: string;
  requested_at: string;
  subject?: { name: string; slug: string } | null;
  unit?: { unit_number: number; title: string } | null;
}

interface StudentInfo {
  id: string;
  full_name: string | null;
  email: string;
}

/**
 * Shows once per overdue pending access request (session dismissible).
 * Only for the authenticated student who owns the request.
 */
export function PendingAccessRequestPopup() {
  const { dict, t, locale } = useI18n();
  const [items, setItems] = useState<OverdueRequest[]>([]);
  const [student, setStudent] = useState<StudentInfo | null>(null);
  const [index, setIndex] = useState(0);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    let active = true;
    fetch("/api/student/pending-access-requests", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!active || !data?.overdue?.length) return;
        setItems(data.overdue);
        setStudent(data.student || null);
        setIndex(0);
        setOpen(true);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const current = items[index] || null;

  const unitLabel = useMemo(() => {
    if (!current?.unit) return dict.common.unit;
    return `${dict.common.unit} ${String(current.unit.unit_number).padStart(2, "0")} — ${current.unit.title}`;
  }, [current, dict.common.unit]);

  const subjectLabel = current?.subject?.name
    ? translateSubjectName(current.subject.name, dict)
    : dict.common.allSubjects;

  const whatsappUrl = useMemo(() => {
    if (!current) return `https://wa.me/${WHATSAPP_NUMBER}`;
    const name = student?.full_name || "Student";
    const id = student?.id ? student.id.slice(0, 8) : "N/A";
    const date = current.requested_at
      ? formatDateTime(current.requested_at)
      : "";
    const text =
      locale === "ta"
        ? `வணக்கம் AIM நிர்வாகி, ${subjectLabel} பாடத்தின் ${unitLabel} அலகிற்கான அணுகல் கோரிக்கையை 3 நாட்களுக்கு முன்னர் (${date}) சமர்ப்பித்தேன். எனது கோரிக்கை இன்னும் நிலுவையில் உள்ளது. மாணவர்: ${name} (ID: ${id}). தயவுசெய்து எனது கோரிக்கையைப் பரிசீலிக்க முடியுமா?`
        : `Hello AIM Admin, I submitted an access request for ${unitLabel} in ${subjectLabel} more than 3 days ago (submitted ${date}). My request is still pending. Student: ${name} (ID: ${id}). Could you please check my request?`;
    return `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(text)}`;
  }, [current, student, unitLabel, subjectLabel, locale]);

  const dismiss = async () => {
    if (!current) {
      setOpen(false);
      return;
    }
    try {
      await fetch("/api/student/pending-access-requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ requestId: current.id }),
      });
    } catch {
      // ignore
    }
    const next = index + 1;
    if (next < items.length) {
      setIndex(next);
    } else {
      setOpen(false);
    }
  };

  if (!current) return null;

  return (
    <Dialog
      open={open}
      onClose={dismiss}
      title={dict.studentDashboard.pendingReqTitle}
      description={t("studentDashboard.pendingReqDesc", { unit: unitLabel })}
      maxWidth="max-w-md"
    >
      <div className="space-y-4">
        <div className="flex gap-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-950 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-100">
          <AlertTriangle className="h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400" />
          <p>
            {t("studentDashboard.pendingReqBody", {
              unit: unitLabel,
              subject: subjectLabel,
            })}
            {items.length > 1 ? (
              <span className="block mt-1 text-xs opacity-80">
                {t("studentDashboard.pendingReqCount", {
                  current: index + 1,
                  total: items.length,
                })}
              </span>
            ) : null}
          </p>
        </div>

        <p className="text-xs text-slate-500 dark:text-[#A1AAB8]">
          {t("studentDashboard.pendingReqSubmitted", {
            date: formatDateTime(current.requested_at),
          })}
        </p>

        <a
          href={whatsappUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#25D366] px-4 py-3 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#1ebe57]"
        >
          <MessageCircle className="h-5 w-5 shrink-0" />
          <span>{dict.studentDashboard.pendingReqContactWhatsapp}</span>
        </a>

        <div className="flex justify-end">
          <Button type="button" variant="outline" onClick={dismiss}>
            <X className="h-4 w-4" />
            {dict.common.close}
          </Button>
        </div>
      </div>
    </Dialog>
  );
}
