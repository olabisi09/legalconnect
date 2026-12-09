import type { OrgRole } from "@/types/auth";

export interface MyProfile {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  role: OrgRole;
  status: string;
  createdAt: string;
  phone: string | null;
  jobTitle: string | null;
  /** IANA time zone, e.g. Africa/Lagos. */
  timezone: string | null;
  /** BCP 47 tag, e.g. en-NG. */
  locale: string | null;
  /** Relative to /api/v1; load it through the app's proxy. */
  photoPath: string | null;
  mfaEnabled: boolean;
  lastLoginAt: string | null;
}

export interface ProfilePayload {
  firstName: string;
  lastName: string;
  /** An empty string clears the field. */
  phone: string;
  jobTitle: string;
  timezone: string;
  locale: string;
}

export interface LawyerProfile {
  id?: string;
  barNumber: string | null;
  jurisdiction: string | null;
  practiceAreas: string | null;
  yearsOfExperience: number | null;
  hourlyRate: number | null;
  bio: string | null;
  location: string | null;
  profilePhotoUrl: string | null;
}

export interface LawyerProfilePayload {
  barNumber?: string;
  jurisdiction?: string;
  practiceAreas?: string;
  yearsOfExperience?: number;
  bio?: string;
  location?: string;
}

export interface MfaStatus {
  enabled: boolean;
  enrolledAt: string | null;
  backupCodesAllowed: boolean;
  backupCodesLeft: number;
  requiredByFirm: boolean;
}

export interface MfaEnrollment {
  secret: string;
  /** An otpauth:// URI for authenticator apps, not an image. */
  qrCodeUrl: string;
  verified: boolean;
}

export interface MfaVerifyResult {
  verified: boolean;
  /** Shown once, when the firm allows backup codes. */
  backupCodes: string[] | null;
}

export interface BackupCodes {
  allowed: boolean;
  remaining: number;
  codes?: string[];
}

export interface Session {
  id: string;
  device: string | null;
  browser: string | null;
  operatingSystem: string | null;
  ipAddress: string | null;
  location: string | null;
  signedInAt: string;
  lastActiveAt: string | null;
  current: boolean;
}

export interface RoleInfo {
  role: OrgRole;
  label: string;
  description: string;
  /** Whether the caller may give this role to someone. */
  assignable: boolean;
  permissions: { name: string; description: string }[];
}

export interface Subscription {
  tier: string;
  status: string;
  /** Active staff plus pending invitations. */
  seatsUsed: number;
  maxUsers: number;
  renewsAt: string | null;
  monthlyPrice: number | null;
}

export interface ApiKey {
  id: string;
  orgId: string;
  environment: string;
  keyType: string | null;
  keyPrefix: string;
  keyLastFour: string;
  status: string;
  createdBy: string | null;
  lastUsedAt: string | null;
  expiresAt: string | null;
  createdAt: string;
}

export interface ApiKeyWithSecret {
  key: ApiKey;
  /** Shown once only. */
  plainKey: string;
}
