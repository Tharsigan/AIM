"use client";

import React, { useEffect, useState } from "react";
import { Settings, Save, Loader2 } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/components/ui/toast";
import { useI18n } from "@/i18n/provider";

export default function AdminSettingsPage() {
  const { toast } = useToast();
  const { dict } = useI18n();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [whatsappUrl, setWhatsappUrl] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [contactPhone, setContactPhone] = useState("");
  const [siteDescription, setSiteDescription] = useState("");

  useEffect(() => {
    fetch("/api/admin/settings")
      .then((r) => r.json())
      .then((d) => {
        if (d.settings) {
          setWhatsappUrl(d.settings.whatsapp_community_url || "");
          setContactEmail(d.settings.contact_email || "");
          setContactPhone(d.settings.contact_phone || "");
          setSiteDescription(d.settings.site_description || "");
        }
      })
      .finally(() => setLoading(false));
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/admin/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          whatsapp_community_url: whatsappUrl,
          contact_email: contactEmail,
          contact_phone: contactPhone,
          site_description: siteDescription,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast({ title: dict.common.error, message: data.error, type: "error" });
        return;
      }
      toast({
        title: dict.common.success,
        message: dict.admin.settingsSaved,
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
        <span>{dict.common.loading}</span>
      </div>
    );
  }

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-navy-900 dark:text-[#F1F5F9] tracking-tight">
          {dict.admin.settingsTitle}
        </h1>
        <p className="text-slate-600 dark:text-[#A1AAB8] mt-1">
          {dict.admin.settingsSubtitle}
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Settings className="h-5 w-5" />
            {dict.admin.settingsTitle}
          </CardTitle>
          <CardDescription>
            {dict.admin.settingsSubtitle}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSave} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="whatsapp">{dict.admin.whatsappUrlLabel}</Label>
              <Input
                id="whatsapp"
                type="url"
                placeholder="https://chat.whatsapp.com/..."
                value={whatsappUrl}
                onChange={(e) => setWhatsappUrl(e.target.value)}
                required
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="email">{dict.admin.contactEmailLabel}</Label>
                <Input
                  id="email"
                  type="email"
                  value={contactEmail}
                  onChange={(e) => setContactEmail(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="phone">{dict.admin.contactPhoneLabel}</Label>
                <Input
                  id="phone"
                  value={contactPhone}
                  onChange={(e) => setContactPhone(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="desc">{dict.admin.siteDescriptionLabel}</Label>
              <Textarea
                id="desc"
                rows={3}
                value={siteDescription}
                onChange={(e) => setSiteDescription(e.target.value)}
                required
              />
            </div>

            <Button type="submit" disabled={saving}>
              {saving ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Save className="h-4 w-4" />
              )}
              {saving ? dict.common.saving : dict.admin.saveSettings}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
