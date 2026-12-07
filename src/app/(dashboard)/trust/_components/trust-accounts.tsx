"use client";

import { useState } from "react";
import { toast } from "sonner";
import { RiAddLine } from "@remixicon/react";
import { AppButton } from "@/components/app-button";
import { AppEmpty } from "@/components/app-empty";
import { DataTable } from "@/components/data-table";
import type { TableColumnDef } from "@/components/data-table-features";
import { Button } from "@/components/ui/button";
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  useCloseTrustAccount,
  useSaveTrustSettings,
  useTrustSettings,
  useRequestTrustCollection,
  useSignOffReconciliation,
  useStopTrustCollection,
  useTrustAccounts,
  useTrustReconciliation,
  useTrustReconciliations,
} from "@/hooks/features/use-trust";
import { usePermission } from "@/hooks/use-permission";
import { formatCalendarDate, formatDateTimeString, formatMoney } from "@/lib/formatter";
import { P } from "@/lib/permissions";
import { ConfirmDialog } from "@/app/(dashboard)/billing/_components/invoice-dialogs";
import type { TrustAccount, TrustReconciliation } from "@/types/trust";
import { ClosedBadge, ReconciliationStatusBadge } from "./trust-badges";
import { AccountDialog, ReconcileDialog } from "./trust-dialogs";

const Mono = ({ children, className = "" }: { children: React.ReactNode; className?: string }) => (
  <span className={`font-plexmono text-[12.5px] tabular-nums ${className}`}>{children}</span>
);

/** Picks one trust account; with a single account it just shows its name. */
export function AccountPicker({
  value,
  onChange,
  includeClosed = false,
}: {
  value: string;
  onChange: (id: string) => void;
  includeClosed?: boolean;
}) {
  const { data } = useTrustAccounts();
  const accounts = (data ?? []).filter((a) => includeClosed || !a.closedAt);
  return (
    <div className="w-64">
      <Select value={value} onValueChange={(v) => onChange(v as string)}>
        <SelectTrigger className="w-full" aria-label="Trust account">
          <SelectValue placeholder="Choose a trust account">
            {(v: string) => {
              const a = accounts.find((x) => x.id === v);
              return a ? `${a.accountName} · ${a.currency}` : "Choose a trust account";
            }}
          </SelectValue>
        </SelectTrigger>
        <SelectContent>
          {accounts.map((a) => (
            <SelectItem key={a.id} value={a.id}>
              {a.accountName} · {a.currency}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

/** The first open account, so a firm with one trust account never has to pick. */
export function useDefaultAccountId() {
  const { data } = useTrustAccounts();
  return (data ?? []).find((a) => !a.closedAt)?.id ?? "";
}

// ─── Reconciliation ────────────────────────────────────────────────────────

function ReconciliationDrawer({
  id,
  onOpenChange,
}: {
  id: string | null;
  onOpenChange: (open: boolean) => void;
}) {
  const { data: rec, isLoading } = useTrustReconciliation(id ?? "");
  const signOff = useSignOffReconciliation();
  const [confirm, setConfirm] = useState(false);
  const row = (label: string, value: React.ReactNode, strong?: boolean) => (
    <div className="flex items-start justify-between gap-4 border-b border-border py-2.5 last:border-b-0">
      <span className="font-plexmono text-[10.5px] uppercase tracking-wide text-muted-foreground">{label}</span>
      <span className={`text-right text-[13px] tabular-nums ${strong ? "font-semibold" : "font-medium"}`}>
        {value}
      </span>
    </div>
  );

  return (
    <>
      <Drawer open={Boolean(id)} onOpenChange={onOpenChange} swipeDirection="right">
        <DrawerContent className="ml-auto h-full w-full max-w-xl rounded-none border-l border-border">
          {isLoading || !rec ? (
            <p className="p-6 text-sm text-muted-foreground">Loading…</p>
          ) : (
            <>
              <DrawerHeader className="border-b border-border text-left">
                <p className="font-plexmono text-[10.5px] uppercase tracking-wide text-primary">
                  § Reconciliation
                </p>
                <DrawerTitle className="font-newsreader text-xl font-medium">
                  Bank statement of {formatCalendarDate(rec.statementDate)}
                </DrawerTitle>
                <DrawerDescription className="flex flex-wrap items-center gap-2 pt-1">
                  <ReconciliationStatusBadge value={rec.status} />
                  <span className="text-xs">
                    {rec.signedOffAt
                      ? `Signed off by ${rec.signedOffByName ?? "—"} · ${formatCalendarDate(rec.signedOffAt)}`
                      : "Not signed off"}
                  </span>
                </DrawerDescription>
              </DrawerHeader>
              <div className="flex-1 overflow-y-auto px-6 py-5">
                {rec.availableActions?.includes("SIGN_OFF") ? (
                  <Button
                    size="sm"
                    className="bg-primary text-primary-foreground hover:bg-lc-stamp-dark"
                    onClick={() => setConfirm(true)}
                  >
                    Sign off
                  </Button>
                ) : !rec.signedOffAt ? (
                  <p className="text-[13px] text-muted-foreground">
                    Someone other than the person who prepared it signs it off.
                  </p>
                ) : null}

                <div className="mt-4 rounded-[3px] border border-border p-4">
                  <p className="mb-1 font-plexmono text-[10px] uppercase tracking-wide text-muted-foreground">
                    Three-way check
                  </p>
                  {row("Bank balance", formatMoney(rec.bankBalance, rec.currency), true)}
                  {row("Cash book", formatMoney(rec.bookBalance, rec.currency))}
                  {row("Client ledgers total", formatMoney(rec.ledgerTotal, rec.currency))}
                  {row("In transit (online)", formatMoney(rec.inTransit, rec.currency))}
                  {row("Outstanding items", formatMoney(rec.outstanding, rec.currency))}
                  {row("Expected bank balance", formatMoney(rec.expectedBankBalance, rec.currency))}
                  {row(
                    "Difference",
                    <span className={rec.difference ? "text-lc-stamp" : "text-lc-ledger"}>
                      {formatMoney(rec.difference, rec.currency)}
                    </span>,
                    true,
                  )}
                </div>

                {rec.items?.length ? (
                  <div className="mt-4 rounded-[3px] border border-border p-4">
                    <p className="mb-1 font-plexmono text-[10px] uppercase tracking-wide text-muted-foreground">
                      Items ({rec.items.length})
                    </p>
                    <ul className="divide-y divide-border">
                      {rec.items.map((it, i) => (
                        <li key={i} className="flex items-start justify-between gap-4 py-2.5">
                          <div>
                            <p className="text-[13px]">{it.description}</p>
                            <p className="font-plexmono text-[11px] text-muted-foreground">
                              {it.type.replaceAll("_", " ").toLowerCase()}
                              {it.date ? ` · ${formatCalendarDate(it.date)}` : ""}
                              {it.reference ? ` · ${it.reference}` : ""}
                            </p>
                          </div>
                          <Mono>{formatMoney(it.amount, rec.currency)}</Mono>
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}

                <p className="mt-4 text-xs text-muted-foreground">
                  Prepared by {rec.preparedByName ?? "—"} · {formatDateTimeString(rec.preparedAt)}
                </p>
                {rec.notes ? (
                  <p className="mt-2 whitespace-pre-line text-[13px] text-muted-foreground">{rec.notes}</p>
                ) : null}
              </div>
            </>
          )}
        </DrawerContent>
      </Drawer>
      {rec ? (
        <ConfirmDialog
          open={confirm}
          onOpenChange={setConfirm}
          title="Sign off reconciliation"
          description={`Confirms the ${formatCalendarDate(rec.statementDate)} reconciliation as checked${rec.status === "UNBALANCED" ? `, although it's ${formatMoney(rec.difference, rec.currency)} out` : ""}.`}
          confirmLabel="Sign off"
          pendingLabel="Signing off..."
          isPending={signOff.isPending}
          onConfirm={async () => {
            await signOff.mutateAsync(rec.id);
            toast.success("Reconciliation signed off");
          }}
        />
      ) : null}
    </>
  );
}

const reconciliationColumns: Array<TableColumnDef<TrustReconciliation>> = [
  {
    accessorKey: "statementDate",
    header: "Statement date",
    cell: (row) => formatCalendarDate(row.getValue<string>()),
  },
  {
    accessorKey: "status",
    header: "Result",
    cell: ({ row }) => <ReconciliationStatusBadge value={row.original.status} />,
  },
  {
    accessorKey: "bankBalance",
    header: "Bank",
    cell: ({ row }) => <Mono>{formatMoney(row.original.bankBalance, row.original.currency)}</Mono>,
  },
  {
    accessorKey: "difference",
    header: "Difference",
    cell: ({ row }) => (
      <Mono className={row.original.difference ? "text-lc-stamp" : ""}>
        {formatMoney(row.original.difference, row.original.currency)}
      </Mono>
    ),
  },
  {
    id: "who",
    header: "Prepared / signed off",
    cell: ({ row }) => (
      <span className="text-xs text-muted-foreground">
        {row.original.preparedByName ?? "—"}
        {" / "}
        {row.original.signedOffByName ?? "not yet"}
      </span>
    ),
  },
];

/** How often the firm reconciles; drives each account's "reconciliation due". */
function ReconciliationInterval() {
  const { data: settings } = useTrustSettings();
  const save = useSaveTrustSettings();
  const [editing, setEditing] = useState(false);
  const [days, setDays] = useState("");
  if (!settings) return null;
  const usingDefault = settings.reconciliationIntervalDays === null;

  const submit = async () => {
    const value = days.trim() === "" ? null : Number(days);
    if (value !== null && !(Number.isInteger(value) && value >= 1 && value <= 366)) {
      toast.error("Use a whole number of days from 1 to 366, or leave it empty for the default.");
      return;
    }
    await save.mutateAsync({ reconciliationIntervalDays: value });
    toast.success("Reconciliation interval saved");
    setEditing(false);
  };

  if (!editing) {
    return (
      <p className="text-xs text-muted-foreground">
        Reconcile every {settings.effectiveReconciliationIntervalDays} days
        {usingDefault ? " (the default for your trust rules)" : ""}.{" "}
        <button
          type="button"
          className="underline underline-offset-2 hover:text-foreground"
          onClick={() => {
            setDays(settings.reconciliationIntervalDays?.toString() ?? "");
            setEditing(true);
          }}
        >
          Change
        </button>
      </p>
    );
  }
  return (
    <div className="flex flex-wrap items-end gap-2">
      <div className="space-y-1">
        <Label htmlFor="rec-interval" className="text-xs">
          Reconcile every (days)
        </Label>
        <Input
          id="rec-interval"
          type="number"
          min={1}
          max={366}
          className="w-32"
          placeholder={`${settings.defaultReconciliationIntervalDays} (default)`}
          value={days}
          onChange={(e) => setDays(e.target.value)}
        />
      </div>
      <AppButton size="sm" loading={save.isPending} loadingText="Saving..." onClick={submit}>
        Save
      </AppButton>
      <Button size="sm" variant="outline" onClick={() => setEditing(false)}>
        Cancel
      </Button>
      <p className="w-full text-xs text-muted-foreground">
        Leave empty for the default of {settings.defaultReconciliationIntervalDays} days.
      </p>
    </div>
  );
}

export function ReconciliationTab({ accountId: initial }: { accountId: string }) {
  const { data: accounts } = useTrustAccounts();
  const [accountId, setAccountId] = useState(initial);
  const [pageNumber, setPageNumber] = useState(0);
  const [pageSize, setPageSize] = useState(20);
  const [reconcileOpen, setReconcileOpen] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const account = (accounts ?? []).find((a) => a.id === (accountId || initial));
  const { data, isLoading } = useTrustReconciliations({
    accountId: account?.id ?? "",
    page: pageNumber,
    size: pageSize,
  });

  return (
    <div className="grid gap-4">
      <section className="flex flex-wrap items-center gap-2">
        <AccountPicker value={account?.id ?? ""} onChange={setAccountId} includeClosed />
        {account && !account.closedAt ? (
          <div className="ml-auto">
            <AppButton onClick={() => setReconcileOpen(true)}>
              <RiAddLine />
              Reconcile
            </AppButton>
          </div>
        ) : null}
      </section>
      <ReconciliationInterval />
      {account ? (
        <p className="text-xs text-muted-foreground">
          {account.lastReconciledAt
            ? `Last reconciled to ${formatCalendarDate(account.lastReconciledAt)}.`
            : "Never reconciled."}
          {account.reconciliationDue ? " A reconciliation is due." : ""}
        </p>
      ) : null}
      <DataTable
        data={data?.data ?? []}
        columns={reconciliationColumns}
        loading={isLoading}
        isRowClickable
        onRowClick={(row) => setOpenId(row.id)}
        emptyComponent={
          <AppEmpty
            title="No reconciliations"
            description="Reconcile against each bank statement to prove the bank, cash book and client ledgers agree."
          />
        }
        pagination={{
          pageNumber,
          pageSize,
          onPageChange: setPageNumber,
          onPageSizeChange: setPageSize,
          totalItems: data?.pagination?.total ?? 0,
        }}
      />
      {account && reconcileOpen ? (
        <ReconcileDialog account={account} open onOpenChange={setReconcileOpen} onDone={setOpenId} />
      ) : null}
      <ReconciliationDrawer id={openId} onOpenChange={(o) => !o && setOpenId(null)} />
    </div>
  );
}

// ─── Accounts ──────────────────────────────────────────────────────────────

function AccountActions({ account }: { account: TrustAccount }) {
  const [dialog, setDialog] = useState<"edit" | "close" | "collect" | "stop" | null>(null);
  const closeAccount = useCloseTrustAccount();
  const requestCollection = useRequestTrustCollection();
  const stopCollection = useStopTrustCollection();
  const actions = account.availableActions ?? [];
  return (
    <div className="flex justify-end gap-1.5" onClick={(e) => e.stopPropagation()}>
      {actions.includes("EDIT") ? (
        <Button variant="outline" size="xs" onClick={() => setDialog("edit")}>
          Edit
        </Button>
      ) : null}
      {actions.includes("REQUEST_COLLECTION") ? (
        <Button variant="outline" size="xs" onClick={() => setDialog("collect")}>
          Ask for online payments
        </Button>
      ) : null}
      {actions.includes("STOP_COLLECTION") ? (
        <Button variant="outline" size="xs" onClick={() => setDialog("stop")}>
          Stop online payments
        </Button>
      ) : null}
      {actions.includes("CLOSE") ? (
        <Button
          variant="outline"
          size="xs"
          className="border-lc-stamp/40 text-lc-stamp hover:bg-lc-stamp/10"
          onClick={() => setDialog("close")}
        >
          Close
        </Button>
      ) : null}
      {dialog === "edit" ? (
        <AccountDialog account={account} open onOpenChange={(o) => !o && setDialog(null)} />
      ) : null}
      <ConfirmDialog
        open={dialog === "collect"}
        onOpenChange={(o) => !o && setDialog(null)}
        title="Ask for online payments"
        description="Asks LegalConnect to let clients pay into this trust account online. Once it's switched on, you can send clients funding requests with a pay link."
        confirmLabel="Ask"
        pendingLabel="Asking..."
        isPending={requestCollection.isPending}
        onConfirm={async () => {
          await requestCollection.mutateAsync(account.id);
          toast.success("Asked for online payments");
        }}
      />
      <ConfirmDialog
        open={dialog === "stop"}
        onOpenChange={(o) => !o && setDialog(null)}
        title="Stop online payments"
        description="Clients can no longer pay into this trust account online. Open pay links stop working."
        confirmLabel="Stop"
        pendingLabel="Stopping..."
        danger
        isPending={stopCollection.isPending}
        onConfirm={async () => {
          await stopCollection.mutateAsync(account.id);
          toast.success("Online payments stopped");
        }}
      />
      <ConfirmDialog
        open={dialog === "close"}
        onOpenChange={(o) => !o && setDialog(null)}
        title="Close trust account"
        description={`${account.accountName} has no money and nothing open. Closing keeps its history but takes no new entries.`}
        confirmLabel="Close account"
        pendingLabel="Closing..."
        danger
        isPending={closeAccount.isPending}
        onConfirm={async () => {
          await closeAccount.mutateAsync(account.id);
          toast.success("Trust account closed");
        }}
      />
    </div>
  );
}

// Backend: TrustAccount.CollectionStatus, or NONE when never asked for.
const COLLECTION_LABELS: Record<string, string> = {
  NONE: "Off",
  OFF: "Off",
  REQUESTED: "Asked for",
  ACTIVE: "On",
};

const accountColumns: Array<TableColumnDef<TrustAccount>> = [
  {
    accessorKey: "accountName",
    header: "Account",
    cell: ({ row }) => (
      <p className="grid gap-0.5">
        <span className="flex items-center gap-2">
          {row.original.accountName}
          {row.original.closedAt ? <ClosedBadge /> : null}
        </span>
        <span className="font-plexmono text-xs text-muted-foreground">
          {[row.original.bankName, row.original.accountNumber].filter(Boolean).join(" · ")}
        </span>
      </p>
    ),
  },
  {
    accessorKey: "balance",
    header: "Balance",
    cell: ({ row }) => <Mono>{formatMoney(row.original.balance, row.original.currency)}</Mono>,
  },
  {
    accessorKey: "availableTotal",
    header: "Available",
    cell: ({ row }) => <Mono>{formatMoney(row.original.availableTotal, row.original.currency)}</Mono>,
  },
  {
    accessorKey: "approvalThreshold",
    header: "Approval limit",
    cell: ({ row }) => (
      <Mono>
        {row.original.approvalThreshold
          ? formatMoney(row.original.approvalThreshold, row.original.currency)
          : "None"}
      </Mono>
    ),
  },
  {
    accessorKey: "onlineCollectionStatus",
    header: "Online payments",
    cell: (row) => (
      <span className="text-xs text-muted-foreground">
        {COLLECTION_LABELS[row.getValue<string | null>() ?? "NONE"] ?? "Off"}
      </span>
    ),
  },
  { id: "actions", header: "", cell: ({ row }) => <AccountActions account={row.original} /> },
];

export function AccountsTab() {
  const { data, isLoading } = useTrustAccounts();
  const { has } = usePermission();
  const [createOpen, setCreateOpen] = useState(false);
  return (
    <div className="grid gap-4">
      {has(P.TRUST_WITHDRAWAL) ? (
        <section className="flex justify-end">
          <AppButton onClick={() => setCreateOpen(true)}>
            <RiAddLine />
            Open trust account
          </AppButton>
        </section>
      ) : null}
      <DataTable
        data={data ?? []}
        columns={accountColumns}
        loading={isLoading}
        emptyComponent={
          <AppEmpty
            title="No trust accounts"
            description="Open the firm's client account to start holding clients' money."
          />
        }
      />
      {createOpen ? <AccountDialog open onOpenChange={setCreateOpen} /> : null}
    </div>
  );
}
