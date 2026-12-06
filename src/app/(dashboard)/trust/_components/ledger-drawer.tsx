"use client";

import { useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import {
  RiArrowDownLine,
  RiArrowLeftRightLine,
  RiArrowUpLine,
  RiCloseCircleLine,
  RiDownloadLine,
  RiFileList3Line,
  RiLockLine,
  RiMailSendLine,
} from "@remixicon/react";
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useCloseTrustLedger, useTrustLedger } from "@/hooks/features/use-trust";
import { usePermission } from "@/hooks/use-permission";
import { P } from "@/lib/permissions";
import { formatCalendarDate, formatMoney } from "@/lib/formatter";
import { ConfirmDialog } from "@/app/(dashboard)/billing/_components/invoice-dialogs";
import type { TrustLedgerAction } from "@/types/trust";
import { ClosedBadge } from "./trust-badges";
import {
  FundingDialog,
  HoldDialog,
  MoneyDialog,
  PayInvoiceDialog,
  StatementDialog,
  TransferDialog,
} from "./trust-dialogs";
import {
  ApprovalsTable,
  FundingTable,
  HoldsTable,
  TransactionsTable,
} from "./trust-records";

type DialogKey =
  | "deposit"
  | "withdraw"
  | "fee"
  | "transfer"
  | "hold"
  | "funding"
  | "statement"
  | "close"
  | null;

function Figure({
  label,
  value,
  strong,
  tone,
}: {
  label: string;
  value: string;
  strong?: boolean;
  tone?: "alert";
}) {
  return (
    <div className="flex items-start justify-between gap-4 border-b border-border py-2.5 last:border-b-0">
      <span className="font-plexmono text-[10.5px] uppercase tracking-wide text-muted-foreground">
        {label}
      </span>
      <span
        className={`text-right text-[13px] tabular-nums ${strong ? "font-semibold" : "font-medium"} ${tone === "alert" ? "text-lc-stamp" : "text-foreground"}`}
      >
        {value}
      </span>
    </div>
  );
}

const BUTTONS: {
  action: TrustLedgerAction;
  key: Exclude<DialogKey, null>;
  label: string;
  icon: React.ElementType;
  tone?: "primary" | "positive" | "danger";
}[] = [
  { action: "DEPOSIT", key: "deposit", label: "Deposit", icon: RiArrowDownLine, tone: "positive" },
  { action: "FEE_TRANSFER", key: "fee", label: "Pay invoice", icon: RiFileList3Line, tone: "primary" },
  { action: "WITHDRAW", key: "withdraw", label: "Withdraw", icon: RiArrowUpLine },
  { action: "TRANSFER", key: "transfer", label: "Transfer", icon: RiArrowLeftRightLine },
  { action: "PLACE_HOLD", key: "hold", label: "Hold money", icon: RiLockLine },
  { action: "REQUEST_FUNDING", key: "funding", label: "Ask client to fund", icon: RiMailSendLine },
];

const TONES = {
  primary: "bg-primary text-primary-foreground hover:bg-lc-stamp-dark",
  positive: "bg-lc-ledger text-lc-paper hover:bg-lc-ledger/90",
  danger: "border-lc-stamp/40 text-lc-stamp hover:bg-lc-stamp/10",
};

export function LedgerDrawer({
  ledgerId,
  onOpenChange,
  showCaseLink = true,
}: {
  ledgerId: string | null;
  onOpenChange: (open: boolean) => void;
  showCaseLink?: boolean;
}) {
  const { data: ledger, isLoading } = useTrustLedger(ledgerId ?? "");
  // Finance sees every ledger but can't open cases (no CASE:READ); don't link them to a 403.
  const { has } = usePermission();
  const linkCase = showCaseLink && has(P.CASE_READ);
  const [dialog, setDialog] = useState<DialogKey>(null);
  const close = useCloseTrustLedger();
  const actions = new Set(ledger?.availableActions ?? []);
  const closeDialog = (o: boolean) => !o && setDialog(null);
  const overdrawn = (ledger?.balance ?? 0) < 0;

  return (
    <>
      <Drawer open={Boolean(ledgerId)} onOpenChange={onOpenChange} swipeDirection="right">
        <DrawerContent className="ml-auto h-full w-full max-w-3xl rounded-none border-l border-border">
          {isLoading || !ledger ? (
            <div className="p-6">
              <p className="text-sm text-muted-foreground">Loading…</p>
            </div>
          ) : (
            <>
              <DrawerHeader className="border-b border-border text-left">
                <p className="font-plexmono text-[10.5px] uppercase tracking-wide text-primary">
                  § Client ledger
                </p>
                <DrawerTitle className="font-newsreader text-xl font-medium">
                  {ledger.clientName}
                </DrawerTitle>
                <DrawerDescription className="flex flex-wrap items-center gap-2 pt-1">
                  {ledger.closedAt ? <ClosedBadge /> : null}
                  {ledger.caseId ? (
                    linkCase ? (
                      <Link
                        href={`/cases/${ledger.caseId}`}
                        className="text-[12.5px] underline-offset-2 hover:underline"
                      >
                        {ledger.caseNumber} · {ledger.caseTitle}
                      </Link>
                    ) : (
                      <span className="text-[12.5px]">
                        {ledger.caseNumber} · {ledger.caseTitle}
                      </span>
                    )
                  ) : null}
                </DrawerDescription>
              </DrawerHeader>

              <div className="flex-1 overflow-y-auto px-6 py-5">
                <div className="flex flex-wrap gap-2">
                  {BUTTONS.filter((b) => actions.has(b.action)).map((b) => (
                    <Button
                      key={b.key}
                      size="sm"
                      variant={b.tone === "primary" || b.tone === "positive" ? "default" : "outline"}
                      className={b.tone ? TONES[b.tone] : ""}
                      onClick={() => setDialog(b.key)}
                    >
                      <b.icon className="mr-1.5 h-4 w-4" />
                      {b.label}
                    </Button>
                  ))}
                  <Button variant="outline" size="sm" onClick={() => setDialog("statement")}>
                    <RiDownloadLine className="mr-1.5 h-4 w-4" />
                    Statement
                  </Button>
                  {actions.has("CLOSE") ? (
                    <Button
                      variant="outline"
                      size="sm"
                      className={TONES.danger}
                      onClick={() => setDialog("close")}
                    >
                      <RiCloseCircleLine className="mr-1.5 h-4 w-4" />
                      Close ledger
                    </Button>
                  ) : null}
                </div>

                <div className="mt-4 rounded-[3px] border border-border p-4">
                  <p className="mb-1 font-plexmono text-[10px] uppercase tracking-wide text-muted-foreground">
                    Money
                  </p>
                  <Figure
                    label="Balance"
                    strong
                    tone={overdrawn ? "alert" : undefined}
                    value={formatMoney(ledger.balance, ledger.currency)}
                  />
                  <Figure label="Held" value={formatMoney(ledger.heldAmount, ledger.currency)} />
                  {ledger.pendingApprovalAmount ? (
                    <Figure
                      label="Awaiting approval"
                      value={formatMoney(ledger.pendingApprovalAmount, ledger.currency)}
                    />
                  ) : null}
                  <Figure
                    label="Available to pay out"
                    strong
                    value={formatMoney(ledger.availableBalance, ledger.currency)}
                  />
                  <Figure
                    label="Last entry"
                    value={ledger.lastTransactionAt ? formatCalendarDate(ledger.lastTransactionAt) : "—"}
                  />
                  {overdrawn ? (
                    <p className="mt-3 rounded-[3px] bg-lc-stamp/10 px-3 py-2 text-xs text-lc-stamp">
                      This client ledger is overdrawn. Trust rules don&apos;t
                      allow one client&apos;s money to cover another&apos;s; put
                      it right straight away.
                    </p>
                  ) : null}
                </div>

                <Tabs defaultValue="entries" className="mt-5">
                  <TabsList variant="line">
                    <TabsTrigger value="entries">Entries</TabsTrigger>
                    <TabsTrigger value="holds">Holds</TabsTrigger>
                    <TabsTrigger value="approvals">Awaiting approval</TabsTrigger>
                    <TabsTrigger value="funding">
                      Funding{ledger.openFundingRequests ? ` (${ledger.openFundingRequests})` : ""}
                    </TabsTrigger>
                  </TabsList>
                  <TabsContent value="entries" className="mt-3">
                    <TransactionsTable subledgerId={ledger.id} pageSize={10} />
                  </TabsContent>
                  <TabsContent value="holds" className="mt-3">
                    <HoldsTable
                      params={{ subledgerId: ledger.id, size: 10 }}
                      showClient={false}
                      emptyText="No money is held for this client."
                    />
                  </TabsContent>
                  <TabsContent value="approvals" className="mt-3">
                    <ApprovalsTable
                      params={{ subledgerId: ledger.id, size: 10 }}
                      showClient={false}
                      emptyText="No payments from this ledger have needed approval."
                    />
                  </TabsContent>
                  <TabsContent value="funding" className="mt-3">
                    <FundingTable
                      params={{ subledgerId: ledger.id, size: 10 }}
                      showClient={false}
                      emptyText="No funding requests for this client."
                    />
                  </TabsContent>
                </Tabs>
              </div>
            </>
          )}
        </DrawerContent>
      </Drawer>

      {ledger ? (
        <>
          {dialog === "deposit" || dialog === "withdraw" ? (
            <MoneyDialog
              ledger={ledger}
              kind={dialog === "deposit" ? "DEPOSIT" : "WITHDRAWAL"}
              open
              onOpenChange={closeDialog}
            />
          ) : null}
          {dialog === "fee" ? <PayInvoiceDialog ledger={ledger} open onOpenChange={closeDialog} /> : null}
          {dialog === "transfer" ? <TransferDialog ledger={ledger} open onOpenChange={closeDialog} /> : null}
          {dialog === "hold" ? <HoldDialog ledger={ledger} open onOpenChange={closeDialog} /> : null}
          {dialog === "funding" ? <FundingDialog ledger={ledger} open onOpenChange={closeDialog} /> : null}
          {dialog === "statement" ? (
            <StatementDialog ledger={ledger} open onOpenChange={closeDialog} />
          ) : null}
          <ConfirmDialog
            open={dialog === "close"}
            onOpenChange={closeDialog}
            title="Close client ledger"
            description={`${ledger.clientName}'s ledger is at zero with nothing held or waiting. Closing keeps its history but takes no new entries.`}
            confirmLabel="Close ledger"
            pendingLabel="Closing..."
            danger
            isPending={close.isPending}
            onConfirm={async () => {
              await close.mutateAsync(ledger.id);
              toast.success("Client ledger closed");
            }}
          />
        </>
      ) : null}
    </>
  );
}
