import React from "react";
import { redirect } from "next/navigation";
import {
  LayoutDashboard,
  FileText,
  Users,
  ShieldCheck,
  BarChart3,
  Settings,
  ClipboardList,
} from "lucide-react";
import { DashboardShell, type NavItem } from "@/components/layout/DashboardShell";
import { getAuthenticatedProfile, isSupabaseServerConfigured } from "@/lib/supabase/server";

const ADMIN_NAV: NavItem[] = [
  {
    href: "/admin",
    label: "Overview",
    labelKey: "admin.navOverview",
    icon: <LayoutDashboard className="h-4 w-4" />,
  },
  {
    href: "/admin/pdfs",
    label: "PDF Management",
    labelKey: "admin.navPdfs",
    icon: <FileText className="h-4 w-4" />,
  },
  {
    href: "/admin/students",
    label: "Student Management",
    labelKey: "admin.navStudents",
    icon: <Users className="h-4 w-4" />,
  },
  {
    href: "/admin/practice-requests",
    label: "Request Access",
    labelKey: "admin.navPracticeRequests",
    icon: <ClipboardList className="h-4 w-4" />,
  },
  {
    href: "/admin/admins",
    label: "Admin Accounts",
    labelKey: "admin.navAdmins",
    icon: <ShieldCheck className="h-4 w-4" />,
  },
  {
    href: "/admin/analytics",
    label: "Analytics",
    labelKey: "admin.navAnalytics",
    icon: <BarChart3 className="h-4 w-4" />,
  },
  {
    href: "/admin/settings",
    label: "Website Settings",
    labelKey: "admin.navSettings",
    icon: <Settings className="h-4 w-4" />,
  },
];

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  if (isSupabaseServerConfigured()) {
    const session = await getAuthenticatedProfile();
    if (!session) {
      redirect("/login?redirect=/admin");
    }
    if (
      session.profile.role !== "admin" ||
      session.profile.status !== "active" ||
      session.profile.admin_approval_status === "pending" ||
      session.profile.admin_approval_status === "rejected"
    ) {
      redirect("/dashboard");
    }
  }

  return (
    <DashboardShell
      title="AIM"
      subtitle="Admin Console"
      subtitleKey="admin.panelSubtitle"
      navItems={ADMIN_NAV}
    >
      {children}
    </DashboardShell>
  );
}
