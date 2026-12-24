"use client";

import React, { useEffect, useState } from "react";
import { UserCircle, Save, Loader2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/components/ui/toast";

export default function StudentProfilePage() {
  const { toast } = useToast();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [userId, setUserId] = useState("");
  const [email, setEmail] = useState("");
  const [fullName, setFullName] = useState("");
  const [school, setSchool] = useState("");
  const [examYear, setExamYear] = useState("");

  useEffect(() => {
    fetch("/api/auth/profile")
      .then((r) => (r.ok ? r.json() : { profile: null }))
      .then(({ profile }) => {
        if (profile) {
          setUserId(profile.id);
          setEmail(profile.email);
          setFullName(profile.full_name || "");
          setSchool(profile.school || "");
          setExamYear(profile.exam_year ? String(profile.exam_year) : "");
        }
      })
      .finally(() => setLoading(false));
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userId) return;
    setSaving(true);
    try {
      const supabase = createClient();
      const { error } = await supabase
        .from("profiles")
        .update({
          full_name: fullName.trim(),
          school: school.trim(),
          exam_year: examYear ? Number(examYear) : null,
        })
        .eq("id", userId);

      if (error) {
        toast({ title: "Update Failed", message: error.message, type: "error" });
        return;
      }
      toast({
        title: "Profile Updated",
        message: "Your student profile has been saved.",
        type: "success",
      });
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24 text-slate-500 gap-2">
        <Loader2 className="h-5 w-5 animate-spin" />
        <span>Loading profile...</span>
      </div>
    );
  }

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-navy-900 tracking-tight">
          Student Profile
        </h1>
        <p className="text-slate-600 mt-1">
          Manage your personal details and GCE A/L examination year.
        </p>
      </div>

      <Card>
        <CardHeader>
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-navy-100 text-navy-900">
              <UserCircle className="h-7 w-7" />
            </div>
            <div>
              <CardTitle>{fullName || "Student"}</CardTitle>
              <CardDescription>{email}</CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSave} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="email">Email Address</Label>
              <Input id="email" value={email} disabled className="bg-slate-50" />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="fullName">Full Name</Label>
              <Input
                id="fullName"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                required
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="school">School</Label>
                <Input
                  id="school"
                  value={school}
                  onChange={(e) => setSchool(e.target.value)}
                  placeholder="Your school name"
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

            <Button type="submit" disabled={saving}>
              {saving ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Save className="h-4 w-4" />
              )}
              Save Changes
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
