import React from "react";
import {
  LayoutDashboard,
  CalendarCheck,
  Youtube,
  BarChart3,
  ScrollText,
  UserCircle,
} from "lucide-react";
import { DashboardShell, type NavItem } from "@/components/layout/DashboardShell";
import { getWebsiteSettings } from "@/lib/settings";
import { getAuthenticatedProfile } from "@/lib/supabase/server";

const STUDENT_NAV: NavItem[] = [
  {
    href: "/dashboard",
    label: "Overview",
    labelKey: "nav.overview",
    icon: <LayoutDashboard className="h-4 w-4" />,
  },
  {
    href: "/dashboard/daily-mcqs",
    label: "Daily Papers",
    labelKey: "nav.dailyMcq",
    icon: <CalendarCheck className="h-4 w-4" />,
  },
  {
    href: "/dashboard/youtube",
    label: "YouTube",
    labelKey: "nav.youtube",
    icon: <Youtube className="h-4 w-4" />,
  },
  {
    href: "/dashboard/performance",
    label: "Performance",
    labelKey: "nav.performance",
    icon: <BarChart3 className="h-4 w-4" />,
  },
  {
    href: "/rules",
    label: "Rules & Regulations",
    labelKey: "nav.rules",
    icon: <ScrollText className="h-4 w-4" />,
  },
  {
    href: "/dashboard/profile",
    label: "Profile",
    labelKey: "nav.profile",
    icon: <UserCircle className="h-4 w-4" />,
  },
];

export default async function StudentLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getAuthenticatedProfile();

  if (session?.profile.role !== "student") {
    return children;
  }

  const settings = await getWebsiteSettings();
  return (
    <DashboardShell
      title="AIM"
      subtitle="Achievers In Mathematics"
      navItems={STUDENT_NAV}
      whatsappUrl={settings.whatsapp_community_url}
      showStreak
    >
      {children}
    </DashboardShell>
  );
}
