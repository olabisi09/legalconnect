import { Permission } from "@/lib/permissions";

export interface RegisterPayload {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  organizationName: string;
  organizationType: OrgType;
  subscriptionTier?: SubscriptionTier;
  firmSize?: string;
  jurisdiction?: string;
  acceptTerms: boolean;
}

export interface AuthResponse {
  /** Absent when the firm requires two-factor and the person hasn't set it up yet. */
  accessToken: string;
  refreshToken: string;
  /** The firm requires two-factor: set it up with enrollmentToken (15 minutes) before signing in. */
  mfaEnrollmentRequired?: boolean;
  enrollmentToken?: string;
  tokenType: string;
  expiresIn: number;
  user: UserInfo;
}

export interface UserInfo {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  role: OrgRole;
  orgId: string | null;
  orgName: string | null;
  mfaRequired: boolean;
  permissions: Permission[];
  /** ORG_USER, or a LegalConnect staff role (PLATFORM_ADMIN, PLATFORM_SUPPORT, PLATFORM_AUDITOR). */
  platformRole?: string | null;
}

export interface RegisterResponse {
  userId: string;
  orgId: string;
  workspaceUrl: string;
  organization: Organization;
  auth: Auth;
}

interface Auth {
  accessToken: string;
  refreshToken: string;
  tokenType: string;
  expiresIn: number;
  user: UserInfo;
}

interface Organization {
  id: string;
  name: string;
  slug: null;
  type: string;
  status: string;
  primaryEmail: null;
  primaryPhone: null;
  billingEmail: null;
  subscriptionTier: string;
  subscriptionStatus: string;
  maxUsers: number;
  jurisdiction: string;
  ownerId: string;
  activeUserCount: number;
  createdAt: string;
  archivedAt: null;
  archivedReason: null;
  settings: any;
}

export type OrgRole =
  | "SUPER_ADMIN"
  | "ADMIN"
  | "LAWYER"
  | "PARALEGAL"
  | "FINANCE"
  | "CLIENT";

export type SubscriptionTier = "STARTER" | "PROFESSIONAL" | "ENTERPRISE";
export type OrgType =
  | "SOLO"
  | "SMALL_FIRM"
  | "MID_SIZE"
  | "LARGE_FIRM"
  | "CORPORATE_LEGAL"
  | "NON_PROFIT"
  | "GOVERNMENT";
