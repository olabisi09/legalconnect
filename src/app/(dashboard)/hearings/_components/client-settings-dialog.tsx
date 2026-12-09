"use client";

import { useState } from "react";
import { toast } from "sonner";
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
import { Switch } from "@/components/ui/switch";
import {
  ReminderScheduleEditor,
  formatReminderSchedule,
  reminderScheduleProblem,
  sortReminderSchedule,
} from "@/components/reminder-schedule";
import { useUpdateHearingClientSettings } from "@/hooks/features/use-hearings";
import { useFirmSecurity } from "@/hooks/features/use-settings";
import { normalizeApiError } from "@/lib/error";
import { useAuthStore } from "@/store/auth-store";
import type { Hearing, ReminderOffset } from "@/types/hearing";

/** What clients see of a hearing in the drawer, with a button to change it. */
export function ClientPortalCard({ hearing, canEdit }: { hearing: Hearing; canEdit: boolean }) {
  const [open, setOpen] = useState(false);
  const visible = hearing.clientVisible ?? true;
  const reminders = visible && (hearing.clientReminders ?? true);

  return (
    <div className="mt-4 rounded-[3px] border border-border p-4">
      <div className="flex items-center justify-between gap-3">
        <p className="font-plexmono text-[10px] uppercase tracking-wide text-muted-foreground">Client portal</p>
        {canEdit ? (
          <Button variant="outline" size="xs" onClick={() => setOpen(true)}>
            Change
          </Button>
        ) : null}
      </div>
      <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-[13px]">
        <dt className="text-muted-foreground">Clients see it</dt>
        <dd>{visible ? "Yes" : "No"}</dd>
        <dt className="text-muted-foreground">Reminders</dt>
        <dd>
          {reminders ? formatReminderSchedule(hearing.clientReminderSchedule) : "Off"}
          {reminders && hearing.clientReminderScheduleSource === "FIRM" ? (
            <span className="text-muted-foreground"> (the firm&apos;s times)</span>
          ) : null}
        </dd>
      </dl>
      {open ? <ClientSettingsDialog hearing={hearing} onClose={() => setOpen(false)} /> : null}
    </div>
  );
}

function ClientSettingsDialog({ hearing, onClose }: { hearing: Hearing; onClose: () => void }) {
  const update = useUpdateHearingClientSettings();
  const orgId = useAuthStore((s) => s.user?.orgId);
  const { data: firmSettings } = useFirmSecurity(orgId);
  const firmSchedule = firmSettings?.clientHearingReminders ?? [];

  const [visible, setVisible] = useState(hearing.clientVisible ?? true);
  const [reminders, setReminders] = useState(hearing.clientReminders ?? true);
  const [ownSchedule, setOwnSchedule] = useState<ReminderOffset[] | null>(
    hearing.clientReminderScheduleSource === "HEARING" ? (hearing.clientReminderSchedule ?? []) : null,
  );
  const [problem, setProblem] = useState<string | null>(null);

  const save = async () => {
    const remind = visible && reminders;
    if (remind && ownSchedule) {
      const local = reminderScheduleProblem(ownSchedule);
      if (local) return setProblem(local);
    }
    setProblem(null);
    try {
      await update.mutateAsync({
        id: hearing.id,
        clientVisible: visible,
        clientReminders: remind,
        ...(remind
          ? ownSchedule
            ? { clientReminderSchedule: sortReminderSchedule(ownSchedule) }
            : { useFirmReminderSchedule: true }
          : {}),
      });
      toast.success("Client settings saved");
      onClose();
    } catch (e) {
      setProblem(normalizeApiError(e).message);
    }
  };

  return (
    <Dialog open onOpenChange={(o) => (o ? null : onClose())}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Client portal</DialogTitle>
          <DialogDescription>
            Whether the case&apos;s clients see this hearing, and when they&apos;re reminded. Changing the date
            later sets the reminders again for the new date.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <label className="flex items-center justify-between gap-3 text-[13px]">
            <span>Show this hearing to the case&apos;s clients</span>
            <Switch checked={visible} onCheckedChange={(v: boolean) => setVisible(v)} />
          </label>
          <label className="flex items-center justify-between gap-3 text-[13px]">
            <span className={visible ? "" : "text-muted-foreground"}>Remind them before it</span>
            <Switch
              checked={visible && reminders}
              disabled={!visible}
              onCheckedChange={(v: boolean) => setReminders(v)}
            />
          </label>
          {visible && reminders ? (
            ownSchedule ? (
              <div className="space-y-2">
                <ReminderScheduleEditor value={ownSchedule} onChange={setOwnSchedule} />
                <button
                  type="button"
                  className="text-xs text-primary underline underline-offset-2"
                  onClick={() => setOwnSchedule(null)}
                >
                  Use the firm&apos;s times instead
                </button>
              </div>
            ) : (
              <p className="text-xs text-muted-foreground">
                The firm&apos;s times: {formatReminderSchedule(firmSchedule)}.{" "}
                <button
                  type="button"
                  className="text-primary underline underline-offset-2"
                  onClick={() => setOwnSchedule(firmSchedule.length ? firmSchedule : [{ amount: 1, unit: "DAYS" }])}
                >
                  Set different times for this hearing
                </button>
              </p>
            )
          ) : null}
          {problem ? <p className="text-xs text-destructive">{problem}</p> : null}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={update.isPending}>
            Cancel
          </Button>
          <AppButton loading={update.isPending} loadingText="Saving…" onClick={save}>
            Save
          </AppButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
