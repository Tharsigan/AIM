"use client";

import React, { useState } from "react";
import { AlertTriangle, Loader2, ShieldAlert, Trash2 } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog } from "@/components/ui/dialog";
import { useToast } from "@/components/ui/toast";
import { CLEAR_DATA_SCOPES } from "@/lib/clear-data-scopes";

type Step =
  | "idle"
  | "confirm1"
  | "confirm2"
  | "otp"
  | "final"
  | "done";

export function ClearDataSection({ email }: { email: string }) {
  const { toast } = useToast();
  const [step, setStep] = useState<Step>("idle");
  const [busy, setBusy] = useState(false);
  const [challengeId, setChallengeId] = useState<string | null>(null);
  const [clearToken, setClearToken] = useState<string | null>(null);
  const [otp, setOtp] = useState("");
  const [confirmPhrase, setConfirmPhrase] = useState("");
  const [emailHint, setEmailHint] = useState("");

  const reset = () => {
    setStep("idle");
    setChallengeId(null);
    setClearToken(null);
    setOtp("");
    setConfirmPhrase("");
    setEmailHint("");
    setBusy(false);
  };

  const requestOtp = async () => {
    setBusy(true);
    try {
      const res = await fetch("/api/student/clear-data/request", {
        method: "POST",
      });
      const json = await res.json();
      if (!res.ok) {
        toast({
          title: "Could not send code",
          message: json.error || "Try again later.",
          type: "error",
        });
        return;
      }
      setChallengeId(json.challengeId);
      setEmailHint(json.emailHint || email);
      setOtp("");
      setStep("otp");
      toast({
        title:
          json.delivery === "logged"
            ? "Development code generated"
            : "Verification code sent",
        message:
          json.delivery === "logged"
            ? "Email delivery is not configured locally. Check the development server log for the code."
            : `Check ${json.emailHint || "your email"} for a 6-digit code.`,
        type: "success",
      });
    } catch {
      toast({
        title: "Could not send code",
        message: "The request failed. Check your connection and try again.",
        type: "error",
      });
    } finally {
      setBusy(false);
    }
  };

  const verifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!challengeId) return;
    setBusy(true);
    try {
      const res = await fetch("/api/student/clear-data/verify-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ challengeId, code: otp }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast({
          title: "Verification failed",
          message: json.error || "Incorrect code.",
          type: "error",
        });
        return;
      }
      setClearToken(json.clearToken);
      setStep("final");
    } catch {
      toast({
        title: "Verification failed",
        message: "The request failed. Check your connection and try again.",
        type: "error",
      });
    } finally {
      setBusy(false);
    }
  };

  const confirmClear = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!challengeId || !clearToken) return;
    setBusy(true);
    try {
      const res = await fetch("/api/student/clear-data/confirm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          challengeId,
          clearToken,
          confirmPhrase,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast({
          title: "Clear failed",
          message: json.error || "Could not clear data.",
          type: "error",
        });
        return;
      }
      setStep("done");
      toast({
        title: "Data cleared",
        message: json.message || "Your learning history was removed.",
        type: "success",
      });
    } catch {
      toast({
        title: "Clear failed",
        message: "The request failed. Check your connection and try again.",
        type: "error",
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <Card className="border-red-200/80 dark:border-red-900/50">
        <CardHeader>
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-red-50 text-red-600 dark:bg-red-950/40 dark:text-red-400">
              <ShieldAlert className="h-5 w-5" />
            </div>
            <div>
              <CardTitle className="text-lg">Clear Data</CardTitle>
              <CardDescription>
                Permanently remove your personal learning history. Your account
                stays active. Shared PDFs, Drive files, and subjects are not
                deleted.
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          <ul className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-600 dark:border-[#293140] dark:bg-[#11141B] dark:text-[#A1AAB8] space-y-1">
            {CLEAR_DATA_SCOPES.filter((s) => !s.includes("clear_data")).map(
              (scope) => (
                <li key={scope}>• {scope.replace(/_/g, " ")}</li>
              )
            )}
          </ul>
          <Button
            type="button"
            variant="outline"
            className="border-red-300 text-red-700 hover:bg-red-50 dark:border-red-800 dark:text-red-300 dark:hover:bg-red-950/30"
            onClick={() => setStep("confirm1")}
          >
            <Trash2 className="h-4 w-4" />
            Clear Data
          </Button>
        </CardContent>
      </Card>

      <Dialog
        open={step === "confirm1"}
        onClose={reset}
        title="Clear learning data?"
        description="This action is permanent and cannot be undone."
      >
        <div className="space-y-4">
          <div className="flex gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200">
            <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
            <p>
              Scores, daily paper history, streaks, practice records, and
              progress statistics for <strong>{email}</strong> will be deleted.
              Your login account will remain.
            </p>
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={reset}>
              Cancel
            </Button>
            <Button type="button" onClick={() => setStep("confirm2")}>
              Continue
            </Button>
          </div>
        </div>
      </Dialog>

      <Dialog
        open={step === "confirm2"}
        onClose={reset}
        title="Confirm again"
        description="We will email a one-time verification code before clearing anything."
      >
        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={reset}>
            Cancel
          </Button>
          <Button type="button" disabled={busy} onClick={requestOtp}>
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            Send OTP to email
          </Button>
        </div>
      </Dialog>

      <Dialog
        open={step === "otp"}
        onClose={reset}
        title="Enter verification code"
        description={`Code sent to ${emailHint || email}. Expires in 10 minutes.`}
      >
        <form onSubmit={verifyOtp} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="clear-otp">6-digit code</Label>
            <Input
              id="clear-otp"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              value={otp}
              onChange={(e) =>
                setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))
              }
              required
              className="tracking-[0.35em] text-center text-lg font-semibold"
            />
          </div>
          <div className="flex flex-wrap justify-between gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={busy}
              onClick={requestOtp}
            >
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              Resend code
            </Button>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={reset}>
                Cancel
              </Button>
              <Button type="submit" disabled={busy || otp.length !== 6}>
                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                Verify
              </Button>
            </div>
          </div>
        </form>
      </Dialog>

      <Dialog
        open={step === "final"}
        onClose={reset}
        title="Final confirmation"
        description='Type CLEAR to permanently delete your personal learning data.'
      >
        <form onSubmit={confirmClear} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="clear-phrase">Confirmation</Label>
            <Input
              id="clear-phrase"
              value={confirmPhrase}
              onChange={(e) => setConfirmPhrase(e.target.value)}
              placeholder="CLEAR"
              required
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={reset}>
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={busy || confirmPhrase.trim().toUpperCase() !== "CLEAR"}
              className="bg-red-600 hover:bg-red-700 text-white"
            >
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              Clear my data
            </Button>
          </div>
        </form>
      </Dialog>

      <Dialog
        open={step === "done"}
        onClose={reset}
        title="Learning data cleared"
        description="Your account is still active. You can start Daily Papers again from onboarding."
      >
        <div className="flex justify-end">
          <Button type="button" onClick={reset}>
            Done
          </Button>
        </div>
      </Dialog>
    </>
  );
}
