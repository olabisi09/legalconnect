export interface Notification {
  id: string;
  userId?: string;
  type: string;
  title: string;
  body: string;
  resourceType: string;
  resourceId: string;
  /** The case it's about, when there is one. */
  caseId?: string | null;
  isRead: boolean;
  readAt: string;
  createdAt: string;
}

export interface NotificationTypeInfo {
  type: string;
  label: string;
  group: string;
  /** False for types that always go out (approvals, system alerts). */
  canTurnOff: boolean;
}

export interface NotificationChannels {
  email: boolean;
  inApp: boolean;
}

export interface NotificationPreferences {
  userId: string;
  emailNotifications: boolean;
  inAppNotifications: boolean;
  types: Record<string, NotificationChannels>;
}

export interface NotificationPreferencesPatch {
  emailNotifications?: boolean;
  inAppNotifications?: boolean;
  types?: Record<string, Partial<NotificationChannels>>;
}
