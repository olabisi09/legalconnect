"use client";

import { useState } from "react";
import { RiAddLine } from "@remixicon/react";
import { AppButton } from "@/components/app-button";
import { AppEmpty } from "@/components/app-empty";
import { DataTable } from "@/components/data-table";
import type { TableColumnDef } from "@/components/data-table-features";
import { Filters, type FilterField } from "@/components/filters";
import { Input } from "@/components/ui/input";
import { useTrustLedgers } from "@/hooks/features/use-trust";
import { useDebounce } from "@/hooks/use-debounce";
import { usePermission } from "@/hooks/use-permission";
import { formatCalendarDate, formatMoney } from "@/lib/formatter";
import { P } from "@/lib/permissions";
import type { TrustLedger, TrustLedgerSort } from "@/types/trust";
import { ClosedBadge } from "./trust-badges";
import { NewLedgerDialog } from "./trust-dialogs";
import { LedgerDrawer } from "./ledger-drawer";
import { TrustSummary } from "./trust-summary";
import { AccountPicker } from "./trust-accounts";

const Mono = ({ children, className = "" }: { children: React.ReactNode; className?: string }) => (
  <span className={`font-plexmono text-[12.5px] tabular-nums ${className}`}>{children}</span>
);

export const ledgerColumns: Array<TableColumnDef<TrustLedger>> = [
  {
    accessorKey: "clientName",
    header: "Client",
    cell: ({ row }) => (
      <p className="grid gap-0.5">
        <span className="flex items-center gap-2">
          <span className="max-w-56 truncate">{row.original.clientName}</span>
          {row.original.closedAt ? <ClosedBadge /> : null}
        </span>
        {row.original.caseNumber ? (
          <span className="max-w-64 truncate font-plexmono text-xs text-muted-foreground">
            {row.original.caseNumber} · {row.original.caseTitle}
          </span>
        ) : null}
      </p>
    ),
  },
  {
    accessorKey: "balance",
    header: "Balance",
    cell: ({ row }) => (
      <Mono className={row.original.balance < 0 ? "text-lc-stamp" : ""}>
        {formatMoney(row.original.balance, row.original.currency)}
      </Mono>
    ),
  },
  {
    accessorKey: "heldAmount",
    header: "Held",
    cell: ({ row }) => (
      <Mono className="text-muted-foreground">
        {row.original.heldAmount ? formatMoney(row.original.heldAmount, row.original.currency) : "—"}
      </Mono>
    ),
  },
  {
    accessorKey: "availableBalance",
    header: "Available",
    cell: ({ row }) => <Mono>{formatMoney(row.original.availableBalance, row.original.currency)}</Mono>,
  },
  {
    id: "waiting",
    header: "Waiting",
    cell: ({ row }) => {
      const l = row.original;
      const bits = [
        l.pendingApprovalAmount
          ? `${formatMoney(l.pendingApprovalAmount, l.currency)} to approve`
          : null,
        l.openFundingRequests ? `${l.openFundingRequests} funding` : null,
      ].filter(Boolean);
      return <span className="text-xs text-muted-foreground">{bits.join(" · ") || "—"}</span>;
    },
  },
  {
    accessorKey: "lastTransactionAt",
    header: "Last entry",
    cell: (row) => formatCalendarDate(row.getValue<string | null>()),
  },
];

const SORTS: { value: string; label: string }[] = [
  { value: "clientName:asc", label: "Client A–Z" },
  { value: "balance:desc", label: "Largest balance" },
  { value: "lastActivity:desc", label: "Most recent activity" },
];

export function LedgersTab({ defaultAccountId }: { defaultAccountId: string }) {
  const [accountId, setAccountId] = useState("");
  const account = accountId || defaultAccountId;
  const [search, setSearch] = useState("");
  const [balanceFilter, setBalanceFilter] = useState<boolean | undefined>(undefined);
  const [holdsFilter, setHoldsFilter] = useState<boolean | undefined>(undefined);
  const [sort, setSort] = useState("");
  const [pageNumber, setPageNumber] = useState(0);
  const [pageSize, setPageSize] = useState(20);
  const [newOpen, setNewOpen] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const { has } = usePermission();
  const debounced = useDebounce(search);
  const [sortField, direction] = (sort || "clientName:asc").split(":") as [
    TrustLedgerSort,
    "asc" | "desc",
  ];

  const { data, isLoading } = useTrustLedgers(
    {
      trustAccountId: account || undefined,
      search: debounced.trim() || undefined,
      hasBalance: balanceFilter,
      hasHolds: holdsFilter,
      sort: sortField,
      direction,
      page: pageNumber,
      size: pageSize,
    },
    Boolean(account),
  );

  const reset = <T,>(set: (v: T) => void) => (v: T) => {
    set(v);
    setPageNumber(0);
  };

  const filterFields: FilterField[] = [
    {
      key: "hasBalance",
      label: "Money in trust",
      type: "boolean",
      value: balanceFilter,
      onChange: reset(setBalanceFilter),
      trueLabel: "Has money",
      falseLabel: "Empty",
    },
    {
      key: "hasHolds",
      label: "Held money",
      type: "boolean",
      value: holdsFilter,
      onChange: reset(setHoldsFilter),
      trueLabel: "Has holds",
      falseLabel: "No holds",
    },
    {
      key: "sort",
      label: "Sort",
      type: "select",
      value: sort,
      onChange: reset(setSort),
      options: SORTS,
    },
  ];

  return (
    <div className="grid gap-4">
      <TrustSummary />
      <section className="flex flex-wrap items-center gap-2">
        <AccountPicker value={account} onChange={reset(setAccountId)} includeClosed />
        <Input
          placeholder="Search client or case"
          className="w-56"
          value={search}
          onChange={(e) => reset(setSearch)(e.target.value)}
        />
        <Filters fields={filterFields} />
        {has(P.TRUST_DEPOSIT) ? (
          <div className="ml-auto">
            <AppButton onClick={() => setNewOpen(true)}>
              <RiAddLine />
              Open client ledger
            </AppButton>
          </div>
        ) : null}
      </section>
      <DataTable
        data={data?.data ?? []}
        columns={ledgerColumns}
        loading={isLoading && Boolean(account)}
        isRowClickable
        onRowClick={(row) => setOpenId(row.id)}
        emptyComponent={
          <AppEmpty
            title={account ? "No client ledgers" : "No trust account yet"}
            description={
              account
                ? "No client ledgers match. Open one for a case to start recording its trust money."
                : "Open the firm's trust account in the Accounts tab first."
            }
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
      {newOpen ? (
        <NewLedgerDialog
          open
          onOpenChange={setNewOpen}
          defaultAccountId={account}
          onCreated={setOpenId}
        />
      ) : null}
      <LedgerDrawer ledgerId={openId} onOpenChange={(o) => !o && setOpenId(null)} />
    </div>
  );
}
