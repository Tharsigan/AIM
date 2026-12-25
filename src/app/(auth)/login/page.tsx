"use client";

import React, { useState, useEffect, Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Atom, LogIn, AlertCircle, Loader2 } from "lucide-react";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { GoogleSignInButton } from "@/components/auth/GoogleSignInButton";
import { useI18n } from "@/i18n/provider";

function LoginForm() {
  const { dict } = useI18n();
  const searchParams = useSearchParams();
  const redirectParam = searchParams.get("redirect");
  const errorParam = searchParams.get("error");

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState(() => {
    if (errorParam === "account_suspended") {
      return "Your account has been suspended. Please contact an administrator.";
    }
    if (errorParam === "auth_callback_failed") {
      return "Google sign-in could not be completed. Please try again.";
    }
    return "";
  });
  const [loading, setLoading] = useState(false);

  // If already logged in, redirect automatically to the appropriate dashboard
  useEffect(() => {
    if (!isSupabaseConfigured()) return;
    fetch("/api/auth/profile", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        const p = d?.profile;
        if (!p || p.status === "suspended") return;
        if (
          p.role === "admin" &&
          p.admin_approval_status !== "pending" &&
          p.admin_approval_status !== "rejected"
        ) {
          window.location.assign(redirectParam?.startsWith("/admin") ? redirectParam : "/admin");
        } else {
          window.location.assign(
            redirectParam && !redirectParam.startsWith("/admin") ? redirectParam : "/dashboard"
          );
        }
      })
      .catch(() => {});
  }, [redirectParam]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (!isSupabaseConfigured()) {
      setError(
        "Supabase is not configured yet. Please set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY in your .env file."
      );
      return;
    }

    setLoading(true);
    try {
      const supabase = createClient();
      const { data, error: signInError } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

      if (signInError) {
        setError(signInError.message);
        return;
      }

      if (!data.user) {
        setError("Authentication failed. Please try again.");
        return;
      }

      // Query database profile for server-backed role verification
      const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("role, status, admin_approval_status")
        .eq("id", data.user.id)
        .maybeSingle();

      if (profileError) {
        setError(
          `Database profile error: ${profileError.message}. Make sure the Supabase SQL schema has been applied.`
        );
        return;
      }

      if (profile?.status === "suspended") {
        await supabase.auth.signOut();
        setError("Your account has been suspended. Please contact an administrator.");
        return;
      }

      if (
        profile?.role === "admin" &&
        (profile.admin_approval_status === "pending" ||
          profile.admin_approval_status === "rejected")
      ) {
        setError(
          profile.admin_approval_status === "pending"
            ? "Your admin account is awaiting approval from the Primary Admin."
            : "Your admin access request was rejected."
        );
        await supabase.auth.signOut();
        return;
      }

      if (profile?.role === "admin") {
        window.location.assign(
          redirectParam?.startsWith("/admin") ? redirectParam : "/admin"
        );
      } else {
        window.location.assign(
          redirectParam && !redirectParam.startsWith("/admin")
            ? redirectParam
            : "/dashboard"
        );
      }
    } catch {
      setError("An unexpected error occurred during login.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center px-4 py-12 bg-slate-50 dark:bg-[#0B0D12] subtle-grid">
      <Card className="w-full max-w-md shadow-lg border-slate-200 dark:border-[#293140]">
        <CardHeader className="text-center space-y-2">
          <img
            src="/brand/aim-logo.png"
            alt="AIM Logo"
            className="mx-auto h-16 w-16 rounded-full object-contain bg-white border border-slate-200 dark:border-[#293140] p-1 shadow-sm"
          />
          <CardTitle className="text-2xl font-bold">{dict.auth.loginTitle}</CardTitle>
          <CardDescription>
            {dict.auth.loginSubtitle}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <GoogleSignInButton
            label={dict.auth.continueWithGoogle}
            redirectPath={redirectParam || "/dashboard"}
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
              <Label htmlFor="email">{dict.auth.email}</Label>
              <Input
                id="email"
                type="email"
                placeholder={dict.auth.emailPlaceholder}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                autoComplete="email"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label htmlFor="password">{dict.auth.password}</Label>
                <Link
                  href="/forgot-password"
                  className="text-xs font-medium text-navy-700 dark:text-navy-300 hover:underline"
                >
                  {dict.auth.forgotPasswordLink}
                </Link>
              </div>
              <Input
                id="password"
                type="password"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                autoComplete="current-password"
              />
            </div>

            <Button type="submit" className="w-full" size="lg" disabled={loading}>
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  {dict.auth.signingIn}
                </>
              ) : (
                <>
                  <LogIn className="h-4 w-4" />
                  {dict.auth.signIn}
                </>
              )}
            </Button>
          </form>

          <p className="mt-6 text-center text-sm text-slate-600 dark:text-[#A1AAB8]">
            {dict.auth.noAccount}{" "}
            <Link
              href="/register"
              className="font-semibold text-navy-900 dark:text-navy-300 hover:underline"
            >
              {dict.auth.registerNow}
            </Link>
          </p>
        </CardContent>
      </Card>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-slate-50" />}>
      <LoginForm />
    </Suspense>
  );
}
