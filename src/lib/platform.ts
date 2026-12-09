import type { OrgRole } from "@/types/auth";

type StaffUser = {
  role?: OrgRole;
  orgId?: string | null;
  platformRole?: string | null;
} | null | undefined;

/**
 * LegalConnect's own staff (platform admin, support, auditor), by the platformRole that sign-in
 * returns. A session saved before sign-in carried platformRole has no such field; for those
 * only, platform staff are the staff accounts that belong to no firm.
 */
export function isPlatformStaff(user: StaffUser) {
  if (!user) return false;
  if (user.platformRole) return user.platformRole !== "ORG_USER";
  if (user.platformRole === null) return false;
  return user.role !== "CLIENT" && !user.orgId;
}

/** Who may open the firm's Payments setup page (the backend's ORG_MERCHANT_READ). */
export function canViewPayments(user: StaffUser) {
  return Boolean(
    user?.orgId && user.role && ["SUPER_ADMIN", "ADMIN", "FINANCE"].includes(user.role),
  );
}
