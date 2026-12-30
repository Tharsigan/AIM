"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, BookOpenCheck, Check, Loader2, ShieldCheck } from "lucide-react";
import { Dialog } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { CURRENT_RULES_VERSION } from "@/lib/rules-acknowledgment";
import { useI18n } from "@/i18n/provider";

interface RulesAcknowledgmentProps {
  returnTo: string;
}

interface AcknowledgmentStatus {
  required: boolean;
}

export function RulesAcknowledgment({ returnTo }: RulesAcknowledgmentProps) {
  const router = useRouter();
  const { locale } = useI18n();
  const [required, setRequired] = useState(false);
  const [viewed, setViewed] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const loadStatus = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/student/rules-acknowledgment", {
        cache: "no-store",
      });
      const result = (await response.json()) as AcknowledgmentStatus & {
        error?: string;
      };
      if (!response.ok) {
        throw new Error(
          locale === "ta"
            ? "தற்போதைய விதிமுறைகளைச் சரிபார்க்க முடியவில்லை."
            : result.error || "Unable to verify the current rules."
        );
      }
      setRequired(result.required);
    } catch (loadError) {
      setError(
        loadError instanceof Error
          ? loadError.message
          : locale === "ta"
            ? "தற்போதைய விதிமுறைகளைச் சரிபார்க்க முடியவில்லை."
            : "Unable to verify the current rules."
      );
    } finally {
      setLoading(false);
    }
  }, [locale]);

  useEffect(() => {
    void loadStatus();
  }, [loadStatus]);

  const acknowledge = async () => {
    setSaving(true);
    setError("");
    try {
      const response = await fetch("/api/student/rules-acknowledgment", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rulesVersion: CURRENT_RULES_VERSION }),
      });
      const result = (await response.json()) as { error?: string };
      if (!response.ok) {
        if (response.status === 409) {
          await loadStatus();
          setViewed(false);
          throw new Error(
            locale === "ta"
              ? "விதிமுறைகள் புதுப்பிக்கப்பட்டுள்ளன. சம்மதிப்பதற்கு முன் தற்போதைய விதிமுறைகளை மீண்டும் படிக்கவும்."
              : result.error || "The rules have been updated. Review the current version before agreeing."
          );
        }
        throw new Error(
          locale === "ta"
            ? "உங்கள் ஒப்புதலைச் சேமிக்க முடியவில்லை."
            : result.error || "Unable to save your acknowledgment."
        );
      }
      setRequired(false);
      router.replace(returnTo);
      router.refresh();
    } catch (acknowledgmentError) {
      setError(
        acknowledgmentError instanceof Error
          ? acknowledgmentError.message
          : locale === "ta"
            ? "உங்கள் ஒப்புதலைச் சேமிக்க முடியவில்லை."
            : "Unable to save your acknowledgment."
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      {error && !loading && (
        <div
          role="alert"
          className="mb-6 flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-900/70 dark:bg-amber-950/30 dark:text-amber-200"
        >
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />
          <div className="flex-1">
            <p className="font-semibold">
              {locale === "ta"
                ? "விதிமுறை ஒப்புதல் நிலையைச் சரிபார்க்க முடியவில்லை"
                : "Acknowledgment status could not be verified"}
            </p>
            <p className="mt-1">{error}</p>
          </div>
          <Button type="button" variant="outline" size="sm" onClick={() => void loadStatus()}>
            {locale === "ta" ? "மீண்டும் முயற்சி" : "Retry"}
          </Button>
        </div>
      )}

      {required && (
        <div className="mb-8 rounded-2xl border border-navy-200 bg-white p-5 shadow-sm dark:border-[#293140] dark:bg-[#171B24]">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-navy-100 text-navy-900 dark:bg-[#202938] dark:text-[#F1F5F9]">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div className="flex-1">
              <p className="font-semibold text-navy-900 dark:text-[#F1F5F9]">
                {locale === "ta" ? "தொடர்வதற்கு முன் விதிமுறைகளைப் படிக்கவும்" : "Review required before continuing"}
              </p>
              <p className="mt-1 text-sm text-slate-600 dark:text-[#A1AAB8]">
                {locale === "ta"
                  ? "கீழே உள்ள விதிமுறைகளைப் படித்து, பக்கத்தின் முடிவில் உங்கள் ஒப்புதலை உறுதிப்படுத்துங்கள்."
                  : "Read the rules below, then confirm your acknowledgment at the end of the page."}
              </p>
            </div>
          </div>
        </div>
      )}

      <Dialog
        open={required && !loading && !viewed}
        onClose={() => undefined}
        dismissible={false}
        title={locale === "ta" ? "AIM-க்கு வரவேற்கிறோம்!" : "Welcome to AIM!"}
        description={
          locale === "ta"
            ? "உங்கள் கற்றல் கட்டுப்பாட்டகத்திற்குச் செல்வதற்கு முன், எமது விதிமுறைகளையும் ஒழுங்குகளையும் படிக்கவும்."
            : "Before continuing to your learning dashboard, please review our Rules & Regulations."
        }
      >
        <div className="space-y-5">
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-[#293140] dark:bg-[#11141B]">
            <p className="text-sm leading-relaxed text-slate-700 dark:text-[#C7CFDA]">
              {locale === "ta"
                ? "AIM ஒழுங்கமைக்கப்பட்ட GCE A/L கற்றல் வளங்களை வழங்குகிறது. உங்கள் கணக்கைப் பாதுகாப்பது, தினசரிப் பயிற்சி அட்டவணையைப் பின்பற்றுவது, கற்றல் வளங்களைப் பொறுப்புடன் பயன்படுத்துவது ஆகியவற்றை இந்த விதிமுறைகள் விளக்குகின்றன."
                : "AIM provides structured GCE A/L learning resources. These rules explain how to protect your account, follow daily practice schedules, and use learning materials responsibly."}
            </p>
          </div>
          <ul className="space-y-3">
            {(locale === "ta"
              ? [
                  "உங்கள் கணக்கு உள்நுழைவு விவரங்களை இரகசியமாக வைத்திருந்து AIM-ஐ மரியாதையுடன் பயன்படுத்துங்கள்.",
                  "ஒவ்வொரு தினசரி வினாத்தாளையும் ஒருமுறை மட்டுமே சமர்ப்பிக்கவும்; விடைகள் அறிவிக்கப்பட்ட இலங்கை நேர அட்டவணைப்படி வெளியிடப்படும்.",
                  "AIM கற்றல் வளங்களைத் தனிப்பட்ட GCE A/L தயாரிப்புக்காகப் பயன்படுத்துங்கள்; வணிக நோக்கிலான மறுவிநியோகம் தடைசெய்யப்பட்டுள்ளது.",
                ]
              : [
                  "Keep your account credentials confidential and use AIM respectfully.",
                  "Submit each Daily Paper once; answers follow the published Sri Lanka-time release schedule.",
                  "Use AIM learning materials for personal GCE A/L preparation; commercial redistribution is prohibited.",
                ]
            ).map((rule) => (
              <li
                key={rule}
                className="flex items-start gap-3 text-sm text-slate-700 dark:text-[#C7CFDA]"
              >
                <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                <span>{rule}</span>
              </li>
            ))}
          </ul>
          <Button
            type="button"
            className="w-full"
            onClick={() => setViewed(true)}
            disabled={loading}
          >
            <BookOpenCheck className="mr-2 h-4 w-4" />
            {locale === "ta" ? "விதிமுறைகளைப் பார்க்க" : "View Rules"}
          </Button>
          <p className="text-center text-xs text-slate-500 dark:text-[#778294]">
            {locale === "ta"
              ? "இந்த அறிவிப்புக்குப் பின்னால் முழுமையான விதிமுறைகள் உள்ளன."
              : "The complete Rules & Regulations are open behind this notice."}
          </p>
        </div>
      </Dialog>

      {required && viewed && (
        <div className="mt-8 rounded-2xl border border-navy-200 bg-navy-50 p-5 dark:border-[#293140] dark:bg-[#11141B]">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <BookOpenCheck className="mt-0.5 h-5 w-5 shrink-0 text-navy-800 dark:text-[#F1F5F9]" />
              <div>
                <p className="font-semibold text-navy-900 dark:text-[#F1F5F9]">
                  {locale === "ta"
                    ? "தற்போதைய விதிமுறைகளைப் படித்துவிட்டீர்களா?"
                    : "Have you reviewed the current rules?"}
                </p>
                <p className="mt-1 text-sm text-slate-600 dark:text-[#A1AAB8]">
                  {locale === "ta"
                    ? "மாணவர் கற்றல் பக்கங்களை அணுக ஒப்புதல் அவசியம்."
                    : "Acknowledgment is required to access student learning pages."}
                </p>
              </div>
            </div>
            <Button type="button" onClick={acknowledge} disabled={saving}>
              {saving ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <Check className="mr-2 h-4 w-4" />
              )}
              {locale === "ta" ? "நான் படித்து ஒப்புக்கொள்கிறேன்" : "I Have Read and Agree"}
            </Button>
          </div>
        </div>
      )}
    </>
  );
}
