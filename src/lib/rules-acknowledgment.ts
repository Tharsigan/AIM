export const CURRENT_RULES_VERSION = "2026-12";

const STUDENT_PROTECTED_API_PATHS = [
  "/api/daily-papers",
  "/api/pdf-library",
  "/api/pdf-practice",
  "/api/pdfs",
  "/api/student/dashboard",
  "/api/student/inactivity-warning",
  "/api/student/pending-access-requests",
];

function isPathOrChild(pathname: string, basePath: string): boolean {
  return pathname === basePath || pathname.startsWith(`${basePath}/`);
}

export function isRulesAcknowledgmentProtectedPath(pathname: string): boolean {
  return (
    isPathOrChild(pathname, "/dashboard") ||
    STUDENT_PROTECTED_API_PATHS.some((path) => isPathOrChild(pathname, path))
  );
}

export function needsRulesAcknowledgment(
  acknowledgedVersion: string | null,
  currentVersion = CURRENT_RULES_VERSION
): boolean {
  return acknowledgedVersion !== currentVersion;
}
