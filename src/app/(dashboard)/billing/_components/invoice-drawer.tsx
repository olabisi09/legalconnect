"use client";

import { useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import {
  RiAddLine,
  RiArrowGoBackLine,
  RiCheckDoubleLine,
  RiCloseCircleLine,
  RiDeleteBinLine,
  RiDownloadLine,
  RiEditLine,
  RiFileTransferLine,
  RiHandCoinLine,
  RiMailSendLine,
  RiSendPlaneLine,
  RiSubtractLine,
  RiEraserLine,
} from "@remixicon/react";

import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer";
import { Button } from "@/components/ui/button";
import {
  useApproveInvoice,
  useCancelInvoice,
  useDownloadInvoicePdf,
  useExportInvoiceLedes,
  useInvoiceDetails,
  useInvoiceHistory,
  useInvoicePayments,
  useRemoveInvoiceLine,
  useReturnInvoiceToDraft,
  useSendInvoice,
  useSubmitInvoiceForReview,
  useVoidInvoice,
  useWriteOffs,
} from "@/hooks/features/use-billing";
import { usePermission } from "@/hooks/use-permission";
import { P } from "@/lib/permissions";
import {
  formatCalendarDate,
  formatDateTimeString,
  formatMoney,
} from "@/lib/formatter";
import type {
  Invoice,
  InvoiceAction,
  InvoiceLineItem,
} from "@/types/billing";
import { PAYMENT_METHOD_LABELS, type PaymentMethod } from "@/types/billing";
import { INVOICE_STATUS_LABELS, InvoiceStatusBadge } from "./billing-badges";
import {
  ConfirmDialog,
  CreditDialog,
  EditInvoiceDialog,
  isSourcedLine,
  LineItemDialog,
  ReasonDialog,
  RecordPaymentDialog,
  WriteOffDialog,
} from "./invoice-dialogs";
import { appliedTotal, InvoiceWriteOffs } from "./write-offs";

type DialogKey =
  | "submit"
  | "approve"
  | "return"
  | "send"
  | "cancel"
  | "void"
  | "payment"
  | "memo"
  | "note"
  | "edit"
  | "add-line"
  | "write-off"
  | null;

function SectionCard({
  title,
  action,
  children,
}: {
  title: string;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="mt-4 rounded-[3px] border border-border p-4">
      <div className="mb-1 flex items-center justify-between gap-2">
        <p className="font-plexmono text-[10px] uppercase tracking-wide text-muted-foreground">
          {title}
        </p>
        {action}
      </div>
      {children}
    </div>
  );
}

function LedgerRow({
  label,
  value,
  strong,
  tone,
}: {
  label: string;
  value: React.ReactNode;
  strong?: boolean;
  tone?: "alert" | "positive";
}) {
  const toneClass =
    tone === "alert"
      ? "text-lc-stamp"
      : tone === "positive"
        ? "text-lc-ledger"
        : "text-foreground";
  return (
    <div className="flex items-start justify-between gap-4 border-b border-border py-2.5 last:border-b-0">
      <span className="font-plexmono text-[10.5px] uppercase tracking-wide text-muted-foreground">
        {label}
      </span>
      <span
        className={`max-w-64 text-right text-[13px] tabular-nums ${strong ? "font-semibold" : "font-medium"} ${toneClass}`}
      >
        {value}
      </span>
    </div>
  );
}

const ITEM_TYPE_LABELS: Record<string, string> = {
  TIME: "Time",
  EXPENSE: "Expense",
  FEE: "Fee",
  DISBURSEMENT: "Disbursement",
};

function LineItems({
  invoice,
  canEdit,
  onEdit,
  onRemove,
}: {
  invoice: Invoice;
  canEdit: boolean;
  onEdit: (line: InvoiceLineItem) => void;
  onRemove: (line: InvoiceLineItem) => void;
}) {
  if (!invoice.lineItems?.length) {
    return (
      <p className="py-3 text-[13px] text-muted-foreground">
        No lines yet.{canEdit ? " Add a fee or disbursement to start." : ""}
      </p>
    );
  }

  return (
    <ul className="divide-y divide-border">
      {invoice.lineItems.map((line) => (
        <li key={line.id} className="flex items-start gap-3 py-3">
          <div className="min-w-0 flex-1">
            <p className="text-[13px] leading-snug text-foreground">
              {line.description}
            </p>
            <p className="mt-1 font-plexmono text-[11px] text-muted-foreground">
              {formatCalendarDate(line.entryDate)} ·{" "}
              {ITEM_TYPE_LABELS[line.itemType] ?? line.itemType} ·{" "}
              {line.quantity}
              {line.itemType === "TIME" ? " h" : ""} ×{" "}
              {formatMoney(line.rate, invoice.currency)}
              {line.taxAmount ? (
                <>
                  {" "}
                  · tax {formatMoney(line.taxAmount, invoice.currency)}
                  {line.taxRate != null ? ` (${line.taxRate}%)` : ""}
                </>
              ) : null}
            </p>
          </div>
          <span className="shrink-0 font-plexmono text-[13px] tabular-nums">
            {formatMoney(line.amount, invoice.currency)}
          </span>
          {canEdit ? (
            <div className="flex shrink-0 gap-1">
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label="Edit line"
                onClick={() => onEdit(line)}
              >
                <RiEditLine className="size-4" />
              </Button>
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label="Remove line"
                className="text-lc-stamp hover:bg-lc-stamp/10"
                onClick={() => onRemove(line)}
              >
                <RiDeleteBinLine className="size-4" />
              </Button>
            </div>
          ) : null}
        </li>
      ))}
    </ul>
  );
}

function Payments({ invoice }: { invoice: Invoice }) {
  const { data: payments, isLoading } = useInvoicePayments(invoice.id);
  if (isLoading) {
    return <p className="py-2 text-[13px] text-muted-foreground">Loading…</p>;
  }
  if (!payments?.length) {
    return (
      <p className="py-2 text-[13px] text-muted-foreground">
        No payments recorded.
      </p>
    );
  }
  return (
    <ul className="divide-y divide-border">
      {payments.map((p) => (
        <li key={p.id} className="flex items-start justify-between gap-4 py-2.5">
          <div>
            <p className="text-[13px] font-medium">
              {p.reversalOf ? "Reversed: " : ""}
              {PAYMENT_METHOD_LABELS[p.paymentMethod as PaymentMethod] ??
                p.paymentMethod ??
                "Payment"}
            </p>
            <p className="mt-0.5 font-plexmono text-[11px] text-muted-foreground">
              {formatCalendarDate(p.paymentDate ?? p.createdAt)}
              {p.paymentReference ? ` · ${p.paymentReference}` : ""}
            </p>
          </div>
          <span
            className={`font-plexmono text-[13px] tabular-nums ${p.amount < 0 ? "text-lc-stamp" : "text-lc-ledger"}`}
          >
            {formatMoney(p.amount, invoice.currency)}
          </span>
        </li>
      ))}
    </ul>
  );
}

function History({ invoiceId }: { invoiceId: string }) {
  const { data: entries, isLoading } = useInvoiceHistory(invoiceId);
  if (isLoading) {
    return <p className="py-2 text-[13px] text-muted-foreground">Loading…</p>;
  }
  if (!entries?.length) {
    return (
      <p className="py-2 text-[13px] text-muted-foreground">No history yet.</p>
    );
  }
  const describe = (e: (typeof entries)[number]) => {
    if (e.event === "CREATED") return "Created";
    if (e.event === "EDITED") return "Edited";
    const to = e.toStatus ? INVOICE_STATUS_LABELS[e.toStatus] : "—";
    return e.fromStatus
      ? `${INVOICE_STATUS_LABELS[e.fromStatus]} → ${to}`
      : to;
  };
  return (
    <ol className="relative ml-1.5 border-l border-border">
      {entries.map((e) => (
        <li key={e.id} className="relative pb-3 pl-4 last:pb-0">
          <span className="absolute -left-[4.5px] top-1.5 h-2 w-2 rounded-full bg-primary" />
          <p className="text-[13px] font-medium">{describe(e)}</p>
          <p className="font-plexmono text-[11px] text-muted-foreground">
            {formatDateTimeString(e.occurredAt)} · {e.actorName ?? "System"}
          </p>
          {e.reason ? (
            <p className="mt-0.5 text-[12.5px] text-muted-foreground">
              {e.reason}
            </p>
          ) : null}
        </li>
      ))}
    </ol>
  );
}

/** Buttons in the order a biller works through them; only those the backend allows appear. */
function ActionBar({
  actions,
  onOpen,
  onDownload,
  onExport,
  downloading,
  exporting,
}: {
  actions: Set<InvoiceAction>;
  onOpen: (key: DialogKey) => void;
  onDownload: () => void;
  onExport: () => void;
  downloading: boolean;
  exporting: boolean;
}) {
  const primary = "bg-primary text-primary-foreground hover:bg-lc-stamp-dark";
  const danger = "border-lc-stamp/40 text-lc-stamp hover:bg-lc-stamp/10";
  return (
    <div className="flex flex-wrap gap-2">
      {actions.has("SUBMIT_FOR_REVIEW") ? (
        <Button size="sm" className={primary} onClick={() => onOpen("submit")}>
          <RiSendPlaneLine className="mr-1.5 h-4 w-4" />
          Submit for review
        </Button>
      ) : null}
      {actions.has("APPROVE") ? (
        <Button size="sm" className={primary} onClick={() => onOpen("approve")}>
          <RiCheckDoubleLine className="mr-1.5 h-4 w-4" />
          Approve
        </Button>
      ) : null}
      {actions.has("SEND") ? (
        <Button size="sm" className={primary} onClick={() => onOpen("send")}>
          <RiMailSendLine className="mr-1.5 h-4 w-4" />
          Send to client
        </Button>
      ) : null}
      {actions.has("RECORD_PAYMENT") ? (
        <Button
          size="sm"
          className="bg-lc-ledger text-lc-paper hover:bg-lc-ledger/90"
          onClick={() => onOpen("payment")}
        >
          <RiHandCoinLine className="mr-1.5 h-4 w-4" />
          Record payment
        </Button>
      ) : null}
      {actions.has("EDIT") ? (
        <Button variant="outline" size="sm" onClick={() => onOpen("edit")}>
          <RiEditLine className="mr-1.5 h-4 w-4" />
          Edit details
        </Button>
      ) : null}
      {actions.has("RETURN_TO_DRAFT") ? (
        <Button variant="outline" size="sm" onClick={() => onOpen("return")}>
          <RiArrowGoBackLine className="mr-1.5 h-4 w-4" />
          Return to draft
        </Button>
      ) : null}
      {actions.has("CREDIT_MEMO") ? (
        <Button variant="outline" size="sm" onClick={() => onOpen("memo")}>
          <RiSubtractLine className="mr-1.5 h-4 w-4" />
          Credit memo
        </Button>
      ) : null}
      {actions.has("CREATE_CREDIT_NOTE") ? (
        <Button variant="outline" size="sm" onClick={() => onOpen("note")}>
          <RiSubtractLine className="mr-1.5 h-4 w-4" />
          Credit note
        </Button>
      ) : null}
      {actions.has("WRITE_OFF") ? (
        <Button
          variant="outline"
          size="sm"
          className={danger}
          onClick={() => onOpen("write-off")}
        >
          <RiEraserLine className="mr-1.5 h-4 w-4" />
          Write off
        </Button>
      ) : null}
      {actions.has("DOWNLOAD_PDF") ? (
        <Button
          variant="outline"
          size="sm"
          onClick={onDownload}
          disabled={downloading}
        >
          <RiDownloadLine className="mr-1.5 h-4 w-4" />
          {downloading ? "Preparing…" : "PDF"}
        </Button>
      ) : null}
      {actions.has("EXPORT") ? (
        <Button
          variant="outline"
          size="sm"
          onClick={onExport}
          disabled={exporting}
        >
          <RiFileTransferLine className="mr-1.5 h-4 w-4" />
          {exporting ? "Exporting…" : "LEDES"}
        </Button>
      ) : null}
      {actions.has("CANCEL") ? (
        <Button
          variant="outline"
          size="sm"
          className={danger}
          onClick={() => onOpen("cancel")}
        >
          <RiCloseCircleLine className="mr-1.5 h-4 w-4" />
          Cancel
        </Button>
      ) : null}
      {actions.has("VOID") ? (
        <Button
          variant="outline"
          size="sm"
          className={danger}
          onClick={() => onOpen("void")}
        >
          <RiCloseCircleLine className="mr-1.5 h-4 w-4" />
          Void
        </Button>
      ) : null}
    </div>
  );
}

export function InvoiceDrawer({
  invoiceId: id,
  onOpenChange,
  showCaseLink = true,
}: {
  invoiceId: string | null;
  onOpenChange: (open: boolean) => void;
  /** Off inside a case's own page, where linking back to the case is pointless. */
  showCaseLink?: boolean;
}) {
  const { data: invoice, isLoading } = useInvoiceDetails(id ?? "");
  // Finance can see every invoice but can't open cases (no CASE:READ); don't link them to a 403.
  const { has } = usePermission();
  const linkCase = showCaseLink && has(P.CASE_READ);
  // An invoice rarely has more than a handful of write-offs; 50 covers it.
  const { data: writeOffPage } = useWriteOffs(
    { invoiceId: id ?? undefined, size: 50 },
    Boolean(id),
  );
  const writeOffs = writeOffPage?.data ?? [];
  const writtenOff = appliedTotal(writeOffs);
  const [dialog, setDialog] = useState<DialogKey>(null);
  const [lineToEdit, setLineToEdit] = useState<InvoiceLineItem | null>(null);
  const [lineToRemove, setLineToRemove] = useState<InvoiceLineItem | null>(
    null,
  );

  const submitForReview = useSubmitInvoiceForReview();
  const approve = useApproveInvoice();
  const returnToDraft = useReturnInvoiceToDraft();
  const send = useSendInvoice();
  const cancel = useCancelInvoice();
  const voidInvoice = useVoidInvoice();
  const removeLine = useRemoveInvoiceLine();
  const downloadPdf = useDownloadInvoicePdf();
  const exportLedes = useExportInvoiceLedes();

  const open = Boolean(id);
  const actions = new Set(invoice?.availableActions ?? []);
  const canEdit = actions.has("EDIT");
  const closeDialog = (o: boolean) => !o && setDialog(null);

  return (
    <>
      <Drawer open={open} onOpenChange={onOpenChange} swipeDirection="right">
        <DrawerContent className="ml-auto h-full w-full max-w-2xl rounded-none border-l border-border">
          {isLoading || !invoice ? (
            <div className="p-6">
              <p className="text-sm text-muted-foreground">Loading…</p>
            </div>
          ) : (
            <>
              <DrawerHeader className="border-b border-border text-left">
                <p className="font-plexmono text-[10.5px] uppercase tracking-wide text-primary">
                  § Invoice
                </p>
                <DrawerTitle className="font-newsreader text-xl font-medium">
                  {invoice.invoiceNumber || "Draft invoice"}
                </DrawerTitle>
                <DrawerDescription className="flex flex-wrap items-center gap-2 pt-1">
                  <InvoiceStatusBadge value={invoice.status} />
                  <span className="font-plexmono text-[11px] uppercase tracking-wide text-muted-foreground">
                    {formatMoney(invoice.total, invoice.currency)}
                  </span>
                </DrawerDescription>
              </DrawerHeader>

              <div className="flex-1 overflow-y-auto px-6 py-5">
                {actions.size === 0 ? (
                  <p className="text-[13px] text-muted-foreground">
                    {invoice.status === "REVIEW"
                      ? "Waiting for someone who can approve invoices."
                      : invoice.status === "APPROVED"
                        ? "Approved. Waiting for someone who can send invoices."
                        : "There's nothing for you to do on this invoice."}
                  </p>
                ) : null}
                <ActionBar
                  actions={actions}
                  onOpen={setDialog}
                  downloading={downloadPdf.isPending}
                  exporting={exportLedes.isPending}
                  onDownload={() => downloadPdf.mutate(invoice.id)}
                  onExport={() => exportLedes.mutate(invoice.id)}
                />

                <SectionCard title="Amounts">
                  <LedgerRow
                    label="Subtotal"
                    value={formatMoney(invoice.subtotal, invoice.currency)}
                  />
                  <LedgerRow
                    label="Tax"
                    value={formatMoney(invoice.tax, invoice.currency)}
                  />
                  <LedgerRow
                    label="Total"
                    strong
                    value={formatMoney(invoice.total, invoice.currency)}
                  />
                  <LedgerRow
                    label="Paid"
                    tone={invoice.amountPaid > 0 ? "positive" : undefined}
                    value={formatMoney(invoice.amountPaid, invoice.currency)}
                  />
                  {invoice.amountCredited ? (
                    <LedgerRow
                      label="Credited"
                      value={`− ${formatMoney(invoice.amountCredited, invoice.currency)}`}
                    />
                  ) : null}
                  {writtenOff ? (
                    <LedgerRow
                      label="Written off"
                      value={`− ${formatMoney(writtenOff, invoice.currency)}`}
                    />
                  ) : null}
                  <LedgerRow
                    label="Still due"
                    strong
                    tone={invoice.status === "OVERDUE" ? "alert" : undefined}
                    value={formatMoney(invoice.amountDue, invoice.currency)}
                  />
                </SectionCard>

                <SectionCard title="Details">
                  <LedgerRow
                    label="Case"
                    value={
                      linkCase ? (
                        <Link
                          href={`/cases/${invoice.caseId}`}
                          className="underline-offset-2 hover:underline"
                        >
                          {invoice.caseTitle || "Open case"}
                        </Link>
                      ) : (
                        invoice.caseTitle || "—"
                      )
                    }
                  />
                  <LedgerRow
                    label="Case number"
                    value={invoice.caseNumber || "—"}
                  />
                  <LedgerRow label="Client" value={invoice.clientName || "—"} />
                  <LedgerRow
                    label="Period"
                    value={
                      invoice.billingPeriodStart || invoice.billingPeriodEnd
                        ? `${formatCalendarDate(invoice.billingPeriodStart)} – ${formatCalendarDate(invoice.billingPeriodEnd)}`
                        : "—"
                    }
                  />
                  <LedgerRow
                    label="Due date"
                    value={formatCalendarDate(invoice.dueDate)}
                  />
                  <LedgerRow
                    label="Created"
                    value={`${formatCalendarDate(invoice.createdAt)}${invoice.createdByName ? ` · ${invoice.createdByName}` : ""}`}
                  />
                  {invoice.reviewRequestedAt ? (
                    <LedgerRow
                      label="Sent for review"
                      value={`${formatCalendarDate(invoice.reviewRequestedAt)}${invoice.reviewRequestedByName ? ` · ${invoice.reviewRequestedByName}` : ""}`}
                    />
                  ) : null}
                  {invoice.approvedAt ? (
                    <LedgerRow
                      label="Approved"
                      value={`${formatCalendarDate(invoice.approvedAt)}${invoice.approvedByName ? ` · ${invoice.approvedByName}` : ""}`}
                    />
                  ) : null}
                  {invoice.sentAt ? (
                    <LedgerRow
                      label="Sent"
                      value={formatCalendarDate(invoice.sentAt)}
                    />
                  ) : null}
                  {invoice.notes ? (
                    <p className="mt-3 whitespace-pre-line text-[13px] leading-relaxed text-muted-foreground">
                      {invoice.notes}
                    </p>
                  ) : null}
                </SectionCard>

                <SectionCard
                  title={`Lines (${invoice.lineItems?.length ?? 0})`}
                  action={
                    canEdit ? (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setDialog("add-line")}
                      >
                        <RiAddLine className="mr-1 h-4 w-4" />
                        Add line
                      </Button>
                    ) : null
                  }
                >
                  <LineItems
                    invoice={invoice}
                    canEdit={canEdit}
                    onEdit={setLineToEdit}
                    onRemove={setLineToRemove}
                  />
                </SectionCard>

                {invoice.amountPaid > 0 ||
                actions.has("RECORD_PAYMENT") ? (
                  <SectionCard title="Payments">
                    <Payments invoice={invoice} />
                  </SectionCard>
                ) : null}

                {writeOffs.length ? (
                  <SectionCard title={`Write-offs (${writeOffs.length})`}>
                    <InvoiceWriteOffs writeOffs={writeOffs} />
                  </SectionCard>
                ) : null}

                <SectionCard title="History">
                  <div className="pt-2">
                    <History invoiceId={invoice.id} />
                  </div>
                </SectionCard>
              </div>
            </>
          )}
        </DrawerContent>
      </Drawer>

      {invoice ? (
        <>
          <ConfirmDialog
            open={dialog === "submit"}
            onOpenChange={closeDialog}
            title="Submit for review"
            description="The people who can approve invoices are notified. You can't approve an invoice you submitted unless nobody else can."
            confirmLabel="Submit"
            pendingLabel="Submitting..."
            isPending={submitForReview.isPending}
            onConfirm={async () => {
              await submitForReview.mutateAsync(invoice.id);
              toast.success("Sent for review");
            }}
          />
          <ConfirmDialog
            open={dialog === "approve"}
            onOpenChange={closeDialog}
            title="Approve invoice"
            description={`Approves ${invoice.invoiceNumber} for ${formatMoney(invoice.total, invoice.currency)}. It can then be sent to the client.`}
            confirmLabel="Approve"
            pendingLabel="Approving..."
            isPending={approve.isPending}
            onConfirm={async () => {
              await approve.mutateAsync(invoice.id);
              toast.success("Invoice approved");
            }}
          />
          <ConfirmDialog
            open={dialog === "return"}
            onOpenChange={closeDialog}
            title="Return to draft"
            description="Takes the invoice out of review so it can be changed. It has to be submitted again afterwards."
            confirmLabel="Return to draft"
            pendingLabel="Returning..."
            isPending={returnToDraft.isPending}
            onConfirm={async () => {
              await returnToDraft.mutateAsync(invoice.id);
              toast.success("Invoice is back in draft");
            }}
          />
          <ConfirmDialog
            open={dialog === "send"}
            onOpenChange={closeDialog}
            title="Send to client"
            description={
              <>
                Emails {invoice.clientName || "the case's clients"} the invoice
                with a link to pay{" "}
                {formatMoney(invoice.total, invoice.currency)}.
                {invoice.status === "DRAFT"
                  ? " Sending a draft also reviews and approves it in the same step."
                  : ""}{" "}
                It can&apos;t be edited after this.
              </>
            }
            confirmLabel="Send invoice"
            pendingLabel="Sending..."
            isPending={send.isPending}
            onConfirm={async () => {
              await send.mutateAsync(invoice.id);
              toast.success("Invoice sent");
            }}
          />
          <ReasonDialog
            open={dialog === "cancel"}
            onOpenChange={closeDialog}
            title="Cancel invoice"
            description="This is final. Any time or expenses on it become unbilled again, ready for the next invoice."
            confirmLabel="Cancel invoice"
            pendingLabel="Cancelling..."
            isPending={cancel.isPending}
            onConfirm={async (reason) => {
              await cancel.mutateAsync({ id: invoice.id, reason });
              toast.success("Invoice cancelled");
            }}
          />
          <ReasonDialog
            open={dialog === "void"}
            onOpenChange={closeDialog}
            title="Void invoice"
            description="This is final. The number stays used; any time or expenses on it become unbilled again."
            confirmLabel="Void invoice"
            pendingLabel="Voiding..."
            isPending={voidInvoice.isPending}
            onConfirm={async (reason) => {
              await voidInvoice.mutateAsync({ id: invoice.id, reason });
              toast.success("Invoice voided");
            }}
          />
          {dialog === "payment" ? (
            <RecordPaymentDialog
              invoice={invoice}
              open
              onOpenChange={closeDialog}
            />
          ) : null}
          {dialog === "memo" || dialog === "note" ? (
            <CreditDialog
              invoice={invoice}
              kind={dialog === "memo" ? "memo" : "note"}
              open
              onOpenChange={closeDialog}
            />
          ) : null}
          {dialog === "write-off" ? (
            <WriteOffDialog
              invoice={invoice}
              open
              onOpenChange={closeDialog}
            />
          ) : null}
          {dialog === "edit" ? (
            <EditInvoiceDialog
              invoice={invoice}
              open
              onOpenChange={closeDialog}
            />
          ) : null}
          {dialog === "add-line" ? (
            <LineItemDialog
              invoice={invoice}
              open
              onOpenChange={closeDialog}
            />
          ) : null}
          {lineToEdit ? (
            <LineItemDialog
              key={lineToEdit.id}
              invoice={invoice}
              line={lineToEdit}
              open
              onOpenChange={(o) => !o && setLineToEdit(null)}
            />
          ) : null}
          <ConfirmDialog
            open={Boolean(lineToRemove)}
            onOpenChange={(o) => !o && setLineToRemove(null)}
            title="Remove line"
            description={
              lineToRemove && isSourcedLine(lineToRemove)
                ? "The time entry or expense behind this line becomes unbilled again."
                : "The line is removed and the totals worked out again."
            }
            confirmLabel="Remove"
            pendingLabel="Removing..."
            danger
            isPending={removeLine.isPending}
            onConfirm={async () => {
              if (!lineToRemove) return;
              await removeLine.mutateAsync({
                id: invoice.id,
                lineId: lineToRemove.id,
              });
              toast.success("Line removed");
            }}
          />
        </>
      ) : null}
    </>
  );
}
