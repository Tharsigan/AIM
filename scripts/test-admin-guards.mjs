import assert from "node:assert/strict";
import test from "node:test";
import {
  canManageTargetAdmin,
  isAuthorizedAdminProfile,
  isValidStudentStatus,
  validateWebsiteSettingsInput,
} from "../src/lib/admin-guards.ts";

test("rejects students, suspended admins, pending admins, and rejected admins", () => {
  assert.equal(isAuthorizedAdminProfile(null), false);
  assert.equal(
    isAuthorizedAdminProfile({ id: "u1", role: "student", status: "active" }),
    false
  );
  assert.equal(
    isAuthorizedAdminProfile({
      id: "u2",
      role: "admin",
      status: "suspended",
      admin_approval_status: "approved",
    }),
    false
  );
  assert.equal(
    isAuthorizedAdminProfile({
      id: "u3",
      role: "admin",
      status: "active",
      admin_approval_status: "pending",
    }),
    false
  );
  assert.equal(
    isAuthorizedAdminProfile({
      id: "u4",
      role: "admin",
      status: "active",
      admin_approval_status: "rejected",
    }),
    false
  );
  assert.equal(
    isAuthorizedAdminProfile({
      id: "u5",
      role: "admin",
      status: "active",
      admin_approval_status: "approved",
    }),
    true
  );
});

test("only primary admin can manage non-primary admins and cannot self-modify", () => {
  const primary = {
    id: "p1",
    role: "admin",
    status: "active",
    is_primary_admin: true,
    admin_approval_status: "approved",
  };
  const secondary = {
    id: "a2",
    role: "admin",
    status: "active",
    is_primary_admin: false,
    admin_approval_status: "approved",
  };

  assert.deepEqual(canManageTargetAdmin(secondary, { id: "a3", is_primary_admin: false }), {
    allowed: false,
    reason: "FORBIDDEN_PRIMARY_ONLY",
  });
  assert.deepEqual(canManageTargetAdmin(primary, { id: "p1", is_primary_admin: true }), {
    allowed: false,
    reason: "SELF_MODIFICATION_FORBIDDEN",
  });
  assert.deepEqual(canManageTargetAdmin(primary, { id: "p2", is_primary_admin: true }), {
    allowed: false,
    reason: "PRIMARY_ADMIN_PROTECTED",
  });
  assert.deepEqual(canManageTargetAdmin(primary, secondary), { allowed: true });
});

test("validates student status transitions and website settings payloads", () => {
  assert.equal(isValidStudentStatus("active"), true);
  assert.equal(isValidStudentStatus("suspended"), true);
  assert.equal(isValidStudentStatus("admin"), false);

  assert.equal(
    validateWebsiteSettingsInput({
      whatsapp_community_url: "javascript:alert(1)",
      contact_email: "admin@aim.lk",
      contact_phone: "+94770000000",
      site_description: "AIM",
    }).valid,
    false
  );
  assert.equal(
    validateWebsiteSettingsInput({
      whatsapp_community_url: "https://chat.whatsapp.com/abc",
      contact_email: "admin@aim.lk",
      contact_phone: "+94770000000",
      site_description: "AIM Platform",
    }).valid,
    true
  );
});
