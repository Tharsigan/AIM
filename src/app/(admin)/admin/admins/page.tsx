"use client";

import React, { useEffect, useState, useCallback } from "react";
import {
  ShieldCheck,
  UserPlus,
  CheckCircle2,
  XCircle,
  Trash2,
  Lock,
  Loader2,
  Clock,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/components/ui/toast";
import { useI18n } from "@/i18n/provider";
import { formatDate } from "@/lib/utils";
import type { Profile } from "@/types/database";

export default function AdminAccountsPage() {
  const { toast } = useToast();
  const { dict, t } = useI18n();
  const [admins, setAdmins] = useState<Profile[]>([]);
  const [isPrimary, setIsPrimary] = useState(false);
  const [loading, setLoading] = useState(true);

  const [email, setEmail] = useState("");
  const [fullName, setFullName] = useState("");
  const [password, setPassword] = useState("");
  const [creating, setCreating] = useState(false);

  const loadAdmins = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/admins");
      const data = await res.json();
      setAdmins(data.admins || []);
      setIsPrimary(Boolean(data.currentUserIsPrimary));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAdmins();
  }, [loadAdmins]);

  const handleCreateAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    try {
      const res = await fetch("/api/admin/admins", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, fullName, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast({ title: dict.admin.adminActionFailed, message: data.error, type: "error" });
        return;
      }
      toast({
        title: dict.admin.adminAdded,
        message: data.message,
        type: "success",
      });
      setEmail("");
      setFullName("");
      setPassword("");
      await loadAdmins();
    } finally {
      setCreating(false);
    }
  };

  const handleApproval = async (
    id: string,
    admin_approval_status: "approved" | "rejected"
  ) => {
    const res = await fetch(`/api/admin/admins/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ admin_approval_status }),
    });
    const data = await res.json();
    if (!res.ok) {
      toast({ title: dict.admin.adminActionFailed, message: data.error, type: "error" });
      return;
    }
    toast({
      title:
        admin_approval_status === "approved"
          ? dict.admin.badgeApproved
          : dict.admin.badgeRejected,
      type: "success",
    });
    await loadAdmins();
  };

  const handleRemoveAdmin = async (id: string, adminEmail: string) => {
    if (!confirm(t("admin.adminRemoveConfirm", { email: adminEmail }))) return;
    const res = await fetch(`/api/admin/admins/${id}`, { method: "DELETE" });
    const data = await res.json();
    if (!res.ok) {
      toast({ title: dict.admin.adminActionFailed, message: data.error, type: "error" });
      return;
    }
    toast({ title: dict.admin.adminRemoved, type: "success" });
    await loadAdmins();
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold text-navy-900 dark:text-[#F1F5F9] tracking-tight">
          {dict.admin.adminsTitle}
        </h1>
        <p className="text-slate-600 dark:text-[#A1AAB8] mt-1">
          {dict.admin.adminsSubtitle}
        </p>
      </div>

      {/* Add Admin Form */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <UserPlus className="h-5 w-5" />
            {dict.admin.adminAddTitle}
          </CardTitle>
          <CardDescription>
            {isPrimary
              ? dict.admin.adminAddPrimaryDesc
              : dict.admin.adminAddSecondaryDesc}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form
            onSubmit={handleCreateAdmin}
            className="grid grid-cols-1 md:grid-cols-4 gap-4 items-end"
          >
            <div className="space-y-1.5">
              <Label htmlFor="adminEmail">{dict.auth.email}</Label>
              <Input
                id="adminEmail"
                type="email"
                placeholder="admin@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="adminName">{dict.auth.fullName}</Label>
              <Input
                id="adminName"
                placeholder={dict.admin.adminDefaultName}
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="adminPass">{dict.admin.adminTempPass}</Label>
              <Input
                id="adminPass"
                type="password"
                placeholder={dict.auth.passwordMinLength}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>

            <Button type="submit" disabled={creating}>
              {creating ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <UserPlus className="h-4 w-4" />
              )}
              {dict.admin.adminAddBtn}
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* Admin List */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5" />
            {t("admin.adminListTitle", { count: admins.length })}
          </CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="py-10 text-center text-slate-500">
              {dict.common.loading}
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-[#293140]">
              {admins.map((a) => (
                <div
                  key={a.id}
                  className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-navy-900 dark:text-[#F1F5F9]">
                        {a.full_name || dict.admin.adminDefaultName}
                      </span>
                      {a.is_primary_admin ? (
                        <Badge className="bg-navy-900 text-white">
                          <Lock className="h-3 w-3 mr-1" />
                          {dict.admin.adminPrimaryBadge}
                        </Badge>
                      ) : a.admin_approval_status === "pending" ? (
                        <Badge variant="warning">
                          <Clock className="h-3 w-3 mr-1" />
                          {dict.admin.adminPendingBadge}
                        </Badge>
                      ) : a.admin_approval_status === "rejected" ? (
                        <Badge variant="destructive">{dict.admin.practiceReqFilterRejected}</Badge>
                      ) : (
                        <Badge variant="success">{dict.admin.adminApprovedBadge}</Badge>
                      )}
                    </div>
                    <p className="text-xs text-slate-500 dark:text-[#A1AAB8]">
                      {a.email} • {t("admin.adminAddedAt", { date: formatDate(a.created_at) })}
                    </p>
                  </div>

                  {!a.is_primary_admin && isPrimary && (
                    <div className="flex flex-wrap items-center gap-2">
                      {a.admin_approval_status === "pending" && (
                        <>
                          <Button
                            size="sm"
                            onClick={() => handleApproval(a.id, "approved")}
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            {dict.admin.practiceReqApprove}
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => handleApproval(a.id, "rejected")}
                          >
                            <XCircle className="h-3.5 w-3.5 text-red-600" />
                            {dict.admin.practiceReqReject}
                          </Button>
                        </>
                      )}
                      <Button
                        size="sm"
                        variant="ghost"
                        aria-label={dict.common.delete}
                        className="text-red-600 hover:bg-red-50 min-w-[44px] sm:min-w-[32px]"
                        onClick={() => handleRemoveAdmin(a.id, a.email)}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
