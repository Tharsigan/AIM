"use client";

import React, { useEffect, useMemo, useState } from "react";
import { AlertTriangle, MessageCircle, X } from "lucide-react";
import { Dialog } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { formatDateTime } from "@/lib/utils";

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
    if (!current?.unit) return "this unit";
    return `Unit ${String(current.unit.unit_number).padStart(2, "0")} — ${current.unit.title}`;
  }, [current]);

  const subjectLabel = current?.subject?.name || "your subject";

  const whatsappUrl = useMemo(() => {
    if (!current) return `https://wa.me/${WHATSAPP_NUMBER}`;
    const name = student?.full_name || "Student";
    const id = student?.id ? student.id.slice(0, 8) : "N/A";
    const date = current.requested_at
      ? formatDateTime(current.requested_at)
      : "recently";
    const text = `Hello AIM Admin, I submitted an access request for ${unitLabel} in ${subjectLabel} more than 3 days ago (submitted ${date}). My request is still pending. Student: ${name} (ID: ${id}). Could you please check my request?`;
    return `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(text)}`;
  }, [current, student, unitLabel, subjectLabel]);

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
      title="Access Request Still Pending!"
      description={`Your request for ${unitLabel} has been waiting over 3 days.`}
      maxWidth="max-w-md"
    >
      <div className="space-y-4">
        <div className="flex gap-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-950 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-100">
          <AlertTriangle className="h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400" />
          <p>
            Your request for access to <strong>{unitLabel}</strong> in{" "}
            <strong>{subjectLabel}</strong> was submitted more than 3 days ago,
            but it has not yet been approved by the administrator.
            {items.length > 1 ? (
              <span className="block mt-1 text-xs opacity-80">
                Showing {index + 1} of {items.length} overdue requests.
              </span>
            ) : null}
          </p>
        </div>

        <p className="text-xs text-slate-500 dark:text-[#A1AAB8]">
          Submitted {formatDateTime(current.requested_at)}. If you need
          assistance, please contact us through WhatsApp.
        </p>

        <a
          href={whatsappUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#25D366] px-4 py-3 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#1ebe57]"
        >
          <MessageCircle className="h-5 w-5" />
          Message Us on WhatsApp
        </a>

        <div className="flex justify-end">
          <Button type="button" variant="outline" onClick={dismiss}>
            <X className="h-4 w-4" />
            Close
          </Button>
        </div>
      </div>
    </Dialog>
  );
}
