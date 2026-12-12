"use client";

import { useState } from "react";
import { AppButton } from "@/components/app-button";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  NativeSelect,
  NativeSelectOption,
} from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import { useFirmDirectory } from "@/hooks/features/use-cases";
import { useCreateTask, useUpdateTask } from "@/hooks/features/use-tasks";
import { normalizeApiError } from "@/lib/error";
import { fromDateTimeLocal, toDateTimeLocal } from "@/lib/formatter";
import { personName } from "@/app/(dashboard)/cases/_components/case-team";
import { CasePicker } from "@/app/(dashboard)/hearings/_components/case-picker";
import { TASK_PRIORITIES, Task, TaskPriority } from "@/types/task";
import { PRIORITY_LABEL } from "./task-parts";

/** New task, or edit one (title, description, due date, priority). Mount with a key per open. */
export function TaskFormDialog({
  task,
  open,
  onOpenChange,
  onCreated,
  defaultCaseId,
}: {
  /** Editing this task; leave out to create one. */
  task?: Task;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreated?: (task: Task) => void;
  /** New task on this case (the case page's Tasks tab). */
  defaultCaseId?: string;
}) {
  const editing = !!task;
  const create = useCreateTask();
  const update = useUpdateTask();
  const directory = useFirmDirectory(open && !editing);
  const [title, setTitle] = useState(task?.title ?? "");
  const [description, setDescription] = useState(task?.description ?? "");
  const [due, setDue] = useState(toDateTimeLocal(task?.dueDate ?? undefined));
  const [priority, setPriority] = useState<TaskPriority>(task?.priority ?? "MEDIUM");
  const [assigneeId, setAssigneeId] = useState("");
  const [caseId, setCaseId] = useState(defaultCaseId ?? "");
  const [error, setError] = useState<string | null>(null);
  const pending = create.isPending || update.isPending;

  const submit = () => {
    if (!title.trim()) {
      setError("Give the task a title.");
      return;
    }
    setError(null);
    const common = {
      title: title.trim(),
      description: description.trim() || undefined,
      dueDate: due ? fromDateTimeLocal(due) : undefined,
      priority,
    };
    const onError = (err: unknown) => setError(normalizeApiError(err).message);
    if (editing) {
      update.mutate(
        { id: task.id, ...common },
        { onSuccess: () => onOpenChange(false), onError },
      );
    } else {
      create.mutate(
        {
          ...common,
          assigneeId: assigneeId || undefined,
          caseId: caseId || undefined,
        },
        {
          onSuccess: (created) => {
            onOpenChange(false);
            onCreated?.(created);
          },
          onError,
        },
      );
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{editing ? "Edit task" : "New task"}</DialogTitle>
          <DialogDescription>
            {editing
              ? "Assignee and status are changed in the task panel."
              : "Add sub-tasks from the task once it's created."}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="task-title">Title</Label>
            <Input
              id="task-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={255}
              autoFocus
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="task-description">Description (optional)</Label>
            <Textarea
              id="task-description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              maxLength={2000}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="task-due">Due (optional)</Label>
              <Input
                id="task-due"
                type="datetime-local"
                value={due}
                onChange={(e) => setDue(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="task-priority">Priority</Label>
              <NativeSelect
                id="task-priority"
                className="w-full"
                value={priority}
                onChange={(e) => setPriority(e.target.value as TaskPriority)}
              >
                {TASK_PRIORITIES.map((p) => (
                  <NativeSelectOption key={p} value={p}>
                    {PRIORITY_LABEL[p]}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
            </div>
          </div>
          {!editing ? (
            <>
              <div className="space-y-1.5">
                <Label htmlFor="task-assignee">Assign to (optional)</Label>
                <NativeSelect
                  id="task-assignee"
                  className="w-full"
                  value={assigneeId}
                  onChange={(e) => setAssigneeId(e.target.value)}
                >
                  <NativeSelectOption value="">Nobody yet</NativeSelectOption>
                  {(directory.data?.data ?? []).map((u) => (
                    <NativeSelectOption key={u.id} value={u.id}>
                      {personName(u)}
                    </NativeSelectOption>
                  ))}
                </NativeSelect>
              </div>
              <div className={defaultCaseId ? "hidden" : "space-y-1.5"}>
                <Label>Case (optional)</Label>
                <CasePicker
                  value={caseId}
                  onChange={setCaseId}
                  placeholder="Not tied to a case"
                  clearable
                />
              </div>
            </>
          ) : null}
          {error ? (
            <p className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
              {error}
            </p>
          ) : null}
        </div>

        <DialogFooter className="pt-2">
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={pending}
          >
            Cancel
          </Button>
          <AppButton loading={pending} loadingText="Saving…" onClick={submit}>
            {editing ? "Save" : "Create task"}
          </AppButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
