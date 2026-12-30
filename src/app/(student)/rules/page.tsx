import { RulesPageContent } from "@/components/student/RulesPageContent";

function safeReturnTo(value: string | undefined): string {
  if (!value || !value.startsWith("/dashboard") || value.startsWith("//")) {
    return "/dashboard";
  }
  return value;
}

export default async function RulesPage({
  searchParams,
}: {
  searchParams: Promise<{ returnTo?: string }>;
}) {
  const { returnTo } = await searchParams;
  return <RulesPageContent returnTo={safeReturnTo(returnTo)} />;
}
