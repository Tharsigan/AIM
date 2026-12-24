import React from "react";
import { redirect } from "next/navigation";
import {
  LayoutDashboard,
  FileText,
  ListChecks,
  CalendarCheck,
  CalendarClock,
  Users,
  ShieldCheck,
  BarChart3,
  Settings,
} from "lucide-react";
import { DashboardShell, type NavItem } from "@/components/layout/DashboardShell";
import { getAuthenticatedProfile, isSupabaseServerConfigured } from "@/lib/supabase/server";

const ADMIN_NAV: NavItem[] = [
  {
    href: "/admin",
    label: "Overview",
    icon: <LayoutDashboard className="h-4 w-4" />,
  },
  {
    href: "/admin/pdfs",
    label: "PDF Management",
    icon: <FileText className="h-4 w-4" />,
  },
  {
    href: "/admin/mcqs",
    label: "MCQ Management",
    icon: <ListChecks className="h-4 w-4" />,
  },
  {
    href: "/admin/challenges",
    label: "Daily Quiz Management",
    icon: <CalendarCheck className="h-4 w-4" />,
  },
  {
    href: "/admin/scheduler",
    label: "Quiz Scheduling",
    icon: <CalendarClock className="h-4 w-4" />,
  },
  {
    href: "/admin/students",
    label: "Student Management",
    icon: <Users className="h-4 w-4" />,
  },
  {
    href: "/admin/admins",
    label: "Admin Accounts",
    icon: <ShieldCheck className="h-4 w-4" />,
  },
  {
    href: "/admin/analytics",
    label: "Analytics",
    icon: <BarChart3 className="h-4 w-4" />,
  },
  {
    href: "/admin/settings",
    label: "Website Settings",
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
      navItems={ADMIN_NAV}
    >
      {children}
    </DashboardShell>
  );
}
