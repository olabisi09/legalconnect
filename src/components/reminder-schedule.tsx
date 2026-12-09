"use client";

import { RiAddLine, RiCloseLine } from "@remixicon/react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { ReminderOffset, ReminderUnit } from "@/types/hearing";

/** The backend's limits: up to 5 reminders, each between 1 hour and 30 days before. */
export const MAX_REMINDERS = 5;
const HOURS: Record<ReminderUnit, number> = { HOURS: 1, DAYS: 24, WEEKS: 168 };
const MIN_HOURS = 1;
const MAX_HOURS = 30 * 24;

const UNIT_LABELS: Record<ReminderUnit, [string, string]> = {
  HOURS: ["hour", "hours"],
  DAYS: ["day", "days"],
  WEEKS: ["week", "weeks"],
};

const UNIT_ITEMS = (Object.keys(UNIT_LABELS) as ReminderUnit[]).map((u) => ({
  value: u,
  label: UNIT_LABELS[u][1],
}));

function offsetHours(o: ReminderOffset) {
  return o.amount * HOURS[o.unit];
}

/** "1 day", "3 hours". */
export function formatReminderOffset(o: ReminderOffset) {
  const [one, many] = UNIT_LABELS[o.unit];
  return `${o.amount} ${o.amount === 1 ? one : many}`;
}

/** "7 days and 1 day before", or "No reminders". */
export function formatReminderSchedule(schedule: ReminderOffset[] | null | undefined) {
  if (!schedule?.length) return "No reminders";
  const parts = schedule.map(formatReminderOffset);
  const list = parts.length > 1 ? `${parts.slice(0, -1).join(", ")} and ${parts.at(-1)}` : parts[0];
  return `${list} before`;
}

/** Furthest first, as the backend returns it. */
export function sortReminderSchedule(schedule: ReminderOffset[]) {
  return [...schedule].sort((a, b) => offsetHours(b) - offsetHours(a));
}

/** Checks the backend's rules before saving; returns a message, or null when it's fine. */
export function reminderScheduleProblem(schedule: ReminderOffset[]): string | null {
  if (schedule.length > MAX_REMINDERS) return `Up to ${MAX_REMINDERS} reminders.`;
  for (const o of schedule) {
    if (!Number.isInteger(o.amount) || o.amount < 1) return "Each reminder needs a whole number, 1 or more.";
    const h = offsetHours(o);
    if (h < MIN_HOURS || h > MAX_HOURS) return "Each reminder must be between 1 hour and 30 days before.";
  }
  const seen = new Set(schedule.map(offsetHours));
  if (seen.size !== schedule.length) return "Two reminders are set for the same time.";
  return null;
}

/** Rows of "[amount] [unit] before", with add and remove. */
export function ReminderScheduleEditor({
  value,
  onChange,
  disabled,
}: {
  value: ReminderOffset[];
  onChange: (next: ReminderOffset[]) => void;
  disabled?: boolean;
}) {
  const update = (index: number, change: Partial<ReminderOffset>) =>
    onChange(value.map((o, i) => (i === index ? { ...o, ...change } : o)));

  return (
    <div className="space-y-2">
      {value.length === 0 ? (
        <p className="text-[13px] text-muted-foreground">No reminders. Clients aren&apos;t reminded.</p>
      ) : null}
      {value.map((o, i) => (
        <div key={i} className="flex items-center gap-2">
          <Input
            type="number"
            min={1}
            step={1}
            value={Number.isNaN(o.amount) ? "" : o.amount}
            onChange={(e) => update(i, { amount: e.target.valueAsNumber })}
            disabled={disabled}
            className="w-20"
            aria-label={`Reminder ${i + 1} amount`}
          />
          <Select
            value={o.unit}
            onValueChange={(v) => update(i, { unit: v as ReminderUnit })}
            disabled={disabled}
            // Lets the trigger show "days" rather than the raw value.
            items={UNIT_ITEMS}
          >
            <SelectTrigger className="w-28" aria-label={`Reminder ${i + 1} unit`}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {UNIT_ITEMS.map((u) => (
                <SelectItem key={u.value} value={u.value}>
                  {u.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <span className="text-[13px] text-muted-foreground">before</span>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            onClick={() => onChange(value.filter((_, j) => j !== i))}
            disabled={disabled}
            aria-label={`Remove reminder ${i + 1}`}
          >
            <RiCloseLine />
          </Button>
        </div>
      ))}
      {value.length < MAX_REMINDERS ? (
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => onChange([...value, { amount: 1, unit: "DAYS" }])}
          disabled={disabled}
        >
          <RiAddLine className="mr-1 h-3.5 w-3.5" />
          Add a reminder
        </Button>
      ) : null}
    </div>
  );
}
