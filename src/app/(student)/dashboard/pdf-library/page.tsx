import { redirect } from "next/navigation";

/** PDF Library removed from the student dashboard. */
export default function DashboardPdfLibraryRedirect() {
  redirect("/dashboard/daily-mcqs");
}
