"use client";

import { useState } from "react";
import { RiAddLine, RiMailSendLine } from "@remixicon/react";
import { toast } from "sonner";
import { AppButton } from "@/components/app-button";
import { Badge } from "@/components/ui/badge";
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
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import { ConfirmDialog } from "@/app/(dashboard)/billing/_components/invoice-dialogs";
import {
  useAddSchedule,
  usePauseSchedule,
  useRemoveSchedule,
  useReportSchedules,
  useResumeSchedule,
  useRunScheduleNow,
  useUpdateSchedule,
} from "@/hooks/features/use-reports";
import { normalizeApiError } from "@/lib/error";
import { formatDateTimeString } from "@/lib/formatter";
import type { Frequency, ReportFormat, ReportSchedule } from "@/types/report";

const DAYS = ["MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY", "SUNDAY"];
const dayLabel = (d: string) => d.charAt(0) + d.slice(1).toLowerCase();

function scheduleError(err: unknown) {
  const e = normalizeApiError(err);
  if (e.errorCode === "INVALID_SCHEDULE") {
    const field = (e.data as { field?: string } | undefined)?.field;
    return field ? `${e.message} (${field})` : e.message;
  }
  if (e.errorCode === "REPORT_NOT_EDITABLE") return "Only the report's creator or an admin can schedule it.";
  if (e.status === 409) return "Emailed reports are turned off for the firm. An admin can turn them on in Email settings.";
  return e.message;
}

/** Emailing a saved report on a schedule. Each run covers the previous full period. */
export function ReportSchedules({ reportId }: { reportId: string }) {
  const { data, isLoading } = useReportSchedules(reportId);
  const pause = usePauseSchedule();
  const resume = useResumeSchedule();
  const runNow = useRunScheduleNow();
  const remove = useRemoveSchedule();
  const [editing, setEditing] = useState<ReportSchedule | "new" | null>(null);
  const [removing, setRemoving] = useState<ReportSchedule | null>(null);
  const [error, setError] = useState<string | null>(null);
  const schedules = data ?? [];
  const onError = (err: unknown) => setError(scheduleError(err));

  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="font-medium">Email schedule</h2>
          <p className="text-xs text-muted-foreground">
            Each email covers the previous full period: yesterday, last week or last month.
          </p>
        </div>
        <Button size="sm" variant="outline" onClick={() => setEditing("new")}>
          <RiAddLine />
          Add a schedule
        </Button>
      </div>
      {error ? <p className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p> : null}
      {isLoading ? (
        <p className="text-sm text-muted-foreground">Loading…</p>
      ) : schedules.length === 0 ? (
        <p className="rounded-lg border py-6 text-center text-sm text-muted-foreground">Not emailed to anyone yet.</p>
      ) : (
        <div className="divide-y rounded-lg border">
          {schedules.map((s) => (
            <div key={s.id} className="flex flex-wrap items-start gap-3 px-4 py-3 text-sm">
              <div className="min-w-0 flex-1 space-y-0.5">
                <p className="font-medium">
                  {s.description ?? s.cronExpression} · {s.format}
                  {!s.active ? <Badge variant="outline" className="ml-2">Paused</Badge> : null}
                </p>
                <p className="truncate text-xs text-muted-foreground">To {s.recipients.join(", ")}</p>
                <p className="text-xs text-muted-foreground">
                  {s.active && s.nextRunAt ? `Next: ${formatDateTimeString(s.nextRunAt)}` : "Not running"}
                  {s.lastRunAt
                    ? ` · Last: ${formatDateTimeString(s.lastRunAt)}${s.lastRunStatus ? ` (${s.lastRunStatus.toLowerCase()})` : ""}`
                    : ""}
                </p>
                {s.lastRunMessage ? <p className="text-xs text-muted-foreground">{s.lastRunMessage}</p> : null}
              </div>
              <div className="flex flex-wrap gap-1">
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={runNow.isPending}
                  onClick={() => {
                    setError(null);
                    runNow.mutate(s.id, {
                      onSuccess: (r) => toast.success(r.lastRunMessage ?? "Test email sent"),
                      onError,
                    });
                  }}
                >
                  <RiMailSendLine />
                  Send a test now
                </Button>
                <Button size="sm" variant="ghost" onClick={() => setEditing(s)}>
                  Change
                </Button>
                {s.active ? (
                  <Button size="sm" variant="ghost" disabled={pause.isPending} onClick={() => { setError(null); pause.mutate(s.id, { onError }); }}>
                    Pause
                  </Button>
                ) : (
                  <Button size="sm" variant="ghost" disabled={resume.isPending} onClick={() => { setError(null); resume.mutate(s.id, { onError }); }}>
                    Resume
                  </Button>
                )}
                <Button size="sm" variant="ghost" className="text-destructive hover:text-destructive" onClick={() => setRemoving(s)}>
                  Delete
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}

      <ScheduleDialog
        key={editing === null ? "closed" : editing === "new" ? "new" : editing.id}
        reportId={reportId}
        schedule={editing && editing !== "new" ? editing : undefined}
        open={editing !== null}
        onOpenChange={(o) => !o && setEditing(null)}
      />
      <ConfirmDialog
        open={!!removing}
        onOpenChange={(o) => !o && setRemoving(null)}
        title="Delete this schedule?"
        description="Nobody will be emailed this report on this schedule any more."
        confirmLabel="Delete"
        pendingLabel="Deleting…"
        isPending={remove.isPending}
        danger
        onConfirm={async () => {
          try {
            await remove.mutateAsync(removing!.id);
          } catch (err) {
            onError(err);
          }
        }}
      />
    </section>
  );
}

function ScheduleDialog({
  reportId,
  schedule: s,
  open,
  onOpenChange,
}: {
  reportId: string;
  schedule?: ReportSchedule;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const add = useAddSchedule();
  const update = useUpdateSchedule();
  const [frequency, setFrequency] = useState<Frequency>(s?.frequency ?? "WEEKLY");
  const [dayOfWeek, setDayOfWeek] = useState(s?.dayOfWeek ?? "MONDAY");
  const [dayOfMonth, setDayOfMonth] = useState(s?.dayOfMonth ?? 1);
  const [time, setTime] = useState(s?.time ?? "08:00");
  const [format, setFormat] = useState<ReportFormat>(s?.format ?? "PDF");
  const [recipients, setRecipients] = useState((s?.recipients ?? []).join(", "));
  const [error, setError] = useState<string | null>(null);
  const pending = add.isPending || update.isPending;
  // The firm's own time zone; a cron schedule switched to a simple one moves to it.
  const timezone = s?.timezone && s.frequency ? s.timezone : "Africa/Lagos";

  const submit = () => {
    const list = recipients
      .split(/[\s,;]+/)
      .map((r) => r.trim())
      .filter(Boolean);
    if (!list.length) {
      setError("Add at least one email address.");
      return;
    }
    setError(null);
    const payload = {
      recipients: list,
      format,
      frequency,
      dayOfWeek: frequency === "WEEKLY" ? dayOfWeek : undefined,
      dayOfMonth: frequency === "MONTHLY" ? dayOfMonth : undefined,
      time,
      timezone,
    };
    const opts = { onSuccess: () => onOpenChange(false), onError: (err: unknown) => setError(scheduleError(err)) };
    if (s) update.mutate({ scheduleId: s.id, ...payload }, opts);
    else add.mutate({ id: reportId, ...payload }, opts);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{s ? "Change the schedule" : "Email this report on a schedule"}</DialogTitle>
          <DialogDescription>
            {s && !s.frequency
              ? `This schedule uses a cron expression (${s.cronExpression}); saving here replaces it with the times below.`
              : "Times are Lagos time."}
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="sch-freq">How often</Label>
              <NativeSelect id="sch-freq" className="w-full" value={frequency} onChange={(e) => setFrequency(e.target.value as Frequency)}>
                <NativeSelectOption value="DAILY">Every day</NativeSelectOption>
                <NativeSelectOption value="WEEKLY">Every week</NativeSelectOption>
                <NativeSelectOption value="MONTHLY">Every month</NativeSelectOption>
              </NativeSelect>
            </div>
            {frequency === "WEEKLY" ? (
              <div className="space-y-1.5">
                <Label htmlFor="sch-dow">On</Label>
                <NativeSelect id="sch-dow" className="w-full" value={dayOfWeek} onChange={(e) => setDayOfWeek(e.target.value)}>
                  {DAYS.map((d) => (
                    <NativeSelectOption key={d} value={d}>{dayLabel(d)}</NativeSelectOption>
                  ))}
                </NativeSelect>
              </div>
            ) : frequency === "MONTHLY" ? (
              <div className="space-y-1.5">
                <Label htmlFor="sch-dom">On day</Label>
                <NativeSelect id="sch-dom" className="w-full" value={String(dayOfMonth)} onChange={(e) => setDayOfMonth(Number(e.target.value))}>
                  {Array.from({ length: 28 }, (_, i) => i + 1).map((d) => (
                    <NativeSelectOption key={d} value={String(d)}>{d}</NativeSelectOption>
                  ))}
                </NativeSelect>
              </div>
            ) : (
              <div />
            )}
            <div className="space-y-1.5">
              <Label htmlFor="sch-time">At</Label>
              <Input id="sch-time" type="time" value={time} onChange={(e) => setTime(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="sch-format">As</Label>
              <NativeSelect id="sch-format" className="w-full" value={format} onChange={(e) => setFormat(e.target.value as ReportFormat)}>
                <NativeSelectOption value="PDF">PDF</NativeSelectOption>
                <NativeSelectOption value="XLSX">Excel (XLSX)</NativeSelectOption>
                <NativeSelectOption value="CSV">CSV</NativeSelectOption>
              </NativeSelect>
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="sch-to">Email to</Label>
            <Textarea
              id="sch-to"
              value={recipients}
              onChange={(e) => setRecipients(e.target.value)}
              placeholder="name@firm.com, another@firm.com"
            />
            <p className="text-xs text-muted-foreground">Separate addresses with commas. Up to 50.</p>
          </div>
          {error ? <p className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p> : null}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={pending}>
            Cancel
          </Button>
          <AppButton loading={pending} loadingText="Saving…" onClick={submit}>
            {s ? "Save" : "Add schedule"}
          </AppButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
