import { redirect } from "next/navigation";

/** PDF Library removed — Daily Papers is the primary experience. */
export default function PdfLibraryRedirectPage() {
  redirect("/dashboard/daily-mcqs");
}
