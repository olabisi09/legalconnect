export const TASK_STATUSES = ["TODO", "IN_PROGRESS", "DONE", "CANCELLED"] as const;
export type TaskStatus = (typeof TASK_STATUSES)[number];

export const TASK_PRIORITIES = ["LOW", "MEDIUM", "HIGH", "URGENT"] as const;
export type TaskPriority = (typeof TASK_PRIORITIES)[number];

export interface Task {
  id: string;
  title: string;
  description: string | null;
  assigneeId: string | null;
  ownerId: string | null;
  dueDate: string | null;
  priority: TaskPriority;
  status: TaskStatus;
  caseId: string | null;
  /** The task this is a sub-task of; null for a top-level task. One level only. */
  parentTaskId: string | null;
  /** Order among the parent's sub-tasks, lowest first. */
  position: number | null;
  /** For a top-level task; cancelled sub-tasks aren't counted. */
  subtasks: { total: number; done: number };
  createdAt: string;
  updatedAt: string | null;
  completedAt: string | null;
}

/** Which list: GET /tasks/my, /team, /unassigned, /overdue, /due-this-week. */
export type TaskView = "my" | "team" | "unassigned" | "overdue" | "due-this-week";

export interface CreateTaskPayload {
  title: string;
  description?: string;
  assigneeId?: string;
  dueDate?: string;
  priority?: TaskPriority;
  caseId?: string;
  parentTaskId?: string;
  position?: number;
}

export interface UpdateTaskPayload {
  id: string;
  title?: string;
  description?: string;
  dueDate?: string;
  priority?: TaskPriority;
  parentTaskId?: string;
  detachFromParent?: boolean;
  position?: number;
}
