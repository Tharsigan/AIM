"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Atom, UserPlus, AlertCircle, CheckCircle2, Loader2 } from "lucide-react";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { GoogleSignInButton } from "@/components/auth/GoogleSignInButton";
import { useI18n } from "@/i18n/provider";

export default function RegisterPage() {
  const { dict } = useI18n();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [school, setSchool] = useState("");
  const [examYear, setExamYear] = useState("2027");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (password.length < 6) {
      setError("Password must be at least 6 characters long.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }
    if (!isSupabaseConfigured()) {
      setError(
        "Supabase is not configured yet. Please set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY in your .env file."
      );
      return;
    }

    setLoading(true);
    try {
      const supabase = createClient();
      const { data, error: signUpError } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          emailRedirectTo: `${window.location.origin}/auth/callback`,
          data: {
            full_name: fullName.trim(),
            school: school.trim(),
            exam_year: Number(examYear) || null,
          },
        },
      });

      if (signUpError) {
        setError(signUpError.message);
        return;
      }

      if (data.user) {
        // Update optional student metadata in profile if session is active
        if (data.session) {
          await supabase
            .from("profiles")
            .update({
              full_name: fullName.trim(),
              school: school.trim(),
              exam_year: Number(examYear) || null,
            })
            .eq("id", data.user.id);
        }
        setSuccess(true);
      }
    } catch {
      setError("An unexpected error occurred during registration.");
    } finally {
      setLoading(false);
    }
  };

  if (success) {
    return (
      <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center px-4 py-12 bg-slate-50">
        <Card className="w-full max-w-md text-center p-8 space-y-4">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
            <CheckCircle2 className="h-7 w-7" />
          </div>
          <h2 className="text-2xl font-bold text-navy-900">{dict.auth.accountCreated}</h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            {email}
          </p>
          <Link href="/login" className="block pt-2">
            <Button className="w-full">{dict.auth.backToLogin}</Button>
          </Link>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center px-4 py-12 bg-slate-50 dark:bg-[#0B0D12] subtle-grid">
      <Card className="w-full max-w-md shadow-lg border-slate-200 dark:border-[#293140]">
        <CardHeader className="text-center space-y-2">
          <img
            src="/brand/aim-logo.png"
            alt="AIM Logo"
            className="mx-auto h-16 w-16 rounded-full object-contain bg-white border border-slate-200 dark:border-[#293140] p-1 shadow-sm"
          />
          <CardTitle className="text-2xl font-bold">{dict.auth.registerTitle}</CardTitle>
          <CardDescription>
            {dict.auth.registerSubtitle}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <GoogleSignInButton
            label={dict.auth.continueWithGoogle}
            redirectPath="/dashboard"
            onError={(msg) => setError(msg)}
          />

          <div className="relative">
            <div className="absolute inset-0 flex items-center">
              <span className="w-full border-t border-slate-200 dark:border-[#293140]" />
            </div>
            <div className="relative flex justify-center text-xs uppercase">
              <span className="bg-white dark:bg-[#171B24] px-2.5 text-slate-500 dark:text-[#778294]">
                {dict.common.or}
              </span>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {error && (
              <div className="flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 dark:border-red-800/70 dark:bg-red-950/40 p-3 text-sm text-red-700 dark:text-red-300">
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="fullName">{dict.auth.fullName}</Label>
              <Input
                id="fullName"
                placeholder={dict.auth.fullNamePlaceholder}
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="email">{dict.auth.email}</Label>
              <Input
                id="email"
                type="email"
                placeholder={dict.auth.emailPlaceholder}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="school">School (Optional)</Label>
                <Input
                  id="school"
                  placeholder="Royal College"
                  value={school}
                  onChange={(e) => setSchool(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="examYear">A/L Exam Year</Label>
                <Input
                  id="examYear"
                  type="number"
                  min={2025}
                  max={2032}
                  value={examYear}
                  onChange={(e) => setExamYear(e.target.value)}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="password">{dict.auth.password}</Label>
              <Input
                id="password"
                type="password"
                placeholder={dict.auth.passwordMinLength}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="confirmPassword">{dict.auth.confirmPassword}</Label>
              <Input
                id="confirmPassword"
                type="password"
                placeholder="••••••••"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                required
              />
            </div>

            <Button type="submit" className="w-full" size="lg" disabled={loading}>
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  {dict.auth.creatingAccount}
                </>
              ) : (
                <>
                  <UserPlus className="h-4 w-4" />
                  {dict.auth.createAccount}
                </>
              )}
            </Button>
          </form>

          <p className="mt-6 text-center text-sm text-slate-600 dark:text-[#A1AAB8]">
            {dict.auth.haveAccount}{" "}
            <Link
              href="/login"
              className="font-semibold text-navy-900 dark:text-navy-300 hover:underline"
            >
              {dict.auth.signInNow}
            </Link>
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
