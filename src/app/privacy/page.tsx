import React from "react";

export const metadata = {
  title: "Privacy Policy",
};

export default function PrivacyPage() {
  return (
    <div className="container mx-auto px-4 sm:px-6 py-12 max-w-3xl space-y-6">
      <h1 className="text-3xl font-bold text-navy-900">Privacy Policy</h1>
      <p className="text-sm text-slate-500">Last updated: December 2026</p>
      <div className="space-y-4 text-slate-700 text-sm leading-relaxed">
        <p>
          AIM (Achievers In Mathematics) respects your privacy and is committed to
          protecting the personal information of Sri Lankan GCE A/L students and
          educators using our services.
        </p>
        <h2 className="text-lg font-semibold text-navy-900 pt-2">
          1. Information We Collect
        </h2>
        <p>
          We collect your email address, full name, optional school/exam year,
          and your quiz submissions, practice records, and PDF marks to provide
          personalized performance tracking.
        </p>
        <h2 className="text-lg font-semibold text-navy-900 pt-2">
          2. Data Security & Row Level Security
        </h2>
        <p>
          All student performance records are stored securely in PostgreSQL with
          Supabase Row Level Security (RLS) so that only you and authorized
          platform administrators can access your academic progress.
        </p>
      </div>
    </div>
  );
}
