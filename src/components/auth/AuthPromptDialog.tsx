"use client";

import React from "react";
import Link from "next/link";
import { Lock, LogIn, UserPlus } from "lucide-react";
import { Dialog } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/i18n/provider";

interface AuthPromptDialogProps {
  open: boolean;
  onClose: () => void;
  title?: string;
  description?: string;
  redirectPath?: string;
}

export function AuthPromptDialog({
  open,
  onClose,
  title,
  description,
  redirectPath,
}: AuthPromptDialogProps) {
  const { dict } = useI18n();
  const loginHref = redirectPath
    ? `/login?redirect=${encodeURIComponent(redirectPath)}`
    : "/login";

  return (
    <Dialog open={open} onClose={onClose} maxWidth="max-w-md">
      <div className="text-center space-y-4 py-2">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-navy-100 text-navy-900 dark:bg-[#1D2330] dark:text-[#F1F5F9]">
          <Lock className="h-7 w-7" />
        </div>
        <div className="space-y-1.5">
          <h3 className="text-xl font-bold text-navy-900 dark:text-[#F1F5F9]">
            {title || dict.auth.loginRequiredTitle}
          </h3>
          <p className="text-sm text-slate-600 dark:text-[#A1AAB8] leading-relaxed">
            {description || dict.auth.loginRequiredDesc}
          </p>
        </div>
        <div className="flex flex-col sm:flex-row gap-2.5 pt-2">
          <Link href={loginHref} className="flex-1" onClick={onClose}>
            <Button className="w-full" size="lg">
              <LogIn className="h-4 w-4" />
              {dict.auth.signIn}
            </Button>
          </Link>
          <Link href="/register" className="flex-1" onClick={onClose}>
            <Button variant="outline" className="w-full" size="lg">
              <UserPlus className="h-4 w-4" />
              {dict.nav.register}
            </Button>
          </Link>
        </div>
      </div>
    </Dialog>
  );
}
