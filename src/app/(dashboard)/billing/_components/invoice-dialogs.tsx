"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { AppButton } from "@/components/app-button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
import {
  useAddInvoiceLine,
  useCreateCreditNote,
  useCreateWriteOff,
  useIssueCreditMemo,
  useRecordInvoicePayment,
  useUpdateInvoice,
  useUpdateInvoiceLine,
} from "@/hooks/features/use-billing";
import { formatMoney } from "@/lib/formatter";
import {
  type Invoice,
  type InvoiceLineItem,
  type ManualLineType,
  MANUAL_LINE_TYPES,
  PAYMENT_METHOD_LABELS,
  RECORDABLE_PAYMENT_METHODS,
  type PaymentMethod,
} from "@/types/billing";

type DialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

const today = () => new Date().toISOString().slice(0, 10);

/** Positive number from a text input, or null. */
const toAmount = (value: string) => {
  const n = Number(value);
  return value.trim() !== "" && Number.isFinite(n) && n > 0 ? n : null;
};

function Field({
  id,
  label,
  children,
  hint,
}: {
  id?: string;
  label: string;
  children: React.ReactNode;
  hint?: string;
}) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      {children}
      {hint ? <p className="text-xs text-muted-foreground">{hint}</p> : null}
    </div>
  );
}

function DialogTitleText({ children }: { children: React.ReactNode }) {
  return (
    <DialogTitle className="font-newsreader text-xl font-medium">
      {children}
    </DialogTitle>
  );
}

const PRIMARY = "bg-primary text-primary-foreground hover:bg-lc-stamp-dark";
const DANGER = "bg-lc-stamp text-lc-paper hover:bg-lc-stamp-dark";

// ─── Confirm a lifecycle step (submit, approve, return, send) ──────────────

export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel,
  pendingLabel,
  isPending,
  onConfirm,
  danger,
}: DialogProps & {
  title: string;
  description: React.ReactNode;
  confirmLabel: string;
  pendingLabel: string;
  isPending: boolean;
  onConfirm: () => Promise<unknown>;
  danger?: boolean;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitleText>{title}</DialogTitleText>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        <DialogFooter className="pt-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={isPending}
          >
            Back
          </Button>
          <AppButton
            type="button"
            className={danger ? DANGER : PRIMARY}
            loading={isPending}
            loadingText={pendingLabel}
            onClick={async () => {
              await onConfirm();
              onOpenChange(false);
            }}
          >
            {confirmLabel}
          </AppButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ─── Cancel or void, with an optional reason that lands in the history ─────

export function ReasonDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel,
  pendingLabel,
  isPending,
  onConfirm,
}: DialogProps & {
  title: string;
  description: string;
  confirmLabel: string;
  pendingLabel: string;
  isPending: boolean;
  onConfirm: (reason?: string) => Promise<unknown>;
}) {
  const [reason, setReason] = useState("");

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitleText>{title}</DialogTitleText>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        <Field id="invoice-reason" label="Reason (optional)">
          <Textarea
            id="invoice-reason"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            rows={3}
            maxLength={1000}
          />
        </Field>
        <DialogFooter className="pt-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={isPending}
          >
            Back
          </Button>
          <AppButton
            type="button"
            className={DANGER}
            loading={isPending}
            loadingText={pendingLabel}
            onClick={async () => {
              await onConfirm(reason.trim() || undefined);
              setReason("");
              onOpenChange(false);
            }}
          >
            {confirmLabel}
          </AppButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ─── Record a payment received outside the online pay link ─────────────────

export function RecordPaymentDialog({
  invoice,
  open,
  onOpenChange,
}: DialogProps & { invoice: Invoice }) {
  const [method, setMethod] = useState<PaymentMethod>("WIRE");
  const [amount, setAmount] = useState(String(invoice.amountDue ?? ""));
  const [paymentDate, setPaymentDate] = useState(today);
  const [reference, setReference] = useState("");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState<string | null>(null);
  const recordPayment = useRecordInvoicePayment();

  const submit = async () => {
    const value = toAmount(amount);
    if (value === null) return setError("Enter an amount above zero.");
    if (value > invoice.amountDue)
      return setError(
        `That's more than the ${formatMoney(invoice.amountDue, invoice.currency)} still due.`,
      );
    setError(null);
    await recordPayment.mutateAsync({
      id: invoice.id,
      paymentMethod: method,
      amount: value,
      paymentDate: paymentDate || undefined,
      reference: reference.trim() || undefined,
      notes: notes.trim() || undefined,
    });
    toast.success("Payment recorded");
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitleText>Record payment</DialogTitleText>
          <DialogDescription>
            {formatMoney(invoice.amountDue, invoice.currency)} still due on{" "}
            {invoice.invoiceNumber}.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Method">
            <Select
              value={method}
              onValueChange={(v) => setMethod(v as PaymentMethod)}
            >
              <SelectTrigger className="w-full">
                <SelectValue>
                  {(v: PaymentMethod) => PAYMENT_METHOD_LABELS[v]}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                {RECORDABLE_PAYMENT_METHODS.map((m) => (
                  <SelectItem key={m} value={m}>
                    {PAYMENT_METHOD_LABELS[m]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <Field id="payment-amount" label={`Amount (${invoice.currency})`}>
            <Input
              id="payment-amount"
              type="number"
              min="0"
              step="0.01"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
            />
          </Field>
          <Field id="payment-date" label="Date received">
            <Input
              id="payment-date"
              type="date"
              max={today()}
              value={paymentDate}
              onChange={(e) => setPaymentDate(e.target.value)}
            />
          </Field>
          <Field id="payment-reference" label="Reference (optional)">
            <Input
              id="payment-reference"
              placeholder="Bank or cheque reference"
              value={reference}
              onChange={(e) => setReference(e.target.value)}
            />
          </Field>
        </div>
        <Field id="payment-notes" label="Notes (optional)">
          <Textarea
            id="payment-notes"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={2}
          />
        </Field>
        {error ? (
          <p className="text-xs font-medium text-destructive">{error}</p>
        ) : null}
        <DialogFooter className="pt-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={recordPayment.isPending}
          >
            Cancel
          </Button>
          <AppButton
            type="button"
            className="bg-lc-ledger text-lc-paper hover:bg-lc-ledger/90"
            loading={recordPayment.isPending}
            loadingText="Recording..."
            onClick={submit}
          >
            Record payment
          </AppButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ─── Credit: a memo on the invoice, or a credit note to apply later ────────

export function CreditDialog({
  invoice,
  kind,
  open,
  onOpenChange,
}: DialogProps & { invoice: Invoice; kind: "memo" | "note" }) {
  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const creditMemo = useIssueCreditMemo();
  const creditNote = useCreateCreditNote();
  const isPending = creditMemo.isPending || creditNote.isPending;
  const isMemo = kind === "memo";
  // Same limits as the backend: on a paid invoice the credit is owed back to the client,
  // up to what was paid; otherwise it comes off what's still owed.
  const isPaid = invoice.status === "PAID";
  const limit = isPaid ? invoice.amountPaid : invoice.amountDue;

  const submit = async () => {
    const value = toAmount(amount);
    if (value === null) return setError("Enter an amount above zero.");
    if (value > limit)
      return setError(
        isPaid
          ? `A credit can't be more than the ${formatMoney(limit, invoice.currency)} paid.`
          : `A credit can't be more than the ${formatMoney(limit, invoice.currency)} still owed.`,
      );
    if (!reason.trim()) return setError("Give a reason for the credit.");
    setError(null);
    if (isMemo) {
      await creditMemo.mutateAsync({
        id: invoice.id,
        amount: value,
        reason: reason.trim(),
      });
      toast.success("Credit memo issued");
    } else {
      await creditNote.mutateAsync({
        invoiceId: invoice.id,
        amount: value,
        reason: reason.trim(),
      });
      toast.success("Credit note created as a draft");
    }
    setAmount("");
    setReason("");
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitleText>
            {isMemo ? "Issue credit memo" : "Create credit note"}
          </DialogTitleText>
          <DialogDescription>
            {isPaid
              ? `This invoice is paid, so the credit is owed back to the client (up to ${formatMoney(limit, invoice.currency)}).`
              : `Comes off the ${formatMoney(limit, invoice.currency)} still owed.`}{" "}
            {isMemo
              ? "Applied straight away."
              : "Starts as a draft. Approve it, then apply it from the Credit notes tab."}
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <Field id="credit-amount" label={`Amount (${invoice.currency})`}>
            <Input
              id="credit-amount"
              type="number"
              min="0"
              step="0.01"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
            />
          </Field>
          <Field id="credit-reason" label="Reason">
            <Textarea
              id="credit-reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              rows={3}
            />
          </Field>
          {error ? (
            <p className="text-xs font-medium text-destructive">{error}</p>
          ) : null}
        </div>
        <DialogFooter className="pt-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={isPending}
          >
            Cancel
          </Button>
          <AppButton
            type="button"
            className={PRIMARY}
            loading={isPending}
            loadingText="Saving..."
            onClick={submit}
          >
            {isMemo ? "Issue memo" : "Create note"}
          </AppButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ─── Write off what the client can't or won't pay ─────────────────────────

export function WriteOffDialog({
  invoice,
  open,
  onOpenChange,
}: DialogProps & { invoice: Invoice }) {
  const [amount, setAmount] = useState(String(invoice.amountDue ?? ""));
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const writeOff = useCreateWriteOff();

  const submit = async () => {
    const value = toAmount(amount);
    if (value === null) return setError("Enter an amount above zero.");
    // Same limit as the backend: no more than what's still owed.
    if (value > invoice.amountDue)
      return setError(
        `A write-off can't be more than the ${formatMoney(invoice.amountDue, invoice.currency)} still owed.`,
      );
    if (!reason.trim()) return setError("Give a reason for the write-off.");
    setError(null);
    await writeOff.mutateAsync({
      invoiceId: invoice.id,
      amount: value,
      reason: reason.trim(),
    });
    toast.success("Write-off requested. It needs approving before it comes off the invoice.");
    onOpenChange(false);
  };

  const entered = toAmount(amount);
  const hint =
    entered === null || entered > invoice.amountDue
      ? undefined
      : entered < invoice.amountDue
        ? "A partial write-off leaves the rest payable."
        : "Writing off everything owed closes the invoice as written off.";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitleText>Write off</DialogTitleText>
          <DialogDescription>
            {formatMoney(invoice.amountDue, invoice.currency)} is still owed on{" "}
            {invoice.invoiceNumber}. The write-off starts as pending: it comes
            off the invoice once it&apos;s approved and applied.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <Field
            id="write-off-amount"
            label={`Amount (${invoice.currency})`}
            hint={hint}
          >
            <Input
              id="write-off-amount"
              type="number"
              min="0"
              step="0.01"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
            />
          </Field>
          <Field id="write-off-reason" label="Reason">
            <Textarea
              id="write-off-reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              rows={3}
              placeholder="e.g. Client insolvent; agreed settlement"
            />
          </Field>
          {error ? (
            <p className="text-xs font-medium text-destructive">{error}</p>
          ) : null}
        </div>
        <DialogFooter className="pt-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={writeOff.isPending}
          >
            Cancel
          </Button>
          <AppButton
            type="button"
            className={DANGER}
            loading={writeOff.isPending}
            loadingText="Requesting..."
            onClick={submit}
          >
            Request write-off
          </AppButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ─── Draft edits: invoice details ──────────────────────────────────────────

export function EditInvoiceDialog({
  invoice,
  open,
  onOpenChange,
}: DialogProps & { invoice: Invoice }) {
  const [dueDate, setDueDate] = useState(invoice.dueDate?.slice(0, 10) ?? "");
  const [periodStart, setPeriodStart] = useState(
    invoice.billingPeriodStart?.slice(0, 10) ?? "",
  );
  const [periodEnd, setPeriodEnd] = useState(
    invoice.billingPeriodEnd?.slice(0, 10) ?? "",
  );
  const [notes, setNotes] = useState(invoice.notes ?? "");
  const [error, setError] = useState<string | null>(null);
  const update = useUpdateInvoice();

  const submit = async () => {
    if (periodStart && periodEnd && periodEnd < periodStart)
      return setError("The period can't end before it starts.");
    setError(null);
    // Only send what changed; the backend leaves anything missing as it is.
    const changed = <T,>(next: T, current: T) =>
      next !== current ? next : undefined;
    await update.mutateAsync({
      id: invoice.id,
      dueDate: changed(dueDate, invoice.dueDate?.slice(0, 10) ?? "") || undefined,
      billingPeriodStart:
        changed(periodStart, invoice.billingPeriodStart?.slice(0, 10) ?? "") ||
        undefined,
      billingPeriodEnd:
        changed(periodEnd, invoice.billingPeriodEnd?.slice(0, 10) ?? "") ||
        undefined,
      notes: changed(notes, invoice.notes ?? ""),
    });
    toast.success("Invoice updated");
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitleText>Edit invoice</DialogTitleText>
          <DialogDescription>
            Drafts only. Totals and tax are worked out again after saving.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field id="edit-period-start" label="Period start">
            <Input
              id="edit-period-start"
              type="date"
              value={periodStart}
              onChange={(e) => setPeriodStart(e.target.value)}
            />
          </Field>
          <Field id="edit-period-end" label="Period end">
            <Input
              id="edit-period-end"
              type="date"
              value={periodEnd}
              onChange={(e) => setPeriodEnd(e.target.value)}
            />
          </Field>
          <Field id="edit-due-date" label="Due date">
            <Input
              id="edit-due-date"
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
            />
          </Field>
        </div>
        <Field id="edit-notes" label="Notes to the client">
          <Textarea
            id="edit-notes"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={3}
            maxLength={4000}
          />
        </Field>
        {error ? (
          <p className="text-xs font-medium text-destructive">{error}</p>
        ) : null}
        <DialogFooter className="pt-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={update.isPending}
          >
            Cancel
          </Button>
          <AppButton
            type="button"
            className={PRIMARY}
            loading={update.isPending}
            loadingText="Saving..."
            onClick={submit}
          >
            Save changes
          </AppButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ─── Draft edits: add or change a line ─────────────────────────────────────

/** Lines from recorded time or expenses: only the description and date can change. */
export const isSourcedLine = (line: InvoiceLineItem) =>
  line.sourceType === "TIME_ENTRY" || line.sourceType === "EXPENSE";

export function LineItemDialog({
  invoice,
  line,
  open,
  onOpenChange,
}: DialogProps & { invoice: Invoice; line?: InvoiceLineItem }) {
  const sourced = line ? isSourcedLine(line) : false;
  const [description, setDescription] = useState(line?.description ?? "");
  const [itemType, setItemType] = useState<ManualLineType>(
    (MANUAL_LINE_TYPES as readonly string[]).includes(line?.itemType ?? "")
      ? (line!.itemType as ManualLineType)
      : "FEE",
  );
  const [quantity, setQuantity] = useState(String(line?.quantity ?? "1"));
  const [rate, setRate] = useState(
    line?.rate != null ? String(line.rate) : "",
  );
  const [taxRate, setTaxRate] = useState(
    line?.taxRate != null ? String(line.taxRate) : "",
  );
  const [entryDate, setEntryDate] = useState(
    line?.entryDate?.slice(0, 10) ?? today(),
  );
  const [error, setError] = useState<string | null>(null);
  const addLine = useAddInvoiceLine();
  const updateLine = useUpdateInvoiceLine();
  const isPending = addLine.isPending || updateLine.isPending;

  const qty = toAmount(quantity);
  const unit = Number(rate);
  const preview = qty !== null && rate.trim() !== "" ? qty * unit : null;

  const submit = async () => {
    if (!description.trim()) return setError("Add a description.");
    if (!sourced) {
      if (qty === null) return setError("Quantity must be above zero.");
      if (rate.trim() === "" || !(unit >= 0))
        return setError("Enter a rate of zero or more.");
      const tax = taxRate.trim() === "" ? undefined : Number(taxRate);
      if (tax !== undefined && !(tax >= 0 && tax <= 100))
        return setError("Tax rate must be between 0 and 100.");
    }
    setError(null);

    const payload = sourced
      ? { description: description.trim(), entryDate: entryDate || undefined }
      : {
          description: description.trim(),
          itemType,
          quantity: qty!,
          rate: unit,
          entryDate: entryDate || undefined,
          taxRate: taxRate.trim() === "" ? undefined : Number(taxRate),
        };

    if (line) {
      await updateLine.mutateAsync({
        id: invoice.id,
        lineId: line.id,
        ...payload,
      });
      toast.success("Line updated");
    } else {
      await addLine.mutateAsync({ id: invoice.id, ...payload });
      toast.success("Line added");
    }
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitleText>{line ? "Edit line" : "Add line"}</DialogTitleText>
          <DialogDescription>
            {sourced
              ? "This line comes from recorded work, so only its description and date can change."
              : "Tax is worked out by the firm's tax settings unless you set a rate here. Disbursements are never taxed."}
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <Field id="line-description" label="Description">
            <Textarea
              id="line-description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={2}
              maxLength={2000}
            />
          </Field>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field id="line-date" label="Date">
              <Input
                id="line-date"
                type="date"
                value={entryDate}
                onChange={(e) => setEntryDate(e.target.value)}
              />
            </Field>
            {!sourced ? (
              <>
                <Field label="Type">
                  <Select
                    value={itemType}
                    onValueChange={(v) => setItemType(v as ManualLineType)}
                  >
                    <SelectTrigger className="w-full">
                      <SelectValue>
                        {(v: ManualLineType) =>
                          v === "DISBURSEMENT" ? "Disbursement" : "Fee"
                        }
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="FEE">Fee</SelectItem>
                      <SelectItem value="DISBURSEMENT">Disbursement</SelectItem>
                    </SelectContent>
                  </Select>
                </Field>
                <Field id="line-quantity" label="Quantity">
                  <Input
                    id="line-quantity"
                    type="number"
                    min="0"
                    step="0.01"
                    value={quantity}
                    onChange={(e) => setQuantity(e.target.value)}
                  />
                </Field>
                <Field id="line-rate" label={`Rate (${invoice.currency})`}>
                  <Input
                    id="line-rate"
                    type="number"
                    min="0"
                    step="0.01"
                    value={rate}
                    onChange={(e) => setRate(e.target.value)}
                  />
                </Field>
                <Field
                  id="line-tax"
                  label="Tax rate % (optional)"
                  hint="Leave empty to use the firm's rate."
                >
                  <Input
                    id="line-tax"
                    type="number"
                    min="0"
                    max="100"
                    step="0.01"
                    value={taxRate}
                    disabled={itemType === "DISBURSEMENT"}
                    onChange={(e) => setTaxRate(e.target.value)}
                  />
                </Field>
              </>
            ) : null}
          </div>
          {!sourced && preview !== null ? (
            <p className="font-plexmono text-xs text-muted-foreground">
              Line amount before tax: {formatMoney(preview, invoice.currency)}
            </p>
          ) : null}
          {error ? (
            <p className="text-xs font-medium text-destructive">{error}</p>
          ) : null}
        </div>
        <DialogFooter className="pt-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={isPending}
          >
            Cancel
          </Button>
          <AppButton
            type="button"
            className={PRIMARY}
            loading={isPending}
            loadingText="Saving..."
            onClick={submit}
          >
            {line ? "Save line" : "Add line"}
          </AppButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
