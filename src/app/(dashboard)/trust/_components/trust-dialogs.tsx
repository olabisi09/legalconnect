"use client";

import { useState } from "react";
import { toast } from "sonner";
import { RiAddLine, RiDeleteBinLine } from "@remixicon/react";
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
import { CasePicker } from "@/app/(dashboard)/hearings/_components/case-picker";
import { useInvoices } from "@/hooks/features/use-billing";
import {
  useCreateTrustAccount,
  useCreateTrustLedger,
  useDownloadTrustStatement,
  usePayInvoiceFromTrust,
  usePlaceTrustHold,
  useReconcileTrustAccount,
  useRecordTrustTransaction,
  useRequestTrustFunding,
  useTrustAccounts,
  useTrustInTransit,
  useTrustLedgers,
  useTrustRules,
  useTrustTransfer,
  useUpdateTrustAccount,
} from "@/hooks/features/use-trust";
import { formatMoney } from "@/lib/formatter";
import {
  TRUST_PAYMENT_METHOD_LABELS,
  TRUST_PAYMENT_METHODS,
  type TrustAccount,
  type TrustLedger,
  type TrustPaymentMethod,
  type TrustPaymentResult,
} from "@/types/trust";

type DialogProps = { open: boolean; onOpenChange: (open: boolean) => void };

const today = () => new Date().toISOString().slice(0, 10);
const toAmount = (value: string) => {
  const n = Number(value);
  return value.trim() !== "" && Number.isFinite(n) && n > 0 ? n : null;
};
const PRIMARY = "bg-primary text-primary-foreground hover:bg-lc-stamp-dark";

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
  hint?: string;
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

function Title({ children }: { children: React.ReactNode }) {
  return (
    <DialogTitle className="font-newsreader text-xl font-medium">
      {children}
    </DialogTitle>
  );
}

function ErrorLine({ error }: { error: string | null }) {
  return error ? (
    <p className="text-xs font-medium text-destructive">{error}</p>
  ) : null;
}

function Footer({
  onCancel,
  onSubmit,
  isPending,
  label,
  pendingLabel = "Saving...",
  className = PRIMARY,
  disabled,
}: {
  onCancel: () => void;
  onSubmit: () => void;
  isPending: boolean;
  label: string;
  pendingLabel?: string;
  className?: string;
  disabled?: boolean;
}) {
  return (
    <DialogFooter className="pt-2">
      <Button
        type="button"
        variant="outline"
        onClick={onCancel}
        disabled={isPending}
      >
        Cancel
      </Button>
      <AppButton
        type="button"
        className={className}
        loading={isPending}
        loadingText={pendingLabel}
        disabled={disabled}
        onClick={onSubmit}
      >
        {label}
      </AppButton>
    </DialogFooter>
  );
}

/** Says whether money left now or is waiting for a second person (above the account's limit). */
function announce(result: TrustPaymentResult, posted: string) {
  if (result.kind === "awaiting-approval") {
    toast.success(
      "Above the account's approval limit: it's waiting for a second person to approve it.",
    );
  } else {
    toast.success(posted);
  }
}

function MethodSelect({
  value,
  onChange,
}: {
  value: TrustPaymentMethod | "";
  onChange: (v: TrustPaymentMethod) => void;
}) {
  return (
    <Select value={value} onValueChange={(v) => onChange(v as TrustPaymentMethod)}>
      <SelectTrigger className="w-full">
        <SelectValue placeholder="Choose">
          {(v: TrustPaymentMethod) => TRUST_PAYMENT_METHOD_LABELS[v]}
        </SelectValue>
      </SelectTrigger>
      <SelectContent>
        {TRUST_PAYMENT_METHODS.map((m) => (
          <SelectItem key={m} value={m}>
            {TRUST_PAYMENT_METHOD_LABELS[m]}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

function LedgerFigures({ ledger }: { ledger: TrustLedger }) {
  return (
    <span>
      {formatMoney(ledger.availableBalance, ledger.currency)} available to pay
      out (balance {formatMoney(ledger.balance, ledger.currency)}
      {ledger.heldAmount
        ? `, ${formatMoney(ledger.heldAmount, ledger.currency)} held`
        : ""}
      {ledger.pendingApprovalAmount
        ? `, ${formatMoney(ledger.pendingApprovalAmount, ledger.currency)} awaiting approval`
        : ""}
      ).
    </span>
  );
}

// ─── Deposit or withdrawal ─────────────────────────────────────────────────

export function MoneyDialog({
  ledger,
  kind,
  open,
  onOpenChange,
}: DialogProps & { ledger: TrustLedger; kind: "DEPOSIT" | "WITHDRAWAL" }) {
  const { data: rules } = useTrustRules(ledger.trustAccountId);
  const record = useRecordTrustTransaction();
  const [amount, setAmount] = useState("");
  const [method, setMethod] = useState<TrustPaymentMethod | "">("");
  const [counterparty, setCounterparty] = useState(
    kind === "DEPOSIT" ? ledger.clientName : "",
  );
  const [reference, setReference] = useState("");
  const [date, setDate] = useState(today);
  const [description, setDescription] = useState("");
  const [error, setError] = useState<string | null>(null);
  const isDeposit = kind === "DEPOSIT";

  // The firm's trust rules (by country) say which fields this kind of entry needs; cash needs more.
  const required = new Set([
    ...(rules?.requiredFields?.[kind] ?? []),
    ...(method === "CASH" ? (rules?.requiredFieldsForCash?.[kind] ?? []) : []),
  ]);
  const values: Record<string, string> = {
    paymentMethod: method,
    counterparty,
    reference,
    description,
    transactionDate: date,
  };
  const LABELS: Record<string, string> = {
    paymentMethod: "payment method",
    counterparty: isDeposit ? "who paid it" : "who it's paid to",
    reference: "reference",
    description: "description",
    transactionDate: "date",
  };

  const submit = async () => {
    const value = toAmount(amount);
    if (value === null) return setError("Enter an amount above zero.");
    if (!isDeposit && value > ledger.availableBalance)
      return setError(
        `Only ${formatMoney(ledger.availableBalance, ledger.currency)} is available to pay out.`,
      );
    const missing = [...required].filter((f) => !values[f]?.trim());
    if (missing.length)
      return setError(
        `Your firm's trust rules need: ${missing.map((f) => LABELS[f] ?? f).join(", ")}.`,
      );
    setError(null);
    const result = await record.mutateAsync({
      subledgerId: ledger.id,
      transactionType: kind,
      amount: value,
      paymentMethod: method || undefined,
      counterparty: counterparty.trim() || undefined,
      reference: reference.trim() || undefined,
      transactionDate: date || undefined,
      description: description.trim() || undefined,
    });
    announce(result, isDeposit ? "Deposit recorded" : "Withdrawal recorded");
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <Title>{isDeposit ? "Record deposit" : "Record withdrawal"}</Title>
          <DialogDescription>
            {isDeposit ? (
              `Money received into trust for ${ledger.clientName}.`
            ) : (
              <>
                Money paid out of trust for {ledger.clientName}.{" "}
                <LedgerFigures ledger={ledger} />
              </>
            )}
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field id="trust-amount" label={`Amount (${ledger.currency})`} required>
            <Input
              id="trust-amount"
              type="number"
              min="0"
              step="0.01"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
            />
          </Field>
          <Field id="trust-date" label="Date" required={required.has("transactionDate")}>
            <Input
              id="trust-date"
              type="date"
              max={today()}
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          </Field>
          <Field label="Payment method" required={required.has("paymentMethod")}>
            <MethodSelect value={method} onChange={setMethod} />
          </Field>
          <Field
            id="trust-reference"
            label="Reference"
            required={required.has("reference")}
          >
            <Input
              id="trust-reference"
              placeholder="Bank or cheque reference"
              value={reference}
              onChange={(e) => setReference(e.target.value)}
            />
          </Field>
        </div>
        <Field
          id="trust-counterparty"
          label={isDeposit ? "Paid by" : "Paid to"}
          required={required.has("counterparty")}
        >
          <Input
            id="trust-counterparty"
            value={counterparty}
            onChange={(e) => setCounterparty(e.target.value)}
          />
        </Field>
        <Field
          id="trust-description"
          label="Description"
          required={required.has("description")}
        >
          <Textarea
            id="trust-description"
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </Field>
        <ErrorLine error={error} />
        <Footer
          onCancel={() => onOpenChange(false)}
          onSubmit={submit}
          isPending={record.isPending}
          label={isDeposit ? "Record deposit" : "Record withdrawal"}
          className={
            isDeposit
              ? "bg-lc-ledger text-lc-paper hover:bg-lc-ledger/90"
              : PRIMARY
          }
        />
      </DialogContent>
    </Dialog>
  );
}

// ─── Pay an invoice from trust ─────────────────────────────────────────────

export function PayInvoiceDialog({
  ledger,
  open,
  onOpenChange,
}: DialogProps & { ledger: TrustLedger }) {
  const pay = usePayInvoiceFromTrust();
  // Only invoices on this ledger's case that can still be paid.
  const { data: invoicePage, isLoading } = useInvoices({
    caseId: ledger.caseId ?? undefined,
    status: ["SENT", "PARTIALLY_PAID", "OVERDUE", "IN_COLLECTION"],
    sort: "dueDate",
    direction: "asc",
    size: 50,
  });
  const invoices = (invoicePage?.data ?? []).filter(
    (i) => i.amountDue > 0 && i.currency === ledger.currency,
  );
  const [invoiceId, setInvoiceId] = useState("");
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(today);
  const [description, setDescription] = useState("");
  const [error, setError] = useState<string | null>(null);
  const invoice = invoices.find((i) => i.id === invoiceId);

  const choose = (id: string) => {
    setInvoiceId(id);
    const chosen = invoices.find((i) => i.id === id);
    // Fill in the most that can be paid: what's owed, capped by what's available.
    if (chosen)
      setAmount(String(Math.min(chosen.amountDue, ledger.availableBalance)));
  };

  const submit = async () => {
    if (!invoice) return setError("Choose the invoice to pay.");
    const value = toAmount(amount);
    if (value === null) return setError("Enter an amount above zero.");
    if (value > invoice.amountDue)
      return setError(
        `${invoice.invoiceNumber} only has ${formatMoney(invoice.amountDue, invoice.currency)} still owed.`,
      );
    if (value > ledger.availableBalance)
      return setError(
        `Only ${formatMoney(ledger.availableBalance, ledger.currency)} is available to pay out.`,
      );
    setError(null);
    const result = await pay.mutateAsync({
      subledgerId: ledger.id,
      invoiceId: invoice.id,
      amount: value,
      transactionDate: date || undefined,
      description: description.trim() || undefined,
    });
    announce(result, `${invoice.invoiceNumber} paid from trust`);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <Title>Pay invoice from trust</Title>
          <DialogDescription>
            Takes the money out of {ledger.clientName}&apos;s trust ledger and
            records it as the invoice&apos;s payment, together.{" "}
            <LedgerFigures ledger={ledger} />
          </DialogDescription>
        </DialogHeader>
        <Field label="Invoice" required>
          {isLoading ? (
            <p className="text-[13px] text-muted-foreground">Loading invoices…</p>
          ) : !invoices.length ? (
            <p className="text-[13px] text-muted-foreground">
              No unpaid {ledger.currency} invoices on this client&apos;s case.
            </p>
          ) : (
            <Select value={invoiceId} onValueChange={(v) => choose(v as string)}>
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Choose an invoice">
                  {(v: string) => {
                    const i = invoices.find((x) => x.id === v);
                    return i
                      ? `${i.invoiceNumber} · ${formatMoney(i.amountDue, i.currency)} owed`
                      : "Choose an invoice";
                  }}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                {invoices.map((i) => (
                  <SelectItem key={i.id} value={i.id}>
                    {i.invoiceNumber} · {formatMoney(i.amountDue, i.currency)}{" "}
                    owed
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </Field>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field id="fee-amount" label={`Amount (${ledger.currency})`} required>
            <Input
              id="fee-amount"
              type="number"
              min="0"
              step="0.01"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
            />
          </Field>
          <Field id="fee-date" label="Date">
            <Input
              id="fee-date"
              type="date"
              max={today()}
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          </Field>
        </div>
        <Field id="fee-description" label="Description (optional)">
          <Textarea
            id="fee-description"
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </Field>
        <ErrorLine error={error} />
        <Footer
          onCancel={() => onOpenChange(false)}
          onSubmit={submit}
          isPending={pay.isPending}
          label="Pay invoice"
          pendingLabel="Paying..."
          disabled={!invoices.length}
        />
      </DialogContent>
    </Dialog>
  );
}

// ─── Transfer between client ledgers ───────────────────────────────────────

export function TransferDialog({
  ledger,
  open,
  onOpenChange,
}: DialogProps & { ledger: TrustLedger }) {
  const transfer = useTrustTransfer();
  const [search, setSearch] = useState("");
  const { data: ledgerPage } = useTrustLedgers({
    trustAccountId: ledger.trustAccountId,
    search: search.trim() || undefined,
    size: 50,
    sort: "clientName",
  });
  // Same account only, not this ledger, and not closed ones.
  const targets = (ledgerPage?.data ?? []).filter(
    (l) => l.id !== ledger.id && !l.closedAt,
  );
  const [toId, setToId] = useState("");
  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState("");
  const [reference, setReference] = useState("");
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    if (!toId) return setError("Choose the client ledger to move the money to.");
    const value = toAmount(amount);
    if (value === null) return setError("Enter an amount above zero.");
    if (value > ledger.availableBalance)
      return setError(
        `Only ${formatMoney(ledger.availableBalance, ledger.currency)} is available to move.`,
      );
    if (!reason.trim()) return setError("Give a reason for the transfer.");
    setError(null);
    await transfer.mutateAsync({
      fromSubledgerId: ledger.id,
      toSubledgerId: toId,
      amount: value,
      reason: reason.trim(),
      reference: reference.trim() || undefined,
    });
    toast.success("Transfer recorded on both ledgers");
    onOpenChange(false);
  };

  const target = targets.find((t) => t.id === toId);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <Title>Transfer to another client</Title>
          <DialogDescription>
            Moves money from {ledger.clientName} to another client ledger in
            the same trust account. Both entries share one reference; reversing
            either reverses both. <LedgerFigures ledger={ledger} />
          </DialogDescription>
        </DialogHeader>
        <Field id="transfer-search" label="To" required>
          <Input
            id="transfer-search"
            placeholder="Search client or case"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <Select value={toId} onValueChange={(v) => setToId(v as string)}>
            <SelectTrigger className="w-full">
              <SelectValue placeholder="Choose a client ledger">
                {() =>
                  target
                    ? `${target.clientName}${target.caseNumber ? ` · ${target.caseNumber}` : ""}`
                    : "Choose a client ledger"
                }
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              {targets.map((t) => (
                <SelectItem key={t.id} value={t.id}>
                  {t.clientName}
                  {t.caseNumber ? ` · ${t.caseNumber}` : ""}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field id="transfer-amount" label={`Amount (${ledger.currency})`} required>
            <Input
              id="transfer-amount"
              type="number"
              min="0"
              step="0.01"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
            />
          </Field>
          <Field id="transfer-reference" label="Reference (optional)">
            <Input
              id="transfer-reference"
              placeholder="Generated if empty"
              value={reference}
              onChange={(e) => setReference(e.target.value)}
            />
          </Field>
        </div>
        <Field id="transfer-reason" label="Reason" required>
          <Textarea
            id="transfer-reason"
            rows={2}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />
        </Field>
        <ErrorLine error={error} />
        <Footer
          onCancel={() => onOpenChange(false)}
          onSubmit={submit}
          isPending={transfer.isPending}
          label="Transfer"
          pendingLabel="Transferring..."
        />
      </DialogContent>
    </Dialog>
  );
}

// ─── Hold and funding request ──────────────────────────────────────────────

export function HoldDialog({
  ledger,
  open,
  onOpenChange,
}: DialogProps & { ledger: TrustLedger }) {
  const place = usePlaceTrustHold();
  const [amount, setAmount] = useState("");
  const [condition, setCondition] = useState("");
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    const value = toAmount(amount);
    if (value === null) return setError("Enter an amount above zero.");
    if (value > ledger.availableBalance)
      return setError(
        `Only ${formatMoney(ledger.availableBalance, ledger.currency)} is free to hold.`,
      );
    if (!condition.trim()) return setError("Say what has to happen before it's released.");
    setError(null);
    await place.mutateAsync({
      subledgerId: ledger.id,
      amount: value,
      releaseCondition: condition.trim(),
    });
    toast.success("Money held");
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <Title>Hold money</Title>
          <DialogDescription>
            Held money can&apos;t be paid out until a release is asked for and a
            second person approves it.
          </DialogDescription>
        </DialogHeader>
        <Field id="hold-amount" label={`Amount (${ledger.currency})`} required>
          <Input
            id="hold-amount"
            type="number"
            min="0"
            step="0.01"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
          />
        </Field>
        <Field id="hold-condition" label="Release condition" required>
          <Textarea
            id="hold-condition"
            rows={3}
            placeholder="e.g. Until completion of the property purchase"
            value={condition}
            onChange={(e) => setCondition(e.target.value)}
          />
        </Field>
        <ErrorLine error={error} />
        <Footer
          onCancel={() => onOpenChange(false)}
          onSubmit={submit}
          isPending={place.isPending}
          label="Hold money"
        />
      </DialogContent>
    </Dialog>
  );
}

export function FundingDialog({
  ledger,
  open,
  onOpenChange,
}: DialogProps & { ledger: TrustLedger }) {
  const request = useRequestTrustFunding();
  const [amount, setAmount] = useState("");
  const [purpose, setPurpose] = useState("");
  const [holdCondition, setHoldCondition] = useState("");
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    const value = toAmount(amount);
    if (value === null) return setError("Enter an amount above zero.");
    if (!purpose.trim()) return setError("Say what the money is for.");
    setError(null);
    await request.mutateAsync({
      subledgerId: ledger.id,
      amount: value,
      purpose: purpose.trim(),
      holdCondition: holdCondition.trim() || undefined,
    });
    toast.success("Funding request sent to the client");
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <Title>Ask the client to fund trust</Title>
          <DialogDescription>
            Emails {ledger.clientName} a link to pay into trust online. The
            money lands on this ledger when they pay.
          </DialogDescription>
        </DialogHeader>
        <Field id="funding-amount" label={`Amount (${ledger.currency})`} required>
          <Input
            id="funding-amount"
            type="number"
            min="0"
            step="0.01"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
          />
        </Field>
        <Field id="funding-purpose" label="What it's for" required>
          <Textarea
            id="funding-purpose"
            rows={2}
            value={purpose}
            onChange={(e) => setPurpose(e.target.value)}
          />
        </Field>
        <Field
          id="funding-hold"
          label="Hold it until (optional)"
          hint="If set, the money is held when it arrives until this is met."
        >
          <Input
            id="funding-hold"
            value={holdCondition}
            onChange={(e) => setHoldCondition(e.target.value)}
          />
        </Field>
        <ErrorLine error={error} />
        <Footer
          onCancel={() => onOpenChange(false)}
          onSubmit={submit}
          isPending={request.isPending}
          label="Send request"
          pendingLabel="Sending..."
        />
      </DialogContent>
    </Dialog>
  );
}

// ─── A note or reason, optional or required ───────────────────────────────

export function NoteDialog({
  open,
  onOpenChange,
  title,
  description,
  label,
  required,
  confirmLabel,
  pendingLabel,
  isPending,
  danger,
  onConfirm,
}: DialogProps & {
  title: string;
  description: React.ReactNode;
  label: string;
  required?: boolean;
  confirmLabel: string;
  pendingLabel: string;
  isPending: boolean;
  danger?: boolean;
  onConfirm: (note?: string) => Promise<unknown>;
}) {
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <Title>{title}</Title>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        <Field id="trust-note" label={label} required={required}>
          <Textarea
            id="trust-note"
            rows={3}
            maxLength={1000}
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
        </Field>
        <ErrorLine error={error} />
        <Footer
          onCancel={() => onOpenChange(false)}
          onSubmit={async () => {
            if (required && !note.trim()) return setError(`${label} is required.`);
            setError(null);
            await onConfirm(note.trim() || undefined);
            setNote("");
            onOpenChange(false);
          }}
          isPending={isPending}
          label={confirmLabel}
          pendingLabel={pendingLabel}
          className={
            danger ? "bg-lc-stamp text-lc-paper hover:bg-lc-stamp-dark" : PRIMARY
          }
        />
      </DialogContent>
    </Dialog>
  );
}

// ─── Client statement (PDF) ────────────────────────────────────────────────

export function StatementDialog({
  ledger,
  open,
  onOpenChange,
}: DialogProps & { ledger: TrustLedger }) {
  const download = useDownloadTrustStatement();
  const [from, setFrom] = useState("");
  const [to, setTo] = useState(today);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <Title>Client statement</Title>
          <DialogDescription>
            A PDF of {ledger.clientName}&apos;s trust ledger: opening balance,
            every entry and the closing balance. Leave the start empty for the
            whole history.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field id="statement-from" label="From">
            <Input
              id="statement-from"
              type="date"
              value={from}
              onChange={(e) => setFrom(e.target.value)}
            />
          </Field>
          <Field id="statement-to" label="To">
            <Input
              id="statement-to"
              type="date"
              value={to}
              onChange={(e) => setTo(e.target.value)}
            />
          </Field>
        </div>
        <Footer
          onCancel={() => onOpenChange(false)}
          onSubmit={async () => {
            await download.mutateAsync({
              id: ledger.id,
              from: from || undefined,
              to: to || undefined,
            });
            onOpenChange(false);
          }}
          isPending={download.isPending}
          label="Download PDF"
          pendingLabel="Preparing..."
        />
      </DialogContent>
    </Dialog>
  );
}

// ─── Open a client ledger ──────────────────────────────────────────────────

export function NewLedgerDialog({
  open,
  onOpenChange,
  defaultAccountId,
  caseId: fixedCaseId,
  onCreated,
}: DialogProps & {
  defaultAccountId?: string;
  /** On a case's page the case is fixed. */
  caseId?: string;
  onCreated?: (ledgerId: string) => void;
}) {
  const { data: accounts } = useTrustAccounts();
  const open_ = (accounts ?? []).filter((a) => !a.closedAt && a.isActive);
  const [accountId, setAccountId] = useState(defaultAccountId ?? "");
  const [caseId, setCaseId] = useState(fixedCaseId ?? "");
  const [clientName, setClientName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const create = useCreateTrustLedger();
  const chosenAccount = accountId || (open_.length === 1 ? open_[0].id : "");

  const submit = async () => {
    if (!chosenAccount) return setError("Choose the trust account.");
    if (!caseId && !clientName.trim())
      return setError("Choose the case, or give the client's name.");
    setError(null);
    const ledger = await create.mutateAsync({
      trustAccountId: chosenAccount,
      caseId: caseId || undefined,
      clientName: clientName.trim() || undefined,
    });
    toast.success("Client ledger opened");
    onOpenChange(false);
    onCreated?.(ledger.id);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <Title>Open client ledger</Title>
          <DialogDescription>
            One ledger per case in each trust account. The client&apos;s name
            comes from the case&apos;s primary client unless you give one.
          </DialogDescription>
        </DialogHeader>
        <Field label="Trust account" required>
          <Select value={chosenAccount} onValueChange={(v) => setAccountId(v as string)}>
            <SelectTrigger className="w-full">
              <SelectValue placeholder="Choose an account">
                {(v: string) => {
                  const a = open_.find((x) => x.id === v);
                  return a ? `${a.accountName} · ${a.currency}` : "Choose an account";
                }}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              {open_.map((a) => (
                <SelectItem key={a.id} value={a.id}>
                  {a.accountName} · {a.currency}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
        {!fixedCaseId ? (
          <Field label="Case">
            <CasePicker value={caseId} onChange={setCaseId} clearable />
          </Field>
        ) : null}
        <Field
          id="ledger-client"
          label="Client name"
          hint={caseId ? "Leave empty to use the case's primary client." : undefined}
        >
          <Input
            id="ledger-client"
            value={clientName}
            onChange={(e) => setClientName(e.target.value)}
          />
        </Field>
        <ErrorLine error={error} />
        <Footer
          onCancel={() => onOpenChange(false)}
          onSubmit={submit}
          isPending={create.isPending}
          label="Open ledger"
        />
      </DialogContent>
    </Dialog>
  );
}

// ─── Trust account: open or edit ───────────────────────────────────────────

export function AccountDialog({
  account,
  open,
  onOpenChange,
}: DialogProps & { account?: TrustAccount }) {
  const editing = Boolean(account);
  const { data: rules } = useTrustRules(account?.id);
  const create = useCreateTrustAccount();
  const update = useUpdateTrustAccount();
  const [name, setName] = useState(account?.accountName ?? "");
  const [number, setNumber] = useState(account?.accountNumber ?? "");
  const [bank, setBank] = useState(account?.bankName ?? "");
  const [type, setType] = useState(account?.accountType ?? "CLIENT_ACCOUNT");
  const [currency, setCurrency] = useState(account?.currency ?? "NGN");
  const [threshold, setThreshold] = useState(
    account?.approvalThreshold ? String(account.approvalThreshold) : "",
  );
  const [error, setError] = useState<string | null>(null);
  const types = rules?.accountTypes?.length
    ? rules.accountTypes
    : ["CLIENT_ACCOUNT", "DESIGNATED_CLIENT_ACCOUNT"];

  const submit = async () => {
    if (!name.trim() || !number.trim())
      return setError("Give the account's name and number.");
    const limit = threshold.trim() === "" ? undefined : Number(threshold);
    if (limit !== undefined && !(limit >= 0))
      return setError("The approval limit must be zero or more.");
    setError(null);
    if (account) {
      await update.mutateAsync({
        id: account.id,
        accountName: name.trim(),
        accountNumber: number.trim(),
        bankName: bank.trim() || undefined,
        // 0 removes the limit.
        approvalThreshold: limit ?? 0,
      });
      toast.success("Trust account updated");
    } else {
      await create.mutateAsync({
        accountName: name.trim(),
        accountNumber: number.trim(),
        bankName: bank.trim() || undefined,
        accountType: type,
        currency: currency.trim().toUpperCase() || undefined,
        approvalThreshold: limit && limit > 0 ? limit : undefined,
      });
      toast.success("Trust account opened");
    }
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <Title>{editing ? "Edit trust account" : "Open trust account"}</Title>
          <DialogDescription>
            The firm&apos;s bank account that holds clients&apos; money. Each
            client gets their own ledger inside it.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field id="acct-name" label="Account name" required>
            <Input id="acct-name" value={name} onChange={(e) => setName(e.target.value)} />
          </Field>
          <Field id="acct-number" label="Account number" required>
            <Input
              id="acct-number"
              value={number}
              onChange={(e) => setNumber(e.target.value)}
            />
          </Field>
          <Field id="acct-bank" label="Bank">
            <Input id="acct-bank" value={bank} onChange={(e) => setBank(e.target.value)} />
          </Field>
          {!editing ? (
            <>
              <Field label="Type">
                <Select value={type} onValueChange={(v) => setType(v as string)}>
                  <SelectTrigger className="w-full">
                    <SelectValue>
                      {(v: string) =>
                        v === "DESIGNATED_CLIENT_ACCOUNT"
                          ? "Designated (one client)"
                          : v === "CLIENT_ACCOUNT"
                            ? "General client account"
                            : v.replaceAll("_", " ")
                      }
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {types.map((t) => (
                      <SelectItem key={t} value={t}>
                        {t === "DESIGNATED_CLIENT_ACCOUNT"
                          ? "Designated (one client)"
                          : t === "CLIENT_ACCOUNT"
                            ? "General client account"
                            : t.replaceAll("_", " ")}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
              <Field id="acct-currency" label="Currency">
                <Input
                  id="acct-currency"
                  maxLength={3}
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value)}
                />
              </Field>
            </>
          ) : null}
          <Field
            id="acct-threshold"
            label="Approval limit"
            hint="Payments out above this need a second person. Empty for no limit."
          >
            <Input
              id="acct-threshold"
              type="number"
              min="0"
              step="0.01"
              value={threshold}
              onChange={(e) => setThreshold(e.target.value)}
            />
          </Field>
        </div>
        <ErrorLine error={error} />
        <Footer
          onCancel={() => onOpenChange(false)}
          onSubmit={submit}
          isPending={create.isPending || update.isPending}
          label={editing ? "Save" : "Open account"}
        />
      </DialogContent>
    </Dialog>
  );
}

// ─── Three-way reconciliation ──────────────────────────────────────────────

type Outstanding = { description: string; amount: string; date: string; reference: string };

export function ReconcileDialog({
  account,
  open,
  onOpenChange,
  onDone,
}: DialogProps & { account: TrustAccount; onDone?: (id: string) => void }) {
  const reconcile = useReconcileTrustAccount();
  const [date, setDate] = useState(today);
  const [bankBalance, setBankBalance] = useState("");
  const [items, setItems] = useState<Outstanding[]>([]);
  const [received, setReceived] = useState<string[]>([]);
  const [notes, setNotes] = useState("");
  // Online payments the provider hadn't paid out as of the statement date.
  const { data: inTransit, isLoading: transitLoading } = useTrustInTransit({
    accountId: account.id,
    asOf: date || undefined,
  });
  const [error, setError] = useState<string | null>(null);

  const setItem = (i: number, patch: Partial<Outstanding>) =>
    setItems((xs) => xs.map((x, j) => (j === i ? { ...x, ...patch } : x)));

  const submit = async () => {
    const bank = Number(bankBalance);
    if (bankBalance.trim() === "" || !Number.isFinite(bank))
      return setError("Enter the bank statement's closing balance.");
    const bad = items.find(
      (it) => !it.description.trim() || !Number.isFinite(Number(it.amount)) || it.amount.trim() === "",
    );
    if (bad) return setError("Every outstanding item needs a description and an amount.");
    setError(null);
    const result = await reconcile.mutateAsync({
      accountId: account.id,
      statementDate: date,
      bankBalance: bank,
      outstandingItems: items.map((it) => ({
        description: it.description.trim(),
        amount: Number(it.amount),
        date: it.date || undefined,
        reference: it.reference.trim() || undefined,
      })),
      receivedOnlinePayments: received,
      notes: notes.trim() || undefined,
    });
    toast.success(
      result.status === "BALANCED"
        ? "Reconciled: everything balances"
        : `Doesn't balance: ${formatMoney(result.difference, result.currency)} difference`,
    );
    onOpenChange(false);
    onDone?.(result.id);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <Title>Reconcile {account.accountName}</Title>
          <DialogDescription>
            Checks the bank&apos;s balance against the cash book and every
            client ledger at the statement date. Online payments the provider
            hadn&apos;t paid out yet are found automatically.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field id="rec-date" label="Bank statement date" required>
            <Input
              id="rec-date"
              type="date"
              max={today()}
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          </Field>
          <Field id="rec-bank" label={`Bank closing balance (${account.currency})`} required>
            <Input
              id="rec-bank"
              type="number"
              step="0.01"
              value={bankBalance}
              onChange={(e) => setBankBalance(e.target.value)}
            />
          </Field>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <Label>Outstanding items</Label>
            <Button
              type="button"
              variant="outline"
              size="xs"
              onClick={() =>
                setItems((xs) => [...xs, { description: "", amount: "", date: "", reference: "" }])
              }
            >
              <RiAddLine className="size-3.5" />
              Add item
            </Button>
          </div>
          <p className="text-xs text-muted-foreground">
            Things the bank hadn&apos;t processed by that date. Negative for
            money out not yet out of the bank (e.g. a cheque not yet
            presented), positive for money in not yet in.
          </p>
          {items.map((it, i) => (
            <div key={i} className="grid grid-cols-[1fr_7rem_auto] items-start gap-2">
              <Input
                aria-label="Description"
                placeholder="Description"
                value={it.description}
                onChange={(e) => setItem(i, { description: e.target.value })}
              />
              <Input
                aria-label="Amount"
                type="number"
                step="0.01"
                placeholder="Amount"
                value={it.amount}
                onChange={(e) => setItem(i, { amount: e.target.value })}
              />
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label="Remove item"
                onClick={() => setItems((xs) => xs.filter((_, j) => j !== i))}
              >
                <RiDeleteBinLine className="size-4" />
              </Button>
              <Input
                aria-label="Date"
                type="date"
                value={it.date}
                onChange={(e) => setItem(i, { date: e.target.value })}
              />
              <Input
                aria-label="Reference"
                placeholder="Reference"
                value={it.reference}
                onChange={(e) => setItem(i, { reference: e.target.value })}
              />
            </div>
          ))}
        </div>

        <div className="space-y-1.5">
          <Label>Online payments already in the bank</Label>
          <p className="text-xs text-muted-foreground">
            Online payments the provider hadn&apos;t paid out by the statement
            date. Tick any that do appear on the bank statement; the rest are
            counted as in transit.
          </p>
          {transitLoading ? (
            <p className="text-[13px] text-muted-foreground">Loading…</p>
          ) : !inTransit?.length ? (
            <p className="text-[13px] text-muted-foreground">None pending at this date.</p>
          ) : (
            <ul className="divide-y divide-border rounded-[3px] border border-border">
              {inTransit.map((t) => (
                <li key={t.transactionId}>
                  <label className="flex cursor-pointer items-start gap-3 px-3 py-2">
                    <input
                      type="checkbox"
                      className="mt-0.5 size-4 accent-[var(--color-primary)]"
                      checked={received.includes(t.reference)}
                      onChange={(e) =>
                        setReceived((xs) =>
                          e.target.checked
                            ? [...xs, t.reference]
                            : xs.filter((r) => r !== t.reference),
                        )
                      }
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block text-[13px]">
                        {t.clientName ?? "—"} · {formatMoney(t.amount, account.currency)}
                      </span>
                      <span className="block font-plexmono text-[11px] text-muted-foreground">
                        {t.reference} · {t.date}
                      </span>
                    </span>
                  </label>
                </li>
              ))}
            </ul>
          )}
        </div>
        <Field id="rec-notes" label="Notes (optional)">
          <Textarea
            id="rec-notes"
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
        </Field>
        <ErrorLine error={error} />
        <Footer
          onCancel={() => onOpenChange(false)}
          onSubmit={submit}
          isPending={reconcile.isPending}
          label="Reconcile"
          pendingLabel="Reconciling..."
        />
      </DialogContent>
    </Dialog>
  );
}
