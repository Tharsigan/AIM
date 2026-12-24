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
import { formatDate } from "@/lib/utils";
import type { Profile } from "@/types/database";

export default function AdminAccountsPage() {
  const { toast } = useToast();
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
        toast({ title: "Failed", message: data.error, type: "error" });
        return;
      }
      toast({
        title: "Admin Account Added",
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
      toast({ title: "Action Failed", message: data.error, type: "error" });
      return;
    }
    toast({
      title:
        admin_approval_status === "approved"
          ? "Admin Approved!"
          : "Admin Request Rejected",
      type: "success",
    });
    await loadAdmins();
  };

  const handleRemoveAdmin = async (id: string, adminEmail: string) => {
    if (!confirm(`Remove admin privileges from ${adminEmail}?`)) return;
    const res = await fetch(`/api/admin/admins/${id}`, { method: "DELETE" });
    const data = await res.json();
    if (!res.ok) {
      toast({ title: "Action Failed", message: data.error, type: "error" });
      return;
    }
    toast({ title: "Admin Removed", type: "success" });
    await loadAdmins();
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold text-navy-900 tracking-tight">
          Admin Accounts & Approvals
        </h1>
        <p className="text-slate-600 mt-1">
          Only existing admins can add new admin accounts. Accounts created by
          secondary admins require Primary Admin approval. The Primary Admin
          account cannot be deleted.
        </p>
      </div>

      {/* Add Admin Form */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <UserPlus className="h-5 w-5" />
            Add New Admin Account
          </CardTitle>
          <CardDescription>
            {isPrimary
              ? "As Primary Admin, new admin accounts you create are immediately approved."
              : "New admin accounts you create will remain pending until approved by the Primary Admin."}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form
            onSubmit={handleCreateAdmin}
            className="grid grid-cols-1 md:grid-cols-4 gap-4 items-end"
          >
            <div className="space-y-1.5">
              <Label htmlFor="adminEmail">Email Address</Label>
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
              <Label htmlFor="adminName">Full Name</Label>
              <Input
                id="adminName"
                placeholder="Admin Name"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="adminPass">Temporary Password (if new)</Label>
              <Input
                id="adminPass"
                type="password"
                placeholder="Min 6 chars (optional if user exists)"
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
              Add Admin
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* Admin List */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5" />
            Platform Administrators ({admins.length})
          </CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="py-10 text-center text-slate-500">
              Loading admin accounts...
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {admins.map((a) => (
                <div
                  key={a.id}
                  className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-navy-900">
                        {a.full_name || "Administrator"}
                      </span>
                      {a.is_primary_admin ? (
                        <Badge className="bg-navy-900 text-white">
                          <Lock className="h-3 w-3 mr-1" />
                          Primary Admin (Protected)
                        </Badge>
                      ) : a.admin_approval_status === "pending" ? (
                        <Badge variant="warning">
                          <Clock className="h-3 w-3 mr-1" />
                          Pending Primary Approval
                        </Badge>
                      ) : a.admin_approval_status === "rejected" ? (
                        <Badge variant="destructive">Rejected</Badge>
                      ) : (
                        <Badge variant="success">Approved Admin</Badge>
                      )}
                    </div>
                    <p className="text-xs text-slate-500">
                      {a.email} • Added {formatDate(a.created_at)}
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
                            Approve
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => handleApproval(a.id, "rejected")}
                          >
                            <XCircle className="h-3.5 w-3.5 text-red-600" />
                            Reject
                          </Button>
                        </>
                      )}
                      <Button
                        size="sm"
                        variant="ghost"
                        className="text-red-600 hover:bg-red-50"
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
