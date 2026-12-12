"use client";

import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import type { Task, TaskPriority, TaskStatus } from "@/types/task";

export const STATUS_LABEL: Record<TaskStatus, string> = {
  TODO: "To do",
  IN_PROGRESS: "In progress",
  DONE: "Done",
  CANCELLED: "Cancelled",
};

const STATUS_CLASS: Record<TaskStatus, string> = {
  TODO: "bg-slate-100 text-slate-700",
  IN_PROGRESS: "bg-blue-100 text-blue-800",
  DONE: "bg-green-100 text-green-800",
  CANCELLED: "bg-muted text-muted-foreground line-through",
};

export const PRIORITY_LABEL: Record<TaskPriority, string> = {
  LOW: "Low",
  MEDIUM: "Medium",
  HIGH: "High",
  URGENT: "Urgent",
};

const PRIORITY_CLASS: Record<TaskPriority, string> = {
  LOW: "border-slate-200 text-slate-600",
  MEDIUM: "border-blue-200 text-blue-700",
  HIGH: "border-orange-200 text-orange-700",
  URGENT: "border-red-200 bg-red-50 text-red-700",
};

export function TaskStatusBadge({ status }: { status: TaskStatus }) {
  return <Badge className={STATUS_CLASS[status]}>{STATUS_LABEL[status]}</Badge>;
}

export function TaskPriorityBadge({ priority }: { priority: TaskPriority }) {
  return (
    <Badge variant="outline" className={PRIORITY_CLASS[priority]}>
      {PRIORITY_LABEL[priority]}
    </Badge>
  );
}

/** "3 of 5 done" with a thin bar; nothing for a task without sub-tasks. */
export function SubtaskProgress({
  subtasks,
  className,
}: {
  subtasks: Task["subtasks"] | undefined;
  className?: string;
}) {
  if (!subtasks?.total) return null;
  const pct = Math.round((subtasks.done / subtasks.total) * 100);
  return (
    <div className={cn("flex items-center gap-2", className)}>
      <div
        className="h-1.5 w-16 overflow-hidden rounded-full bg-muted"
        role="progressbar"
        aria-valuenow={subtasks.done}
        aria-valuemin={0}
        aria-valuemax={subtasks.total}
        aria-label="Sub-tasks done"
      >
        <div className="h-full bg-green-600" style={{ width: `${pct}%` }} />
      </div>
      <span className="whitespace-nowrap text-xs text-muted-foreground">
        {subtasks.done} of {subtasks.total} done
      </span>
    </div>
  );
}

/** Past due and not finished. */
export const isOverdue = (t: Pick<Task, "dueDate" | "status">) =>
  !!t.dueDate &&
  t.status !== "DONE" &&
  t.status !== "CANCELLED" &&
  new Date(t.dueDate).getTime() < Date.now();
