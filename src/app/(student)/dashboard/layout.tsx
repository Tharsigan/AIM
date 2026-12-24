import React from "react";
import {
  LayoutDashboard,
  CalendarCheck,
  FileText,
  Youtube,
  BarChart3,
  UserCircle,
} from "lucide-react";
import { DashboardShell, type NavItem } from "@/components/layout/DashboardShell";
import { getWebsiteSettings } from "@/lib/settings";

const STUDENT_NAV: NavItem[] = [
  {
    href: "/dashboard",
    label: "Overview",
    icon: <LayoutDashboard className="h-4 w-4" />,
  },
  {
    href: "/dashboard/practice",
    label: "Daily MCQ",
    icon: <CalendarCheck className="h-4 w-4" />,
  },
  {
    href: "/dashboard/pdf-library",
    label: "PDF Library",
    icon: <FileText className="h-4 w-4" />,
  },
  {
    href: "/dashboard/youtube",
    label: "YouTube",
    icon: <Youtube className="h-4 w-4" />,
  },
  {
    href: "/dashboard/performance",
    label: "Performance",
    icon: <BarChart3 className="h-4 w-4" />,
  },
  {
    href: "/dashboard/profile",
    label: "Profile",
    icon: <UserCircle className="h-4 w-4" />,
  },
];

export default async function StudentDashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const settings = await getWebsiteSettings();

  return (
    <DashboardShell
      title="AIM"
      subtitle="Achievers In Mathematics"
      navItems={STUDENT_NAV}
      whatsappUrl={settings.whatsapp_community_url}
    >
      {children}
    </DashboardShell>
  );
}
