"use client";

import {
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { DashboardCard } from "@/components/dashboard-card";
import { Skeleton } from "@/components/ui/skeleton";
import { useTrustSummary } from "@/hooks/features/use-trust";
import { formatCalendarDate, formatInteger, formatMoney } from "@/lib/formatter";
import type { TrustSummary as Summary } from "@/types/trust";
import {
  RiAlarmWarningLine,
  RiBankLine,
  RiLockLine,
  RiScales3Line,
  RiShieldCheckLine,
  type RemixiconComponentType,
} from "@remixicon/react";

type Tile = {
  label: string;
  value: string;
  hint: string;
  icon: RemixiconComponentType;
  alert?: boolean;
};

function tilesFor(s: Summary): Tile[] {
  const waiting =
    s.paymentsAwaitingApproval + s.holdsAwaitingRelease + s.openFundingRequests;
  const tiles: Tile[] = [
    {
      label: "In trust",
      value: formatMoney(s.balance, s.currency),
      hint: `${formatInteger(s.clientLedgerCount)} client ledger${s.clientLedgerCount === 1 ? "" : "s"}`,
      icon: RiBankLine,
    },
    {
      label: "Available",
      value: formatMoney(s.available, s.currency),
      hint: `${formatMoney(s.held, s.currency)} held · ${formatMoney(s.pendingApproval, s.currency)} awaiting approval`,
      icon: RiLockLine,
    },
    {
      label: "Needs attention",
      value: formatInteger(waiting + s.overdrawnLedgerCount),
      hint:
        s.overdrawnLedgerCount > 0
          ? `${s.overdrawnLedgerCount} overdrawn ledger${s.overdrawnLedgerCount === 1 ? "" : "s"}`
          : `${s.paymentsAwaitingApproval} payment${s.paymentsAwaitingApproval === 1 ? "" : "s"} · ${s.holdsAwaitingRelease} release${s.holdsAwaitingRelease === 1 ? "" : "s"} · ${s.openFundingRequests} funding`,
      icon: RiAlarmWarningLine,
      // An overdrawn client ledger is a breach of the trust rules; never let it look normal.
      alert: s.overdrawnLedgerCount > 0,
    },
  ];
  // Reconciliation figures are null for people who can't reconcile.
  if (s.lastReconciliationStatus !== null || s.reconciliationDue !== null) {
    tiles.push({
      label: "Reconciliation",
      value: s.lastReconciledAt ? formatCalendarDate(s.lastReconciledAt) : "Never",
      hint: s.reconciliationDue
        ? "A reconciliation is due"
        : s.lastReconciliationStatus === "UNBALANCED"
          ? "Last one didn't balance"
          : s.lastReconciliationStatus === "BALANCED"
            ? "Last one balanced"
            : "Not reconciled yet",
      icon: s.lastReconciliationStatus === "BALANCED" ? RiShieldCheckLine : RiScales3Line,
      alert: Boolean(s.reconciliationDue) || s.lastReconciliationStatus === "UNBALANCED",
    });
  }
  return tiles;
}

function TileCard({ tile }: { tile: Tile }) {
  const Icon = tile.icon;
  return (
    <DashboardCard>
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle className="font-normal text-xs tracking-wide text-muted-foreground">
          {tile.label}
        </CardTitle>
        <Icon
          className={`size-4 ${tile.alert ? "text-lc-stamp" : "text-lc-slate"}`}
        />
      </CardHeader>
      <CardContent>
        <p
          className={`font-plexmono text-2xl font-semibold tabular-nums ${tile.alert ? "text-lc-stamp" : ""}`}
        >
          {tile.value}
        </p>
      </CardContent>
      <CardFooter className="rounded-none bg-background text-xs text-muted-foreground">
        {tile.hint}
      </CardFooter>
    </DashboardCard>
  );
}

/** One row of tiles per trust account, firm-wide or for one case. */
export function TrustSummary({
  caseId,
  accountId,
}: {
  caseId?: string;
  /** Show only this account's row. */
  accountId?: string;
}) {
  const { data, isLoading } = useTrustSummary(caseId);

  if (isLoading) {
    return (
      <div className="grid grid-cols-1 gap-px bg-border p-px sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <DashboardCard key={i}>
            <CardHeader>
              <Skeleton className="h-3 w-20" />
            </CardHeader>
            <CardContent>
              <Skeleton className="h-7 w-28" />
            </CardContent>
            <CardFooter className="rounded-none bg-background">
              <Skeleton className="h-3 w-24" />
            </CardFooter>
          </DashboardCard>
        ))}
      </div>
    );
  }

  const rows = (data ?? []).filter(
    (s) => !accountId || s.trustAccountId === accountId,
  );
  if (!rows.length) return null;

  return (
    <div className="grid gap-3">
      {rows.map((summary) => {
        const tiles = tilesFor(summary);
        return (
          <div key={summary.trustAccountId} className="grid gap-1.5">
            {rows.length > 1 || !accountId ? (
              <p className="text-xs font-medium text-muted-foreground">
                {summary.accountName} · {summary.currency}
              </p>
            ) : null}
            <div
              className={`grid grid-cols-1 gap-px bg-border p-px sm:grid-cols-2 ${tiles.length === 4 ? "xl:grid-cols-4" : "xl:grid-cols-3"}`}
            >
              {tiles.map((tile) => (
                <TileCard key={tile.label} tile={tile} />
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}
