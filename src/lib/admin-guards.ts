/**
 * Pure authorization and validation helpers for the Admin CMS.
 * Used by server routes, middleware, and automated unit tests.
 */

export interface AdminProfileLike {
  id: string;
  role: string;
  status: string;
  is_primary_admin?: boolean | null;
  admin_approval_status?: string | null;
}

export function isAuthorizedAdminProfile(
  profile: AdminProfileLike | null | undefined
): boolean {
  if (!profile) return false;
  if (profile.role !== "admin") return false;
  if (profile.status !== "active") return false;
  if (
    profile.admin_approval_status === "pending" ||
    profile.admin_approval_status === "rejected"
  ) {
    return false;
  }
  return true;
}

export function canManageTargetAdmin(
  actor: AdminProfileLike | null | undefined,
  target: Pick<AdminProfileLike, "id" | "is_primary_admin"> | null | undefined
): { allowed: boolean; reason?: string } {
  if (!isAuthorizedAdminProfile(actor)) {
    return { allowed: false, reason: "FORBIDDEN" };
  }
  if (!actor?.is_primary_admin) {
    return { allowed: false, reason: "FORBIDDEN_PRIMARY_ONLY" };
  }
  if (!target) {
    return { allowed: false, reason: "NOT_FOUND" };
  }
  if (target.id === actor.id) {
    return { allowed: false, reason: "SELF_MODIFICATION_FORBIDDEN" };
  }
  if (target.is_primary_admin) {
    return { allowed: false, reason: "PRIMARY_ADMIN_PROTECTED" };
  }
  return { allowed: true };
}

export function isValidStudentStatus(status: unknown): status is "active" | "suspended" {
  return status === "active" || status === "suspended";
}

export function validateWebsiteSettingsInput(input: {
  whatsapp_community_url?: string | null;
  contact_email?: string | null;
  contact_phone?: string | null;
  site_description?: string | null;
}): { valid: true } | { valid: false; error: string } {
  const url = input.whatsapp_community_url?.trim() || "";
  const email = input.contact_email?.trim() || "";
  const phone = input.contact_phone?.trim() || "";
  const desc = input.site_description?.trim() || "";

  if (!url || !/^https?:\/\//i.test(url)) {
    return { valid: false, error: "Invalid WhatsApp URL." };
  }
  if (!email || !email.includes("@")) {
    return { valid: false, error: "Invalid contact email." };
  }
  if (!phone || !desc) {
    return { valid: false, error: "Contact phone and site description are required." };
  }
  return { valid: true };
}
