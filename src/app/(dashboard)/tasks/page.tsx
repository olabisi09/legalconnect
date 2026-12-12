"use client";

import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { RiAddLine } from "@remixicon/react";
import { AppButton } from "@/components/app-button";
import { DataTable } from "@/components/data-table";
import { TableColumnDef } from "@/components/data-table-features";
import { useTasks } from "@/hooks/features/use-tasks";
import { formatDateTimeString } from "@/lib/formatter";
import { cn } from "@/lib/utils";
import { personName, useNameFor } from "@/app/(dashboard)/cases/_components/case-team";
import { CaseCell } from "@/app/(dashboard)/hearings/_components/case-cell";
import type { Task, TaskView } from "@/types/task";
import { TaskDrawer } from "./_components/task-drawer";
import { TaskFormDialog } from "./_components/task-form-dialog";
import {
  SubtaskProgress,
  TaskPriorityBadge,
  TaskStatusBadge,
  isOverdue,
} from "./_components/task-parts";

const VIEWS: { value: TaskView; label: string }[] = [
  { value: "my", label: "My tasks" },
  { value: "team", label: "Team" },
  { value: "unassigned", label: "Unassigned" },
  { value: "overdue", label: "Overdue" },
  { value: "due-this-week", label: "Due this week" },
];

export default function TasksPage() {
  // Reads the URL's query (view, open task), so it renders inside Suspense.
  return (
    <Suspense fallback={null}>
      <TasksContent />
    </Suspense>
  );
}

function TasksContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const viewParam = searchParams.get("view") as TaskView | null;
  const view = VIEWS.some((v) => v.value === viewParam) ? viewParam! : "my";
  // The open task lives in the URL so it can be linked to.
  const openTaskId = searchParams.get("task");
  const setQuery = (next: { view?: TaskView; task?: string | null }) => {
    const q = new URLSearchParams(searchParams.toString());
    if (next.view) q.set("view", next.view);
    if (next.task) q.set("task", next.task);
    else if (next.task === null) q.delete("task");
    router.replace(`?${q.toString()}`, { scroll: false });
  };

  const [pageNumber, setPageNumber] = useState(0);
  const [pageSize, setPageSize] = useState(20);
  const [creating, setCreating] = useState(false);
  const { data, isLoading } = useTasks(view, pageNumber, pageSize);
  const nameFor = useNameFor();

  const columns: Array<TableColumnDef<Task>> = [
    {
      accessorKey: "title",
      header: "Task",
      cell: ({ row }) => (
        <div className="min-w-0 space-y-1">
          <p className="font-medium">{row.original.title}</p>
          <SubtaskProgress subtasks={row.original.subtasks} />
        </div>
      ),
    },
    {
      accessorKey: "status",
      header: "Status",
      cell: ({ row }) => <TaskStatusBadge status={row.original.status} />,
    },
    {
      accessorKey: "priority",
      header: "Priority",
      cell: ({ row }) => <TaskPriorityBadge priority={row.original.priority} />,
    },
    {
      accessorKey: "assigneeId",
      header: "Assigned to",
      cell: ({ row }) => (
        <span className="text-muted-foreground">
          {personName(nameFor(row.original.assigneeId)) ?? "—"}
        </span>
      ),
    },
    {
      accessorKey: "dueDate",
      header: "Due",
      cell: ({ row }) => (
        <span
          className={cn(
            "whitespace-nowrap font-plexmono text-[12px]",
            isOverdue(row.original) ? "font-medium text-red-600" : "text-muted-foreground",
          )}
        >
          {row.original.dueDate ? formatDateTimeString(row.original.dueDate) : "—"}
        </span>
      ),
    },
    {
      accessorKey: "caseId",
      header: "Case",
      cell: ({ row }) =>
        row.original.caseId ? <CaseCell caseId={row.original.caseId} /> : "—",
    },
  ];

  return (
    <div>
      <p className="font-plexmono text-[11px] font-semibold uppercase tracking-[0.14em] text-primary">
        Practice
      </p>
      <h1 className="mt-2 font-newsreader text-[28px] font-medium text-foreground">
        Tasks
      </h1>
      <p className="mt-1.5 max-w-xl text-sm text-muted-foreground">
        Work to do across the firm. Open a task to break it into sub-tasks.
      </p>

      <div className="mt-8 grid gap-4">
        <section className="flex flex-wrap items-center gap-2">
          <div className="flex gap-1" role="tablist" aria-label="Which tasks">
            {VIEWS.map((v) => (
              <button
                key={v.value}
                type="button"
                role="tab"
                aria-selected={view === v.value}
                onClick={() => {
                  setPageNumber(0);
                  setQuery({ view: v.value });
                }}
                className={cn(
                  "rounded-md px-3 py-1.5 text-sm transition-colors",
                  view === v.value
                    ? "bg-muted font-medium text-foreground"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {v.label}
              </button>
            ))}
          </div>
          <div className="ml-auto">
            <AppButton onClick={() => setCreating(true)}>
              <RiAddLine />
              New task
            </AppButton>
          </div>
        </section>

        <DataTable
          data={data?.data ?? []}
          columns={columns}
          loading={isLoading}
          emptyText="No tasks here."
          isRowClickable
          onRowClick={(row) => setQuery({ task: row.id })}
          pagination={{
            pageNumber,
            pageSize,
            onPageChange: setPageNumber,
            onPageSizeChange: setPageSize,
            totalItems: data?.pagination?.total ?? 0,
          }}
        />
      </div>

      <TaskFormDialog
        key={creating ? "new-open" : "new-closed"}
        open={creating}
        onOpenChange={setCreating}
        onCreated={(t) => setQuery({ task: t.id })}
      />
      <TaskDrawer
        taskId={openTaskId}
        onOpenTask={(id) => setQuery({ task: id })}
        onOpenChange={(o) => !o && setQuery({ task: null })}
      />
    </div>
  );
}
