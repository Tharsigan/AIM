import { redirect } from "next/navigation";

/** Public alias — Daily Papers live in the student dashboard. */
export default function DailyMcqsPublicPage() {
  redirect("/dashboard/daily-mcqs");
}
