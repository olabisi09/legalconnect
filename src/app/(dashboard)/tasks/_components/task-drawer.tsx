"use client";

import { useState } from "react";
import {
  RiArrowDownSLine,
  RiArrowLeftLine,
  RiArrowUpSLine,
  RiDeleteBinLine,
  RiEditLine,
  RiLoopLeftLine,
} from "@remixicon/react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer";
import {
  NativeSelect,
  NativeSelectOption,
} from "@/components/ui/native-select";
import { ConfirmDialog } from "@/app/(dashboard)/billing/_components/invoice-dialogs";
import { personName, useNameFor } from "@/app/(dashboard)/cases/_components/case-team";
import { CaseCell } from "@/app/(dashboard)/hearings/_components/case-cell";
import { useFirmDirectory } from "@/hooks/features/use-cases";
import {
  useAssignTask,
  useCreateTask,
  useDeleteTask,
  useSetTaskStatus,
  useSubtasks,
  useTask,
  useUpdateTask,
} from "@/hooks/features/use-tasks";
import { normalizeApiError } from "@/lib/error";
import { formatDateTimeString } from "@/lib/formatter";
import { cn } from "@/lib/utils";
import { TASK_STATUSES, Task, TaskStatus } from "@/types/task";
import { TaskFormDialog } from "./task-form-dialog";
import {
  STATUS_LABEL,
  SubtaskProgress,
  TaskPriorityBadge,
  TaskStatusBadge,
  isOverdue,
} from "./task-parts";

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4 border-b border-border py-2 text-[13px] last:border-0">
      <span className="text-muted-foreground">{label}</span>
      <span className="min-w-0 text-right">{children}</span>
    </div>
  );
}

export function TaskDrawer({
  taskId,
  onOpenTask,
  onOpenChange,
}: {
  taskId: string | null;
  /** Open another task (a sub-task or the parent) in the same panel. */
  onOpenTask: (id: string) => void;
  onOpenChange: (open: boolean) => void;
}) {
  const { data: task, isLoading } = useTask(taskId);
  const { data: parent } = useTask(task?.parentTaskId ?? null);
  const nameFor = useNameFor();
  const directory = useFirmDirectory(!!taskId);
  const setStatus = useSetTaskStatus();
  const assign = useAssignTask();
  const update = useUpdateTask();
  const remove = useDeleteTask();
  const [editing, setEditing] = useState(false);
  const [confirm, setConfirm] = useState<
    { kind: "complete"; open: number } | { kind: "delete" } | null
  >(null);
  // Kept with the task it's about, so it doesn't follow you to a sub-task or the parent.
  const [errorFor, setErrorFor] = useState<{ id: string; message: string } | null>(null);
  const error = errorFor && errorFor.id === task?.id ? errorFor.message : null;
  const setError = (message: string | null) =>
    setErrorFor(message && task ? { id: task.id, message } : null);

  const changeStatus = (status: TaskStatus, confirmed = false) => {
    if (!task) return;
    setError(null);
    setStatus.mutate(
      { id: task.id, status, confirm: confirmed },
      {
        onError: (err) => {
          const e = normalizeApiError(err);
          // A parent with open sub-tasks: ask, then complete them all.
          if (e.errorCode === "OPEN_SUBTASKS") {
            const open = Number((e.data as { openSubtasks?: number })?.openSubtasks ?? 0);
            setConfirm({ kind: "complete", open });
          } else setError(e.message);
        },
      },
    );
  };

  const subtaskCount = task?.subtasks?.total ?? 0;

  return (
    <>
      <Drawer open={!!taskId} onOpenChange={onOpenChange} swipeDirection="right">
        <DrawerContent className="ml-auto h-full w-full max-w-lg rounded-none border-l border-border">
          {isLoading || !task ? (
            <div className="p-6 text-sm text-muted-foreground">Loading…</div>
          ) : (
            <>
              <DrawerHeader className="border-b border-border text-left">
                {task.parentTaskId ? (
                  <button
                    type="button"
                    onClick={() => onOpenTask(task.parentTaskId!)}
                    className="inline-flex w-fit items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
                  >
                    <RiArrowLeftLine className="size-3.5" />
                    Sub-task of {parent?.title ?? "…"}
                  </button>
                ) : (
                  <p className="font-plexmono text-[10.5px] uppercase tracking-wide text-primary">
                    § Task
                  </p>
                )}
                <DrawerTitle className="font-newsreader text-xl font-medium">
                  {task.title}
                </DrawerTitle>
                <DrawerDescription className="flex flex-wrap items-center gap-2 pt-1">
                  <TaskStatusBadge status={task.status} />
                  <TaskPriorityBadge priority={task.priority} />
                  {isOverdue(task) ? (
                    <span className="text-xs font-medium text-red-600">Overdue</span>
                  ) : null}
                </DrawerDescription>
              </DrawerHeader>

              <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
                <div className="flex flex-wrap gap-2">
                  <Button variant="outline" size="sm" onClick={() => setEditing(true)}>
                    <RiEditLine />
                    Edit
                  </Button>
                  {task.parentTaskId ? (
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={update.isPending}
                      onClick={() =>
                        update.mutate(
                          { id: task.id, detachFromParent: true },
                          { onError: (err) => setError(normalizeApiError(err).message) },
                        )
                      }
                    >
                      <RiLoopLeftLine />
                      Make it a separate task
                    </Button>
                  ) : null}
                  <Button
                    variant="outline"
                    size="sm"
                    className="text-destructive hover:text-destructive"
                    onClick={() => {
                      // A task with sub-tasks can't be deleted; say so rather than offer it.
                      if (subtaskCount) {
                        setError(
                          `This task has ${subtaskCount} sub-task${subtaskCount === 1 ? "" : "s"}. Delete them or make them separate tasks first.`,
                        );
                        return;
                      }
                      setError(null);
                      setConfirm({ kind: "delete" });
                    }}
                  >
                    <RiDeleteBinLine />
                    Delete
                  </Button>
                </div>

                {error ? (
                  <p className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
                    {error}
                  </p>
                ) : null}

                <div className="rounded-[3px] border border-border px-4 py-2">
                  <Fact label="Status">
                    <NativeSelect
                      aria-label="Status"
                      value={task.status}
                      disabled={setStatus.isPending}
                      onChange={(e) => changeStatus(e.target.value as TaskStatus)}
                    >
                      {TASK_STATUSES.map((s) => (
                        <NativeSelectOption key={s} value={s}>
                          {STATUS_LABEL[s]}
                        </NativeSelectOption>
                      ))}
                    </NativeSelect>
                  </Fact>
                  <Fact label="Assigned to">
                    <NativeSelect
                      aria-label="Assigned to"
                      value={task.assigneeId ?? ""}
                      disabled={assign.isPending}
                      onChange={(e) => {
                        setError(null);
                        assign.mutate(
                          { id: task.id, assigneeId: e.target.value || null },
                          { onError: (err) => setError(normalizeApiError(err).message) },
                        );
                      }}
                    >
                      <NativeSelectOption value="">Nobody</NativeSelectOption>
                      {(directory.data?.data ?? []).map((u) => (
                        <NativeSelectOption key={u.id} value={u.id}>
                          {personName(u)}
                        </NativeSelectOption>
                      ))}
                    </NativeSelect>
                  </Fact>
                  <Fact label="Due">
                    <span className={cn(isOverdue(task) && "font-medium text-red-600")}>
                      {task.dueDate ? formatDateTimeString(task.dueDate) : "—"}
                    </span>
                  </Fact>
                  <Fact label="Case">
                    {task.caseId ? <CaseCell caseId={task.caseId} /> : "—"}
                  </Fact>
                  <Fact label="Created by">
                    {personName(nameFor(task.ownerId)) ?? "—"}
                  </Fact>
                  {task.completedAt ? (
                    <Fact label="Completed">{formatDateTimeString(task.completedAt)}</Fact>
                  ) : null}
                </div>

                {task.description ? (
                  <p className="whitespace-pre-wrap text-[13px] leading-relaxed text-muted-foreground">
                    {task.description}
                  </p>
                ) : null}

                {/* Sub-tasks go one level deep: a sub-task can't have its own. */}
                {!task.parentTaskId ? (
                  <Subtasks parent={task} onOpenTask={onOpenTask} />
                ) : null}
              </div>

              <DrawerFooter className="border-t border-border">
                <DrawerClose render={<Button variant="outline">Close</Button>} />
              </DrawerFooter>
            </>
          )}
        </DrawerContent>
      </Drawer>

      {task ? (
        <>
          <TaskFormDialog
            key={editing ? `edit-${task.id}` : "closed"}
            task={task}
            open={editing}
            onOpenChange={setEditing}
          />
          <ConfirmDialog
            open={confirm?.kind === "complete"}
            onOpenChange={(o) => !o && setConfirm(null)}
            title="Complete with open sub-tasks?"
            description={
              confirm?.kind === "complete" && confirm.open === 1
                ? "1 sub-task is still open. It'll be marked done too."
                : `${confirm?.kind === "complete" && confirm.open ? confirm.open : "Some"} sub-tasks are still open. They'll be marked done too.`
            }
            confirmLabel="Complete all"
            pendingLabel="Completing…"
            isPending={setStatus.isPending}
            onConfirm={async () => changeStatus("DONE", true)}
          />
          <ConfirmDialog
            open={confirm?.kind === "delete"}
            onOpenChange={(o) => !o && setConfirm(null)}
            title="Delete this task?"
            description="This can't be undone."
            confirmLabel="Delete"
            pendingLabel="Deleting…"
            isPending={remove.isPending}
            danger
            onConfirm={async () => {
              try {
                await remove.mutateAsync(task.id);
                if (task.parentTaskId) onOpenTask(task.parentTaskId);
                else onOpenChange(false);
              } catch (err) {
                const e = normalizeApiError(err);
                setError(
                  e.errorCode === "HAS_SUBTASKS"
                    ? "This task still has sub-tasks. Delete them or make them separate tasks first."
                    : e.message,
                );
              }
            }}
          />
        </>
      ) : null}
    </>
  );
}

function Subtasks({
  parent,
  onOpenTask,
}: {
  parent: Task;
  onOpenTask: (id: string) => void;
}) {
  const { data, isLoading } = useSubtasks(parent.id);
  const nameFor = useNameFor();
  const create = useCreateTask();
  const update = useUpdateTask();
  const setStatus = useSetTaskStatus();
  const [title, setTitle] = useState("");
  const [error, setError] = useState<string | null>(null);
  const subtasks = data?.data ?? [];
  const busy = update.isPending || setStatus.isPending;

  const add = () => {
    if (!title.trim()) return;
    setError(null);
    const last = Math.max(0, ...subtasks.map((s, i) => s.position ?? i));
    create.mutate(
      // The sub-task takes the parent's case; sending one could only conflict.
      { title: title.trim(), parentTaskId: parent.id, position: last + 1 },
      {
        onSuccess: () => setTitle(""),
        onError: (err) => setError(normalizeApiError(err).message),
      },
    );
  };

  /** Swap with the neighbour, then renumber so positions are always 0..n-1. */
  const move = async (index: number, by: -1 | 1) => {
    const order = subtasks.slice();
    const [item] = order.splice(index, 1);
    order.splice(index + by, 0, item);
    setError(null);
    try {
      for (const [i, s] of order.entries()) {
        if (s.position !== i) await update.mutateAsync({ id: s.id, position: i });
      }
    } catch (err) {
      setError(normalizeApiError(err).message);
    }
  };

  return (
    <section className="space-y-2">
      <div className="flex items-center justify-between gap-3">
        <p className="font-plexmono text-[10px] uppercase tracking-wide text-muted-foreground">
          Sub-tasks
        </p>
        <SubtaskProgress subtasks={parent.subtasks} />
      </div>

      {isLoading ? (
        <p className="text-sm text-muted-foreground">Loading…</p>
      ) : subtasks.length ? (
        <ul className="divide-y rounded-[3px] border border-border">
          {subtasks.map((s, i) => {
            const done = s.status === "DONE";
            const cancelled = s.status === "CANCELLED";
            return (
              <li key={s.id} className="flex items-center gap-2 px-3 py-2 text-[13px]">
                <Checkbox
                  checked={done}
                  disabled={busy || cancelled}
                  aria-label={done ? `Mark ${s.title} not done` : `Mark ${s.title} done`}
                  onCheckedChange={(v: boolean) =>
                    setStatus.mutate(
                      { id: s.id, status: v ? "DONE" : "TODO" },
                      { onError: (err) => setError(normalizeApiError(err).message) },
                    )
                  }
                />
                <button
                  type="button"
                  onClick={() => onOpenTask(s.id)}
                  className={cn(
                    "min-w-0 flex-1 truncate text-left hover:underline",
                    (done || cancelled) && "text-muted-foreground line-through",
                  )}
                >
                  {s.title}
                </button>
                {s.assigneeId ? (
                  <span className="hidden shrink-0 text-xs text-muted-foreground sm:inline">
                    {personName(nameFor(s.assigneeId))}
                  </span>
                ) : null}
                {s.status === "IN_PROGRESS" ? <TaskStatusBadge status={s.status} /> : null}
                <div className="flex shrink-0">
                  <Button
                    size="icon-sm"
                    variant="ghost"
                    aria-label={`Move ${s.title} up`}
                    disabled={busy || i === 0}
                    onClick={() => move(i, -1)}
                  >
                    <RiArrowUpSLine />
                  </Button>
                  <Button
                    size="icon-sm"
                    variant="ghost"
                    aria-label={`Move ${s.title} down`}
                    disabled={busy || i === subtasks.length - 1}
                    onClick={() => move(i, 1)}
                  >
                    <RiArrowDownSLine />
                  </Button>
                </div>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="text-[13px] text-muted-foreground">
          No sub-tasks. Break the work into steps below.
        </p>
      )}

      <div className="flex gap-2">
        <Input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              add();
            }
          }}
          placeholder="Add a sub-task"
          aria-label="New sub-task title"
          maxLength={255}
        />
        <Button variant="outline" onClick={add} disabled={!title.trim() || create.isPending}>
          {create.isPending ? "Adding…" : "Add"}
        </Button>
      </div>
      {error ? <p className="text-xs text-destructive">{error}</p> : null}
    </section>
  );
}
