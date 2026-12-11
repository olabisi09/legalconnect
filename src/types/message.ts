export type MessageVisibility = "INTERNAL" | "CLIENT";
export type MessageSenderType = "STAFF" | "CLIENT";

/** A message in a case thread, team chat or direct chat. */
export interface CaseMessage {
  id: string;
  caseId: string | null;
  conversationId?: string | null;
  senderId: string;
  senderName: string | null;
  content: string;
  isRead: boolean;
  readAt: string | null;
  attachmentIds: string[];
  /** Only the documents the signed-in person can open. */
  attachments?: { id: string; name: string }[];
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

/** Oldest first; ?before=<first id> pages back, ?after=<last id> gets newer ones. */
export interface MessagePage {
  data: CaseMessage[];
  hasOlder: boolean;
  hasNewer: boolean;
}

export interface MessageCursor {
  before?: string;
  after?: string;
}

export type InboxKind = "CASE" | "TEAM" | "DIRECT";

export interface InboxItem {
  kind: InboxKind;
  caseId?: string;
  conversationId?: string;
  teamId?: string;
  /** "CASE-2026-0001 · title", the team name, or the other person's name. */
  title: string;
  otherUser?: { id: string; name: string };
  lastMessage?: {
    preview: string;
    senderName: string | null;
    createdAt: string;
    visibility: MessageVisibility | null;
  } | null;
  unreadCount: number;
  hasUnreadFromClient?: boolean;
}

export interface InboxUnread {
  total: number;
  byKind: Partial<Record<InboxKind, number>>;
}

export interface ConversationDetail {
  id: string;
  kind: "TEAM" | "DIRECT";
  title: string;
  teamId: string | null;
  participants: { id: string; name: string }[];
  /** Nobody can post (the team is archived). */
  readOnly: boolean;
}
