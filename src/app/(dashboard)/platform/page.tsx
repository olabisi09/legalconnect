"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { DataTable } from "@/components/data-table";
import type { TableColumnDef } from "@/components/data-table-features";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { AppButton } from "@/components/app-button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useHashTab } from "@/hooks/use-hash-tab";
import {
  useActivateTrustCollection,
  usePlatformMerchants,
  useSettlementChanges,
  useTrustCollectionRequests,
} from "@/hooks/features/use-merchant";
import { formatDateString } from "@/lib/formatter";
import type { Merchant, SettlementChange, TrustCollectionRequest } from "@/types/merchant";
import { accountOf, MerchantStatusBadge } from "../settings/payments/_components/merchant-parts";
import { PlatformGuard } from "./_components/platform-guard";
import { StaffTab } from "./_components/staff-tab";
import { DefaultsTab } from "./_components/defaults-tab";

const STATUS_FILTERS = [
  { value: "KYC_REQUIRED", label: "Waiting for review" },
  { value: "APPROVED", label: "Approved, being set up" },
  { value: "SANDBOX", label: "Test payments on" },
  { value: "PRODUCTION", label: "Live" },
  { value: "REJECTED", label: "Sent back" },
  { value: "UNDER_REVIEW", label: "Being filled in" },
  { value: "", label: "All" },
];

const merchantColumns: Array<TableColumnDef<Merchant>> = [
  {
    accessorKey: "businessName",
    header: "Firm",
    cell: ({ row }) => (
      <p className="grid gap-0.5">
        <span className="font-medium">{row.original.businessName || "—"}</span>
        <span className="font-plexmono text-xs text-muted-foreground">
          {row.original.businessRegistrationNumber || "—"}
        </span>
      </p>
    ),
  },
  {
    accessorKey: "merchantStatus",
    header: "Status",
    cell: ({ row }) => (
      <MerchantStatusBadge status={row.original.merchantStatus} label={row.original.statusLabel} />
    ),
  },
  {
    accessorKey: "kycSubmittedAt",
    header: "Submitted",
    cell: ({ row }) =>
      row.original.kycSubmittedAt ? formatDateString(row.original.kycSubmittedAt) : "—",
  },
  {
    id: "documents",
    header: "Documents",
    cell: ({ row }) =>
      row.original.missingKycDocuments?.length
        ? `${row.original.kycDocuments.length} (${row.original.missingKycDocuments.length} missing)`
        : String(row.original.kycDocuments?.length ?? 0),
  },
  {
    id: "payout",
    header: "Payout account",
    cell: ({ row }) => (
      <span className="text-xs">{accountOf(row.original) ?? "Not given"}</span>
    ),
  },
];

function Applications() {
  const router = useRouter();
  const [status, setStatus] = useState("KYC_REQUIRED");
  // The shared table counts pages from 0, like the backend.
  const [pageNumber, setPageNumber] = useState(0);
  const [pageSize, setPageSize] = useState(20);
  const { data, isLoading } = usePlatformMerchants({
    status: status || undefined,
    page: pageNumber,
    size: pageSize,
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-1.5">
        {STATUS_FILTERS.map((f) => (
          <Button
            key={f.value || "all"}
            size="sm"
            variant={status === f.value ? "default" : "outline"}
            onClick={() => {
              setStatus(f.value);
              setPageNumber(0);
            }}
          >
            {f.label}
          </Button>
        ))}
      </div>
      <DataTable
        columns={merchantColumns}
        data={data?.data ?? []}
        loading={isLoading}
        emptyText="No firms in this list."
        isRowClickable
        onRowClick={(m) => router.push(`/platform/merchants/${m.orgId}`)}
        pagination={{
          pageNumber,
          pageSize,
          onPageChange: setPageNumber,
          onPageSizeChange: setPageSize,
          totalItems: data?.pagination?.total ?? 0,
        }}
      />
    </div>
  );
}

const changeColumns: Array<TableColumnDef<SettlementChange>> = [
  {
    accessorKey: "businessName",
    header: "Firm",
    cell: ({ row }) => row.original.businessName || "—",
  },
  {
    id: "from",
    header: "Current account",
    cell: ({ row }) => (
      <span className="text-xs">
        {accountOf({
          settlementBankName: row.original.previousSettlementBankName,
          settlementAccountNumber: row.original.previousSettlementAccountNumber,
          settlementAccountName: row.original.previousSettlementAccountName,
        }) ?? "None"}
      </span>
    ),
  },
  {
    id: "to",
    header: "New account",
    cell: ({ row }) => <span className="text-xs">{accountOf(row.original)}</span>,
  },
  {
    accessorKey: "requestedAt",
    header: "Requested",
    cell: ({ row }) => formatDateString(row.original.requestedAt),
  },
];

function PayoutChanges() {
  const router = useRouter();
  const { data, isLoading } = useSettlementChanges({ status: "PENDING", size: 100 });
  return (
    <div className="space-y-3">
      <p className="text-[13px] text-muted-foreground">
        Firms asking to be paid into a different account. Update the account in Credo&apos;s
        dashboard first, then approve it on the firm&apos;s page.
      </p>
      <DataTable
        columns={changeColumns}
        data={data?.data ?? []}
        loading={isLoading}
        emptyText="No account changes waiting."
        isRowClickable
        onRowClick={(c) => router.push(`/platform/merchants/${c.orgId}`)}
      />
    </div>
  );
}

function TrustCollection() {
  const { data, isLoading } = useTrustCollectionRequests();
  const activate = useActivateTrustCollection();
  const [target, setTarget] = useState<TrustCollectionRequest | null>(null);
  const [code, setCode] = useState("");

  const columns: Array<TableColumnDef<TrustCollectionRequest>> = [
    { accessorKey: "accountName", header: "Trust account" },
    {
      accessorKey: "accountNumber",
      header: "Bank account number",
      cell: ({ row }) => (
        <span className="font-plexmono text-xs">{row.original.accountNumber}</span>
      ),
    },
    { accessorKey: "currency", header: "Currency" },
    {
      accessorKey: "requestedAt",
      header: "Requested",
      cell: ({ row }) =>
        row.original.requestedAt ? formatDateString(row.original.requestedAt) : "—",
    },
    {
      id: "actions",
      header: "",
      cell: ({ row }) => (
        <div className="flex justify-end">
          <Button
            size="xs"
            variant="outline"
            onClick={() => {
              setCode("");
              setTarget(row.original);
            }}
          >
            Turn on
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-3">
      <p className="text-[13px] text-muted-foreground">
        Firms asking for clients to pay into a client (trust) account online. Create a Credo
        service code that settles into that bank account, then enter it here. The firm must
        already have test or live payments on.
      </p>
      <DataTable
        columns={columns}
        data={data ?? []}
        loading={isLoading}
        emptyText="No trust accounts waiting."
      />
      <Dialog open={target !== null} onOpenChange={(o) => !o && setTarget(null)}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Turn on online collection</DialogTitle>
            <DialogDescription>
              {target?.accountName} · {target?.accountNumber}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-1">
            <Label htmlFor="trust-code">Credo service code</Label>
            <Input id="trust-code" value={code} onChange={(e) => setCode(e.target.value)} />
            <p className="text-xs text-muted-foreground">
              Its own code for this trust account, never the firm&apos;s operating code.
            </p>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setTarget(null)}>
              Cancel
            </Button>
            <AppButton
              loading={activate.isPending}
              loadingText="Saving…"
              disabled={!code.trim()}
              onClick={async () => {
                if (!target) return;
                await activate.mutateAsync({ id: target.trustAccountId, serviceCode: code.trim() });
                toast.success("Online collection is on");
                setTarget(null);
              }}
            >
              Turn on
            </AppButton>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

const TABS = ["applications", "payout-changes", "trust-collection", "staff", "defaults"] as const;

export default function PlatformPage() {
  const [tab, setTab] = useHashTab(TABS, "applications");
  return (
    <PlatformGuard>
      <p className="font-plexmono text-[11px] font-semibold uppercase tracking-[0.14em] text-primary">
        Platform
      </p>
      <h1 className="mt-2 font-newsreader text-[28px] font-medium text-foreground">
        LegalConnect platform
      </h1>
      <p className="mt-1.5 max-w-xl text-sm text-muted-foreground">
        Review firms&apos; payment applications and turn payments on, manage the platform team and
        set defaults for every firm.
      </p>
      <Tabs
        value={tab}
        onValueChange={(v) => setTab(v as (typeof TABS)[number])}
        className="mt-6"
      >
        <TabsList variant="line">
          <TabsTrigger value="applications">Applications</TabsTrigger>
          <TabsTrigger value="payout-changes">Payout account changes</TabsTrigger>
          <TabsTrigger value="trust-collection">Trust collection</TabsTrigger>
          <TabsTrigger value="staff">Platform team</TabsTrigger>
          <TabsTrigger value="defaults">Defaults</TabsTrigger>
        </TabsList>
        <TabsContent value="applications" className="mt-4">
          <Applications />
        </TabsContent>
        <TabsContent value="payout-changes" className="mt-4">
          <PayoutChanges />
        </TabsContent>
        <TabsContent value="trust-collection" className="mt-4">
          <TrustCollection />
        </TabsContent>
        <TabsContent value="staff" className="mt-4">
          <StaffTab />
        </TabsContent>
        <TabsContent value="defaults" className="mt-4">
          <DefaultsTab />
        </TabsContent>
      </Tabs>
    </PlatformGuard>
  );
}
