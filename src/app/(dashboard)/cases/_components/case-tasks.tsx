"use client";

import { useState } from "react";
import { RiAddLine } from "@remixicon/react";
import { Button } from "@/components/ui/button";
import { useCaseTasks } from "@/hooks/features/use-tasks";
import { normalizeApiError } from "@/lib/error";
import { formatDateTimeString } from "@/lib/formatter";
import { cn } from "@/lib/utils";
import { TaskDrawer } from "@/app/(dashboard)/tasks/_components/task-drawer";
import { TaskFormDialog } from "@/app/(dashboard)/tasks/_components/task-form-dialog";
import {
  SubtaskProgress,
  TaskPriorityBadge,
  TaskStatusBadge,
  isOverdue,
} from "@/app/(dashboard)/tasks/_components/task-parts";
import { personName, useNameFor } from "./case-team";

/** The case's tasks (its team only); sub-tasks show inside each task. */
export function CaseTasks({ caseId, canAdd }: { caseId: string; canAdd: boolean }) {
  const { data, isLoading, isError, error } = useCaseTasks(caseId);
  const nameFor = useNameFor();
  const [openId, setOpenId] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const tasks = data?.data ?? [];

  return (
    <div className="space-y-3">
      {canAdd ? (
        <div className="flex justify-end">
          <Button size="sm" variant="outline" onClick={() => setCreating(true)}>
            <RiAddLine />
            New task
          </Button>
        </div>
      ) : null}

      {isLoading ? (
        <p className="py-8 text-center text-sm text-muted-foreground">Loading tasks…</p>
      ) : isError ? (
        <p className="py-8 text-center text-sm text-muted-foreground">
          {normalizeApiError(error).status === 403
            ? "Tasks are for the case's team. Add yourself to the team to see them."
            : normalizeApiError(error).message}
        </p>
      ) : tasks.length === 0 ? (
        <p className="rounded-lg border py-8 text-center text-sm text-muted-foreground">
          No tasks on this case yet.
        </p>
      ) : (
        <div className="divide-y rounded-lg border">
          {tasks.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setOpenId(t.id)}
              className="flex w-full flex-wrap items-center gap-3 px-4 py-3 text-left text-sm hover:bg-muted/40"
            >
              <div className="min-w-0 flex-1 space-y-1">
                <p className="font-medium">{t.title}</p>
                <SubtaskProgress subtasks={t.subtasks} />
              </div>
              <span className="text-xs text-muted-foreground">
                {personName(nameFor(t.assigneeId)) ?? "Unassigned"}
              </span>
              {t.dueDate ? (
                <span
                  className={cn(
                    "font-plexmono text-[11px]",
                    isOverdue(t) ? "font-medium text-red-600" : "text-muted-foreground",
                  )}
                >
                  {formatDateTimeString(t.dueDate)}
                </span>
              ) : null}
              <TaskPriorityBadge priority={t.priority} />
              <TaskStatusBadge status={t.status} />
            </button>
          ))}
        </div>
      )}

      <TaskFormDialog
        key={creating ? "case-new-open" : "case-new-closed"}
        open={creating}
        onOpenChange={setCreating}
        defaultCaseId={caseId}
        onCreated={(t) => setOpenId(t.id)}
      />
      <TaskDrawer
        taskId={openId}
        onOpenTask={setOpenId}
        onOpenChange={(o) => !o && setOpenId(null)}
      />
    </div>
  );
}
