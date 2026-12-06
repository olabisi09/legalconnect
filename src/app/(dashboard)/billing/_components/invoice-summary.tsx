"use client";

import {
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { DashboardCard } from "@/components/dashboard-card";
import { Skeleton } from "@/components/ui/skeleton";
import { useInvoiceSummary } from "@/hooks/features/use-billing";
import { formatInteger, formatMoney } from "@/lib/formatter";
import type { InvoiceSummary as Summary } from "@/types/billing";
import {
  RiAlarmWarningLine,
  RiExchangeDollarLine,
  RiFileList3Line,
  RiHandCoinLine,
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
  return [
    {
      label: "Outstanding",
      value: formatMoney(s.outstandingTotal, s.currency),
      hint: "Sent and not yet paid",
      icon: RiExchangeDollarLine,
    },
    {
      label: "Overdue",
      value: formatMoney(s.overdueTotal, s.currency),
      hint: `${formatInteger(s.overdueCount)} invoice${s.overdueCount === 1 ? "" : "s"} past due`,
      icon: RiAlarmWarningLine,
      alert: s.overdueCount > 0,
    },
    {
      label: "Collected this month",
      value: formatMoney(s.collectedThisMonth, s.currency),
      hint: "By payment date",
      icon: RiHandCoinLine,
    },
    {
      label: "Needs attention",
      value: formatInteger(
        s.draftCount + s.awaitingReviewCount + s.awaitingSendCount,
      ),
      hint: `${s.draftCount} draft · ${s.awaitingReviewCount} in review · ${s.awaitingSendCount} to send`,
      icon: RiFileList3Line,
    },
  ];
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

function TileSkeleton() {
  return (
    <DashboardCard>
      <CardHeader className="flex flex-row items-center justify-between">
        <Skeleton className="h-3 w-20" />
        <Skeleton className="size-4 rounded-full" />
      </CardHeader>
      <CardContent>
        <Skeleton className="h-7 w-28" />
      </CardContent>
      <CardFooter className="rounded-none bg-background">
        <Skeleton className="h-3 w-24" />
      </CardFooter>
    </DashboardCard>
  );
}

/** Firm-wide, or for one case. One row of tiles per currency the firm bills in. */
export function InvoiceSummary({ caseId }: { caseId?: string }) {
  const { data, isLoading } = useInvoiceSummary(caseId);

  if (isLoading) {
    return (
      <div className="grid grid-cols-1 gap-px bg-border p-px sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <TileSkeleton key={i} />
        ))}
      </div>
    );
  }

  if (!data?.length) return null;

  return (
    <div className="grid gap-3">
      {data.map((summary) => (
        <div key={summary.currency} className="grid gap-1.5">
          {data.length > 1 ? (
            <p className="font-plexmono text-[10.5px] uppercase tracking-wide text-muted-foreground">
              {summary.currency}
            </p>
          ) : null}
          <div className="grid grid-cols-1 gap-px bg-border p-px sm:grid-cols-2 xl:grid-cols-4">
            {tilesFor(summary).map((tile) => (
              <TileCard key={tile.label} tile={tile} />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
