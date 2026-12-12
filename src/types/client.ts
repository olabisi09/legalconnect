export type ClientRole = "PRIMARY_CONTACT" | "AUTHORIZED_REPRESENTATIVE" | "VIEWER";
export const CLIENT_ROLES: ClientRole[] = ["PRIMARY_CONTACT", "AUTHORIZED_REPRESENTATIVE", "VIEWER"];

export const CLIENT_ROLE_LABEL: Record<ClientRole, string> = {
  PRIMARY_CONTACT: "Primary contact",
  AUTHORIZED_REPRESENTATIVE: "Authorised representative",
  VIEWER: "Viewer",
};

export const CLIENT_ROLE_HINT: Record<ClientRole, string> = {
  PRIMARY_CONTACT: "Can read, message, upload and pay",
  AUTHORIZED_REPRESENTATIVE: "Can read, message, upload and pay on the client's behalf",
  VIEWER: "Can only read",
};

/** PENDING/EXPIRED can be resent; NOT_ACCEPTED: suspended or removed before accepting. */
export type InvitationStatus = "PENDING" | "EXPIRED" | "ACCEPTED" | "NOT_ACCEPTED";

export interface PortalClient {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  status: string;
  role: ClientRole;
  phone?: string | null;
  createdAt: string;
  lastLoginAt?: string | null;
  cases?: { id: string; caseNumber: string; title: string; status?: string }[] | null;
  invitationStatus?: InvitationStatus | null;
  invitedAt?: string | null;
  invitationExpiresAt?: string | null;
  invitationEmailSent?: boolean | null;
}

export interface InviteClientPayload {
  firstName: string;
  lastName: string;
  email: string;
  role: ClientRole;
  /** Links the client to this party on the case. */
  partyId?: string;
}

export interface ClientListParams {
  query?: string;
  status?: string;
  caseId?: string;
  page?: number;
  size?: number;
}
