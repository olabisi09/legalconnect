"use client";

import {
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { DashboardCard } from "@/components/dashboard-card";
import { Skeleton } from "@/components/ui/skeleton";
import { useTimeSummary } from "@/hooks/features/use-time";
import { formatCalendarDate, formatMoney } from "@/lib/formatter";
import {
  RiAlarmWarningLine,
  RiFileList3Line,
  RiMoneyDollarCircleLine,
  RiTimeLine,
  type RemixiconComponentType,
} from "@remixicon/react";

type Tile = {
  label: string;
  value: string;
  hint: string;
  icon: RemixiconComponentType;
  alert?: boolean;
};

const hours = (h: number) => `${Number(h.toFixed(2))}h`;

/** The current user's time this month (the backend's default period). */
export function TimeSummary() {
  const { data: s, isLoading } = useTimeSummary();

  if (isLoading || !s) {
    return (
      <div className="grid grid-cols-1 gap-px bg-border p-px sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <DashboardCard key={i}>
            <CardHeader>
              <Skeleton className="h-3 w-20" />
            </CardHeader>
            <CardContent>
              <Skeleton className="h-7 w-24" />
            </CardContent>
            <CardFooter className="rounded-none bg-background">
              <Skeleton className="h-3 w-28" />
            </CardFooter>
          </DashboardCard>
        ))}
      </div>
    );
  }

  const toDo = s.drafts + s.sentBack;
  const tiles: Tile[] = [
    {
      label: "Logged",
      value: hours(s.hoursLogged),
      hint: `${s.entries} entr${s.entries === 1 ? "y" : "ies"} since ${formatCalendarDate(s.from)}`,
      icon: RiTimeLine,
    },
    {
      label: "Billable",
      value: hours(s.billableHours),
      hint:
        s.hoursLogged > 0
          ? `${Math.round((s.billableHours / s.hoursLogged) * 100)}% of logged time`
          : "Nothing logged yet",
      icon: RiFileList3Line,
    },
    {
      label: "Billable value",
      value: formatMoney(s.billableAmount, s.currency),
      // Unpriced billable time can't be invoiced until it has a rate; never let it look fine.
      hint:
        s.unpricedBillableEntries > 0
          ? `${s.unpricedBillableEntries} billable entr${s.unpricedBillableEntries === 1 ? "y has" : "ies have"} no rate`
          : "At the rates that apply",
      icon: RiMoneyDollarCircleLine,
      alert: s.unpricedBillableEntries > 0,
    },
    {
      label: "Needs you",
      value: String(toDo),
      hint: `${s.drafts} draft${s.drafts === 1 ? "" : "s"} · ${s.sentBack} sent back · ${s.awaitingApproval} awaiting approval`,
      icon: RiAlarmWarningLine,
      alert: s.sentBack > 0,
    },
  ];

  return (
    <div className="grid grid-cols-1 gap-px bg-border p-px sm:grid-cols-2 xl:grid-cols-4">
      {tiles.map((tile) => {
        const Icon = tile.icon;
        return (
          <DashboardCard key={tile.label}>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle className="font-normal text-xs tracking-wide text-muted-foreground">
                {tile.label}
              </CardTitle>
              <Icon className={`size-4 ${tile.alert ? "text-lc-stamp" : "text-lc-slate"}`} />
            </CardHeader>
            <CardContent>
              <p className={`font-plexmono text-2xl font-semibold tabular-nums ${tile.alert ? "text-lc-stamp" : ""}`}>
                {tile.value}
              </p>
            </CardContent>
            <CardFooter className={`rounded-none bg-background text-xs ${tile.alert ? "text-lc-stamp" : "text-muted-foreground"}`}>
              {tile.hint}
            </CardFooter>
          </DashboardCard>
        );
      })}
    </div>
  );
}
