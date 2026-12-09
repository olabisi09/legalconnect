export interface Notification {
  id: string;
  userId?: string;
  type: string;
  title: string;
  body: string;
  resourceType: string;
  resourceId: string;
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
