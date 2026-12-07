"use client";

import { useState } from "react";
import { RiAlertLine, RiCloseLine } from "@remixicon/react";
import { DataTable } from "@/components/data-table";
import type { TableColumnDef } from "@/components/data-table-features";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { useTimeByUser } from "@/hooks/features/use-time";
import { formatMoney } from "@/lib/formatter";
import type { TimeByUser } from "@/types/time";
import { ExpenseTable, TimeTable } from "./time-records";

const firstOfMonth = () => {
  const d = new Date();
  return new Date(d.getFullYear(), d.getMonth(), 1).toLocaleDateString("en-CA");
};
const today = () => new Date().toLocaleDateString("en-CA");
const hours = (h: number) => `${Number(h.toFixed(2))}h`;

const Mono = ({ children, className = "" }: { children: React.ReactNode; className?: string }) => (
  <span className={`font-plexmono text-[12.5px] tabular-nums ${className}`}>{children}</span>
);

function byUserColumns(currency: string | null): Array<TableColumnDef<TimeByUser>> {
  return [
    {
      accessorKey: "userName",
      header: "Person",
      cell: (row) => row.getValue<string | null>() || "—",
    },
    {
      accessorKey: "hoursLogged",
      header: "Logged",
      cell: ({ row }) => <Mono>{hours(row.original.hoursLogged)}</Mono>,
    },
    {
      accessorKey: "billableHours",
      header: "Billable",
      cell: ({ row }) => {
        const r = row.original;
        const pct = r.hoursLogged > 0 ? Math.round((r.billableHours / r.hoursLogged) * 100) : 0;
        return (
          <Mono>
            {hours(r.billableHours)}
            <span className="text-muted-foreground"> · {pct}%</span>
          </Mono>
        );
      },
    },
    {
      accessorKey: "billableAmount",
      header: "Billable value",
      cell: ({ row }) => <Mono>{formatMoney(row.original.billableAmount, currency)}</Mono>,
    },
    {
      accessorKey: "unpricedBillableEntries",
      header: "Unpriced",
      cell: ({ row }) =>
        row.original.unpricedBillableEntries ? (
          <span className="inline-flex items-center gap-1 text-xs text-lc-stamp">
            <RiAlertLine className="size-3.5" />
            {row.original.unpricedBillableEntries}
          </span>
        ) : (
          <span className="text-xs text-muted-foreground">—</span>
        ),
    },
    {
      id: "open",
      header: "Open items",
      cell: ({ row }) => {
        const r = row.original;
        return (
          <span className={`text-xs ${r.sentBack ? "text-lc-stamp" : "text-muted-foreground"}`}>
            {r.drafts} draft · {r.sentBack} sent back · {r.awaitingApproval} to approve
          </span>
        );
      },
    },
  ];
}

/** Everyone's time and expenses: firm-wide for admins and finance, own cases for approvers. */
export function TeamTab({ currency }: { currency: string | null }) {
  const [from, setFrom] = useState(firstOfMonth);
  const [to, setTo] = useState(today);
  const [person, setPerson] = useState<TimeByUser | null>(null);
  const [unpricedOnly, setUnpricedOnly] = useState(false);
  const { data: rows, isLoading } = useTimeByUser({ from: from || undefined, to: to || undefined });
  const unpricedTotal = (rows ?? []).reduce((n, r) => n + r.unpricedBillableEntries, 0);

  return (
    <div className="grid gap-6">
      <section className="grid gap-3">
        <div className="flex flex-wrap items-end gap-3">
          <div>
            <h2 className="font-newsreader text-lg font-medium">By person</h2>
            <p className="mt-0.5 text-[13px] text-muted-foreground">
              Click a person to see only their entries below.
            </p>
          </div>
          <div className="ml-auto flex items-center gap-1.5">
            <Input type="date" aria-label="From" className="w-38" value={from} onChange={(e) => setFrom(e.target.value)} />
            <span className="text-xs text-muted-foreground">to</span>
            <Input type="date" aria-label="To" className="w-38" value={to} onChange={(e) => setTo(e.target.value)} />
          </div>
        </div>
        <DataTable
          data={rows ?? []}
          columns={byUserColumns(currency)}
          loading={isLoading}
          isRowClickable
          onRowClick={(row) => setPerson(row)}
          emptyText="No time logged in this period."
        />
        {unpricedTotal > 0 ? (
          <p className="flex items-start gap-2 rounded-[3px] bg-lc-stamp/10 px-3 py-2 text-xs text-lc-stamp">
            <RiAlertLine className="mt-px size-4 shrink-0" />
            {unpricedTotal} billable entr{unpricedTotal === 1 ? "y has" : "ies have"} no
            rate and can&apos;t be invoiced. Set a rate on the case, the person or
            the firm (Billing → Settings), or turn on &ldquo;Unpriced only&rdquo; to
            find them.
          </p>
        ) : null}
      </section>

      <section className="grid gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="font-newsreader text-lg font-medium">Time</h2>
          {person ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-secondary px-2.5 py-1 text-xs">
              {person.userName ?? "Selected person"}
              <Button
                variant="ghost"
                size="icon-xs"
                aria-label="Show everyone"
                onClick={() => setPerson(null)}
              >
                <RiCloseLine className="size-3.5" />
              </Button>
            </span>
          ) : null}
          <div className="ml-auto flex items-center gap-2">
            <Label htmlFor="unpriced-only" className="text-xs">
              Unpriced only
            </Label>
            <Switch
              id="unpriced-only"
              checked={unpricedOnly}
              onCheckedChange={(v) => setUnpricedOnly(Boolean(v))}
            />
          </div>
        </div>
        <TimeTable
          key={`${person?.userId ?? "all"}-${unpricedOnly}`}
          scope={{ kind: "firm", userId: person?.userId, unpricedOnly }}
        />
      </section>

      <section className="grid gap-3">
        <h2 className="font-newsreader text-lg font-medium">
          Expenses{person ? ` · ${person.userName ?? ""}` : ""}
        </h2>
        <ExpenseTable key={person?.userId ?? "all"} scope={{ kind: "firm", userId: person?.userId }} />
      </section>
    </div>
  );
}
