import type { ReminderOffset } from "./hearing";
import { SharedParams } from "./shared";

export interface Organization {
  id: string;
  name: string;
  slug: string;
  type: string;
  status: string;
  primaryEmail: string;
  primaryPhone: string;
  billingEmail: string;
  subscriptionTier: string;
  subscriptionStatus: string;
  maxUsers: number;
  jurisdiction: string;
  ownerId: string;
  activeUserCount: number;
  createdAt: string;
  archivedAt: string;
  archivedReason: string;
  settings: any;
  addressLine1?: string | null;
  addressLine2?: string | null;
  city?: string | null;
  state?: string | null;
  postalCode?: string | null;
  /** ISO 3166-1 alpha-2, e.g. NG. */
  country?: string | null;
  website?: string | null;
  /** Public URL of the logo (PNG or JPEG), or null. */
  logoUrl?: string | null;
}

/** Fields the firm can change; an empty string clears an optional one. */
export interface FirmProfilePayload {
  name: string;
  primaryEmail: string;
  primaryPhone: string;
  billingEmail: string;
  addressLine1: string;
  addressLine2: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
  website: string;
}

export interface FirmSecuritySettings {
  /** Lifting an ethical wall needs a second admin. */
  ethicalWallRequiresApproval: boolean;
  mfaBackupCodesAllowed: boolean;
  /** Every staff member must use two-factor sign-in. */
  mfaRequired: boolean;
  /** A cleared conflict check is needed to open a case. */
  requireConflictCheck?: boolean;
  /** When clients are reminded of hearings, furthest first. [] means no reminders. */
  clientHearingReminders?: ReminderOffset[];
}

export interface PasswordPolicy {
  minLength: number;
  requireUppercase: boolean;
  requireLowercase: boolean;
  requireNumeric: boolean;
  requireSpecial: boolean;
  historyCount: number;
  expirationDays: number;
  /** Null: the platform's lockout setting applies. */
  maxFailedAttempts: number | null;
  lockoutMinutes: number | null;
}

export type OrganizationParams = Partial<Pick<Organization, "status">> &
  SharedParams;

export interface OrganizationDetail {
  id: string;
  name: string;
  slug: string;
  type: string;
  status: string;
  primaryEmail: string;
  primaryPhone: string;
  billingEmail: string;
  subscriptionTier: string;
  subscriptionStatus: string;
  maxUsers: number;
  jurisdiction: string;
  ownerId: string;
  activeUserCount: number;
  createdAt: string;
  archivedAt: string;
  archivedReason: string;
  settings: any;
  addressLine1?: string | null;
  addressLine2?: string | null;
  city?: string | null;
  state?: string | null;
  postalCode?: string | null;
  country?: string | null;
  website?: string | null;
  /** Public URL of the logo (PNG or JPEG), or null. */
  logoUrl?: string | null;
}
