import React from "react";

export const metadata = {
  title: "Terms and Conditions",
};

export default function TermsPage() {
  return (
    <div className="container mx-auto px-4 sm:px-6 py-12 max-w-3xl space-y-6">
      <h1 className="text-3xl font-bold text-navy-900">Terms and Conditions</h1>
      <p className="text-sm text-slate-500">Last updated: December 2026</p>
      <div className="space-y-4 text-slate-700 text-sm leading-relaxed">
        <p>
          By accessing and using AIM (Achievers In Mathematics), you agree to use the
          learning materials, Daily MCQ challenges, and PDF resources strictly for
          personal educational purposes.
        </p>
        <h2 className="text-lg font-semibold text-navy-900 pt-2">
          1. Fair Quiz Conduct
        </h2>
        <p>
          Daily MCQ challenges are limited to one submission per student and
          include a server-enforced answer release schedule (default 12 hours).
          Attempting to bypass submission limits or access locked answers is
          prohibited.
        </p>
        <h2 className="text-lg font-semibold text-navy-900 pt-2">
          2. Educational Content
        </h2>
        <p>
          PDF resources and practice questions are provided to support GCE A/L
          Physics and Chemistry preparation. Redistribution for commercial
          purposes is not permitted.
        </p>
      </div>
    </div>
  );
}
