export type MessageVisibility = "INTERNAL" | "CLIENT";
export type MessageSenderType = "STAFF" | "CLIENT";

/** A case message (GET /cases/{id}/messages, newest first). */
export interface CaseMessage {
  id: string;
  caseId: string;
  senderId: string;
  senderName: string | null;
  content: string;
  isRead: boolean;
  readAt: string | null;
  attachmentIds: string[];
  createdAt: string;
  updatedAt: string | null;
  editedAt: string | null;
  /** INTERNAL: firm only. CLIENT: the case's portal clients see it too (and it can't be changed). */
  visibility: MessageVisibility;
  senderType: MessageSenderType;
  /** For a firm message the clients see: when a client first read it. */
  clientReadAt: string | null;
  /** Whether the signed-in person has read it. */
  readByMe?: boolean;
  /** Who has read it, oldest first (lists only; empty on a send or edit response). */
  readBy?: MessageReader[];
}

export interface MessageReader {
  userId: string;
  readerType: "STAFF" | "CLIENT";
  name: string | null;
  readAt: string;
}

export interface SendCaseMessagePayload {
  caseId: string;
  content: string;
  visibility: MessageVisibility;
  attachmentIds?: string[];
}
