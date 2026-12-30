import type { Timestamp } from "./common";
import type { UserSummary } from "./user";

export type NotificationType = "ASSIGNED" | "MENTIONED" | "COMMENTED" | "STATUS_CHANGED" | "DUE_SOON" | "OVERDUE";

export interface Notification {
  id: string;
  type: NotificationType;
  message: string;
  /** Null for system reminders such as deadlines. */
  actor: UserSummary | null;
  task: { id: string; key: string; title: string } | null;
  isRead: boolean;
  createdAt: Timestamp;
}
