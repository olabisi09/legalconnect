"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { AppButton } from "@/components/app-button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { CasePicker } from "@/app/(dashboard)/hearings/_components/case-picker";
import {
  useAddExpense,
  useAttachReceipt,
  useLogTime,
  useUpdateExpense,
  useUpdateTime,
} from "@/hooks/features/use-time";
import { formatMoney } from "@/lib/formatter";
import {
  EXPENSE_CATEGORIES,
  EXPENSE_CATEGORY_LABELS,
  type Expense,
  type ExpenseCategory,
  type TimeEntry,
} from "@/types/time";

type DialogProps = { open: boolean; onOpenChange: (open: boolean) => void };

const today = () => new Date().toISOString().slice(0, 10);
const PRIMARY = "bg-primary text-primary-foreground hover:bg-lc-stamp-dark";
const RECEIPT_TYPES = "application/pdf,image/*";
const MAX_RECEIPT_BYTES = 10 * 1024 * 1024;
/** Time is recorded in tenths of an hour: the backend takes multiples of 6 minutes. */
const MINUTE_STEPS = Array.from({ length: 10 }, (_, i) => i * 6);

function Field({
  id,
  label,
  required,
  hint,
  children,
}: {
  id?: string;
  label: string;
  required?: boolean;
  hint?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>
        {label}
        {required ? <span className="text-lc-stamp"> *</span> : null}
      </Label>
      {children}
      {hint ? <p className="text-xs text-muted-foreground">{hint}</p> : null}
    </div>
  );
}

function Footer({
  onCancel,
  onSubmit,
  isPending,
  label,
}: {
  onCancel: () => void;
  onSubmit: () => void;
  isPending: boolean;
  label: string;
}) {
  return (
    <DialogFooter className="pt-2">
      <Button type="button" variant="outline" onClick={onCancel} disabled={isPending}>
        Cancel
      </Button>
      <AppButton
        type="button"
        className={PRIMARY}
        loading={isPending}
        loadingText="Saving..."
        onClick={onSubmit}
      >
        {label}
      </AppButton>
    </DialogFooter>
  );
}

/** A sent-back entry is a draft with a rejection reason; show why before they edit it. */
function SentBackNote({ record }: { record: TimeEntry | Expense }) {
  if (!record.rejectionReason) return null;
  const withdrawn = record.rejectedBy === record.userId;
  return (
    <p className="rounded-[3px] bg-lc-stamp/10 px-3 py-2 text-xs text-lc-stamp">
      {withdrawn
        ? "Withdrawn"
        : `Sent back${record.rejectedByName ? ` by ${record.rejectedByName}` : ""}`}
      : {record.rejectionReason}
    </p>
  );
}

// ─── Time ──────────────────────────────────────────────────────────────────

export function TimeDialog({
  entry,
  caseId: fixedCaseId,
  open,
  onOpenChange,
}: DialogProps & {
  /** Editing an existing draft; otherwise logs new time. */
  entry?: TimeEntry;
  /** On a case's page the case is fixed. */
  caseId?: string;
}) {
  const editing = Boolean(entry);
  const [caseId, setCaseId] = useState(entry?.caseId ?? fixedCaseId ?? "");
  const [date, setDate] = useState(entry?.entryDate ?? today());
  const [hours, setHours] = useState(
    entry ? String(Math.floor(entry.durationMinutes / 60)) : "",
  );
  // Snap to the 6-minute grid, in case an older entry isn't on it.
  const [minutes, setMinutes] = useState(
    entry ? String(Math.round((entry.durationMinutes % 60) / 6) * 6 % 60) : "0",
  );
  const [description, setDescription] = useState(entry?.description ?? "");
  const [billable, setBillable] = useState(entry?.isBillable ?? true);
  const [rate, setRate] = useState(
    entry?.hourlyRate != null ? String(entry.hourlyRate) : "",
  );
  const [error, setError] = useState<string | null>(null);
  const logTime = useLogTime();
  const update = useUpdateTime();

  const submit = async () => {
    if (!caseId) return setError("Choose the case.");
    const total = (Number(hours) || 0) * 60 + (Number(minutes) || 0);
    if (!(total > 0) || !Number.isInteger(total))
      return setError("Enter how long you worked.");
    if (total % 6 !== 0)
      return setError("Time is recorded in 6-minute steps (tenths of an hour).");
    if (total > 24 * 60) return setError("One entry can't be more than 24 hours.");
    if (!description.trim()) return setError("Say what you worked on.");
    const hourly = rate.trim() === "" ? undefined : Number(rate);
    if (hourly !== undefined && !(hourly > 0))
      return setError("The rate must be above zero, or empty to use the usual rate.");
    setError(null);
    const payload = {
      entryDate: date,
      durationMinutes: total,
      description: description.trim(),
      isBillable: billable,
      hourlyRate: hourly,
    };
    if (entry) {
      await update.mutateAsync({ id: entry.id, ...payload });
      toast.success("Time updated");
    } else {
      await logTime.mutateAsync({ caseId, ...payload });
      toast.success("Time logged as a draft");
    }
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="font-newsreader text-xl font-medium">
            {editing ? "Edit time" : "Log time"}
          </DialogTitle>
          <DialogDescription>
            Saved as a draft. Submit it when it&apos;s ready for approval; approved
            billable time goes on the case&apos;s next invoice.
          </DialogDescription>
        </DialogHeader>
        {entry ? (
          <SentBackNote record={entry} />
        ) : null}
        {!fixedCaseId && !editing ? (
          <Field label="Case" required>
            <CasePicker value={caseId} onChange={setCaseId} />
          </Field>
        ) : null}
        <div className="grid grid-cols-[1fr_5rem_5rem] gap-3">
          <Field id="time-date" label="Date" required>
            <Input
              id="time-date"
              type="date"
              max={today()}
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          </Field>
          <Field id="time-hours" label="Hours" required>
            <Input
              id="time-hours"
              type="number"
              min={0}
              max={24}
              value={hours}
              onChange={(e) => setHours(e.target.value)}
            />
          </Field>
          <Field label="Minutes">
            <Select value={minutes} onValueChange={(v) => setMinutes(v as string)}>
              <SelectTrigger className="w-full" aria-label="Minutes">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {MINUTE_STEPS.map((m) => (
                  <SelectItem key={m} value={String(m)}>
                    {m}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
        </div>
        <p className="-mt-1 text-xs text-muted-foreground">
          Recorded in 6-minute steps (tenths of an hour).
        </p>
        <Field id="time-description" label="What you did" required>
          <Textarea
            id="time-description"
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </Field>
        <div className="grid items-end gap-3 sm:grid-cols-2">
          <div className="flex items-center justify-between gap-3 rounded-[3px] border border-border px-3 py-2.5">
            <Label htmlFor="time-billable">Billable to the client</Label>
            <Switch
              id="time-billable"
              checked={billable}
              onCheckedChange={(v) => setBillable(Boolean(v))}
            />
          </div>
          <Field
            id="time-rate"
            label="Hourly rate (optional)"
            hint="Empty uses the case's or the firm's rate."
          >
            <Input
              id="time-rate"
              type="number"
              min={0}
              step="0.01"
              value={rate}
              disabled={!billable}
              onChange={(e) => setRate(e.target.value)}
            />
          </Field>
        </div>
        {error ? <p className="text-xs font-medium text-destructive">{error}</p> : null}
        <Footer
          onCancel={() => onOpenChange(false)}
          onSubmit={submit}
          isPending={logTime.isPending || update.isPending}
          label={editing ? "Save" : "Log time"}
        />
      </DialogContent>
    </Dialog>
  );
}

// ─── Expenses ──────────────────────────────────────────────────────────────

export function ExpenseDialog({
  expense,
  caseId: fixedCaseId,
  open,
  onOpenChange,
}: DialogProps & { expense?: Expense; caseId?: string }) {
  const editing = Boolean(expense);
  const [caseId, setCaseId] = useState(expense?.caseId ?? fixedCaseId ?? "");
  const [date, setDate] = useState(expense?.entryDate ?? today());
  const [category, setCategory] = useState<ExpenseCategory>(
    expense?.category ?? "FILING_FEES",
  );
  const [amount, setAmount] = useState(expense ? String(expense.amount) : "");
  const [description, setDescription] = useState(expense?.description ?? "");
  const [billable, setBillable] = useState(expense?.billable ?? true);
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const add = useAddExpense();
  const update = useUpdateExpense();
  const attach = useAttachReceipt();

  const chooseFile = (f: File | null) => {
    if (f && f.size > MAX_RECEIPT_BYTES) {
      setError("The receipt must be 10 MB or smaller.");
      return;
    }
    setError(null);
    setFile(f);
  };

  const submit = async () => {
    if (!caseId) return setError("Choose the case.");
    const value = Number(amount);
    if (amount.trim() === "" || !(value > 0)) return setError("Enter an amount above zero.");
    if (!description.trim()) return setError("Say what the expense was for.");
    setError(null);
    const payload = {
      entryDate: date,
      category,
      amount: value,
      description: description.trim(),
      billable,
    };
    const saved = expense
      ? await update.mutateAsync({ id: expense.id, ...payload })
      : await add.mutateAsync({ caseId, ...payload });
    // The receipt goes on after the expense exists (it's stored as a case document).
    if (file) await attach.mutateAsync({ id: saved.id, file });
    toast.success(expense ? "Expense updated" : "Expense added as a draft");
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="font-newsreader text-xl font-medium">
            {editing ? "Edit expense" : "Add expense"}
          </DialogTitle>
          <DialogDescription>
            Money spent on the case. Saved as a draft; approved billable
            expenses go on the case&apos;s next invoice, untaxed.
          </DialogDescription>
        </DialogHeader>
        {expense ? (
          <SentBackNote record={expense} />
        ) : null}
        {!fixedCaseId && !editing ? (
          <Field label="Case" required>
            <CasePicker value={caseId} onChange={setCaseId} />
          </Field>
        ) : null}
        <div className="grid gap-3 sm:grid-cols-2">
          <Field id="expense-date" label="Date">
            <Input
              id="expense-date"
              type="date"
              max={today()}
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          </Field>
          <Field label="Category">
            <Select value={category} onValueChange={(v) => setCategory(v as ExpenseCategory)}>
              <SelectTrigger className="w-full">
                <SelectValue>
                  {(v: ExpenseCategory) => EXPENSE_CATEGORY_LABELS[v]}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                {EXPENSE_CATEGORIES.map((c) => (
                  <SelectItem key={c} value={c}>
                    {EXPENSE_CATEGORY_LABELS[c]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <Field id="expense-amount" label="Amount" required>
            <Input
              id="expense-amount"
              type="number"
              min={0}
              step="0.01"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
            />
          </Field>
          <div className="flex items-center justify-between gap-3 self-end rounded-[3px] border border-border px-3 py-2.5">
            <Label htmlFor="expense-billable">Bill to the client</Label>
            <Switch
              id="expense-billable"
              checked={billable}
              onCheckedChange={(v) => setBillable(Boolean(v))}
            />
          </div>
        </div>
        <Field id="expense-description" label="What it was for" required>
          <Textarea
            id="expense-description"
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </Field>
        <Field
          id="expense-receipt"
          label={expense?.receiptDocumentId ? "Replace receipt (optional)" : "Receipt (optional)"}
          hint="PDF or image, up to 10 MB."
        >
          <Input
            id="expense-receipt"
            type="file"
            accept={RECEIPT_TYPES}
            onChange={(e) => chooseFile(e.target.files?.[0] ?? null)}
          />
        </Field>
        {amount && Number(amount) > 0 && expense?.currency ? (
          <p className="font-plexmono text-xs text-muted-foreground">
            {formatMoney(Number(amount), expense.currency)}
          </p>
        ) : null}
        {error ? <p className="text-xs font-medium text-destructive">{error}</p> : null}
        <Footer
          onCancel={() => onOpenChange(false)}
          onSubmit={submit}
          isPending={add.isPending || update.isPending || attach.isPending}
          label={editing ? "Save" : "Add expense"}
        />
      </DialogContent>
    </Dialog>
  );
}
