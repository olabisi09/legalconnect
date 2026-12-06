"use client";

import { useState } from "react";
import { toast } from "sonner";
import { RiAlertLine } from "@remixicon/react";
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
import { CasePicker } from "@/app/(dashboard)/hearings/_components/case-picker";
import {
  useGenerateInvoice,
  useUnbilledWork,
} from "@/hooks/features/use-billing";
import { useDebounce } from "@/hooks/use-debounce";
import { formatMoney } from "@/lib/formatter";

function ToggleRow({
  id,
  label,
  detail,
  checked,
  onCheckedChange,
}: {
  id: string;
  label: string;
  detail: React.ReactNode;
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
}) {
  return (
    <div className="flex items-start justify-between gap-4 border-b border-border py-3 last:border-b-0">
      <div>
        <Label htmlFor={id}>{label}</Label>
        <div className="mt-0.5 font-plexmono text-[11px] text-muted-foreground">
          {detail}
        </div>
      </div>
      <Switch id={id} checked={checked} onCheckedChange={onCheckedChange} />
    </div>
  );
}

/**
 * Creates a draft invoice from the case's unbilled work. Fees and disbursements
 * are added afterwards on the draft itself, where they can also be changed.
 */
export function GenerateInvoiceDialog({
  open,
  onOpenChange,
  defaultCaseId,
  lockCase,
  onCreated,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  defaultCaseId?: string;
  /** Inside a case's page the case is fixed. */
  lockCase?: boolean;
  onCreated?: (invoiceId: string) => void;
}) {
  const [caseId, setCaseId] = useState(defaultCaseId ?? "");
  const [periodStart, setPeriodStart] = useState("");
  const [periodEnd, setPeriodEnd] = useState("");
  const [includeTime, setIncludeTime] = useState(true);
  const [includeExpenses, setIncludeExpenses] = useState(true);
  const [notes, setNotes] = useState("");
  const [error, setError] = useState<string | null>(null);

  const from = useDebounce(periodStart);
  const to = useDebounce(periodEnd);
  const { data: unbilled, isLoading: unbilledLoading } = useUnbilledWork({
    caseId: open ? caseId : "",
    from: from || undefined,
    to: to || undefined,
  });
  const generate = useGenerateInvoice();

  const currency = unbilled?.currency;
  const unpriced = unbilled?.time.unpricedCount ?? 0;
  const blockedByUnpriced = includeTime && unpriced > 0;

  const reset = () => {
    setCaseId(defaultCaseId ?? "");
    setPeriodStart("");
    setPeriodEnd("");
    setIncludeTime(true);
    setIncludeExpenses(true);
    setNotes("");
    setError(null);
  };

  const submit = async () => {
    if (!caseId) return setError("Choose the case to bill.");
    if (periodStart && periodEnd && periodEnd < periodStart)
      return setError("The period can't end before it starts.");
    setError(null);
    const invoice = await generate.mutateAsync({
      caseId,
      billingPeriodStart: periodStart || undefined,
      billingPeriodEnd: periodEnd || undefined,
      includeTime,
      includeExpenses,
      notes: notes.trim() || undefined,
    });
    toast.success("Draft invoice created");
    reset();
    onOpenChange(false);
    onCreated?.(invoice.id);
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        if (!o) reset();
        onOpenChange(o);
      }}
    >
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="font-newsreader text-xl font-medium">
            Generate invoice
          </DialogTitle>
          <DialogDescription>
            Creates a draft from the case&apos;s unbilled work. Add fees and
            disbursements on the draft before sending it.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {!lockCase ? (
            <div className="space-y-1.5">
              <Label>Case</Label>
              <CasePicker value={caseId} onChange={setCaseId} />
            </div>
          ) : null}

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="generate-from">Period start (optional)</Label>
              <Input
                id="generate-from"
                type="date"
                value={periodStart}
                onChange={(e) => setPeriodStart(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="generate-to">Period end (optional)</Label>
              <Input
                id="generate-to"
                type="date"
                value={periodEnd}
                onChange={(e) => setPeriodEnd(e.target.value)}
              />
            </div>
          </div>

          <div className="rounded-[3px] border border-border px-4">
            {!caseId ? (
              <p className="py-3 text-[13px] text-muted-foreground">
                Choose a case to see its unbilled work.
              </p>
            ) : unbilledLoading || !unbilled ? (
              <p className="py-3 text-[13px] text-muted-foreground">
                Checking unbilled work…
              </p>
            ) : (
              <>
                <ToggleRow
                  id="generate-time"
                  label="Include time"
                  checked={includeTime}
                  onCheckedChange={setIncludeTime}
                  detail={
                    unbilled.time.count
                      ? `${unbilled.time.count} entr${unbilled.time.count === 1 ? "y" : "ies"} · ${unbilled.time.hours} h · ${formatMoney(unbilled.time.amount, currency)} before tax`
                      : "No unbilled time in this period"
                  }
                />
                <ToggleRow
                  id="generate-expenses"
                  label="Include expenses"
                  checked={includeExpenses}
                  onCheckedChange={setIncludeExpenses}
                  detail={
                    unbilled.expenses.count
                      ? `${unbilled.expenses.count} expense${unbilled.expenses.count === 1 ? "" : "s"} · ${formatMoney(unbilled.expenses.amount, currency)}`
                      : "No approved, unbilled expenses in this period"
                  }
                />
              </>
            )}
          </div>

          {blockedByUnpriced ? (
            <p className="flex items-start gap-2 rounded-[3px] bg-lc-stamp/10 px-3 py-2 text-xs text-lc-stamp">
              <RiAlertLine className="mt-px size-4 shrink-0" />
              {unpriced} time entr{unpriced === 1 ? "y has" : "ies have"} no
              rate. Give them a rate (or set the case&apos;s hourly rate), or
              leave time out of this invoice.
            </p>
          ) : null}

          <div className="space-y-1.5">
            <Label htmlFor="generate-notes">Notes to the client (optional)</Label>
            <Textarea
              id="generate-notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={2}
              maxLength={4000}
            />
          </div>

          {error ? (
            <p className="text-xs font-medium text-destructive">{error}</p>
          ) : null}
        </div>

        <DialogFooter className="pt-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={generate.isPending}
          >
            Cancel
          </Button>
          <AppButton
            type="button"
            className="bg-primary text-primary-foreground hover:bg-lc-stamp-dark"
            loading={generate.isPending}
            loadingText="Generating..."
            disabled={!caseId || blockedByUnpriced}
            onClick={submit}
          >
            Create draft
          </AppButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
