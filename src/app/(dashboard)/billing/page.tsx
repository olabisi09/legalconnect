"use client";

import { useState } from "react";
import { RiAddLine } from "@remixicon/react";
import { AppButton } from "@/components/app-button";
import { AppEmpty } from "@/components/app-empty";
import { DataTable } from "@/components/data-table";
import { Filters, type FilterField } from "@/components/filters";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useInvoices } from "@/hooks/features/use-billing";
import { useDebounce } from "@/hooks/use-debounce";
import { usePermission } from "@/hooks/use-permission";
import { P } from "@/lib/permissions";
import { CasePicker } from "@/app/(dashboard)/hearings/_components/case-picker";
import {
  INVOICE_STATUSES,
  type InvoiceSortField,
  type InvoiceStatus,
} from "@/types/billing";
import { INVOICE_STATUS_LABELS } from "./_components/billing-badges";
import { invoiceColumns } from "./_components/billing-columns";
import { BillingSettings } from "./_components/billing-settings";
import { CreditNotesTab } from "./_components/credit-notes-tab";
import { GenerateInvoiceDialog } from "./_components/generate-invoice-dialog";
import { InvoiceDrawer } from "./_components/invoice-drawer";
import { InvoiceSummary } from "./_components/invoice-summary";
import { WriteOffsTab } from "./_components/write-offs";

const SORT_OPTIONS: { value: string; label: string }[] = [
  { value: "createdAt:desc", label: "Newest first" },
  { value: "createdAt:asc", label: "Oldest first" },
  { value: "dueDate:asc", label: "Due soonest" },
  { value: "amountDue:desc", label: "Most owed" },
  { value: "total:desc", label: "Largest total" },
  { value: "invoiceNumber:asc", label: "Invoice number" },
];

function InvoicesTab() {
  const [pageNumber, setPageNumber] = useState(0);
  const [pageSize, setPageSize] = useState(20);
  const [search, setSearch] = useState("");
  const [statuses, setStatuses] = useState<string[]>([]);
  const [caseId, setCaseId] = useState("");
  const [sort, setSort] = useState("");
  const [dateField, setDateField] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [generateOpen, setGenerateOpen] = useState(false);
  const [selectedInvoiceId, setSelectedInvoiceId] = useState<string | null>(
    null,
  );
  const { has } = usePermission();

  const debouncedSearch = useDebounce(search);
  const [sortField, direction] = (sort || "createdAt:desc").split(":") as [
    InvoiceSortField,
    "asc" | "desc",
  ];

  const { data, isLoading } = useInvoices({
    search: debouncedSearch.trim() || undefined,
    status: statuses.length ? (statuses as InvoiceStatus[]) : undefined,
    caseId: caseId || undefined,
    from: from || undefined,
    to: to || undefined,
    dateField: from || to ? (dateField as "CREATED" | "DUE") || "CREATED" : undefined,
    sort: sortField,
    direction,
    page: pageNumber,
    size: pageSize,
  });

  // Any filter change starts again from the first page.
  const onFilter =
    <T,>(set: (v: T) => void) =>
    (v: T) => {
      set(v);
      setPageNumber(0);
    };

  const filterFields: FilterField[] = [
    {
      key: "status",
      label: "Status",
      type: "multi-select",
      value: statuses,
      onChange: onFilter(setStatuses),
      options: INVOICE_STATUSES.map((s) => ({
        value: s,
        label: INVOICE_STATUS_LABELS[s],
      })),
    },
    {
      key: "dateField",
      label: "Dates apply to",
      type: "select",
      value: dateField,
      onChange: onFilter(setDateField),
      options: [
        { value: "CREATED", label: "Created date" },
        { value: "DUE", label: "Due date" },
      ],
    },
    {
      key: "sort",
      label: "Sort",
      type: "select",
      value: sort,
      onChange: onFilter(setSort),
      options: SORT_OPTIONS,
    },
  ];

  return (
    <div className="grid gap-4">
      <InvoiceSummary />

      <section className="flex flex-wrap items-center gap-2">
        <Input
          placeholder="Search invoice or case"
          className="w-56"
          value={search}
          onChange={(e) => onFilter(setSearch)(e.target.value)}
        />
        <Filters fields={filterFields} />
        <div className="w-64">
          <CasePicker
            value={caseId}
            onChange={onFilter(setCaseId)}
            placeholder="Filter by case"
            clearable
          />
        </div>
        <div className="flex items-center gap-1.5">
          <Input
            type="date"
            aria-label="From"
            className="w-38"
            value={from}
            onChange={(e) => onFilter(setFrom)(e.target.value)}
          />
          <span className="text-xs text-muted-foreground">to</span>
          <Input
            type="date"
            aria-label="To"
            className="w-38"
            value={to}
            onChange={(e) => onFilter(setTo)(e.target.value)}
          />
        </div>

        {has(P.BILLING_CREATE) ? (
          <div className="ml-auto flex gap-2">
            <AppButton onClick={() => setGenerateOpen(true)}>
              <RiAddLine />
              Generate invoice
            </AppButton>
          </div>
        ) : null}
      </section>

      <DataTable
        data={data?.data ?? []}
        columns={invoiceColumns}
        loading={isLoading}
        isRowClickable
        onRowClick={(row) => setSelectedInvoiceId(row.id)}
        emptyComponent={
          <AppEmpty
            title="No invoices"
            description="No invoices match these filters yet."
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

      <GenerateInvoiceDialog
        open={generateOpen}
        onOpenChange={setGenerateOpen}
        defaultCaseId={caseId || undefined}
        onCreated={setSelectedInvoiceId}
      />
      <InvoiceDrawer
        invoiceId={selectedInvoiceId}
        onOpenChange={(open) => {
          if (!open) setSelectedInvoiceId(null);
        }}
      />
    </div>
  );
}

export default function Billing() {
  return (
    <div>
      <p className="font-plexmono text-[11px] font-semibold uppercase tracking-[0.14em] text-primary">
        Finance
      </p>
      <h1 className="mt-2 font-newsreader text-[28px] font-medium text-foreground">
        Billing
      </h1>
      <p className="mt-1.5 max-w-xl text-sm text-muted-foreground">
        Invoices across the firm, from draft and review to sent and paid —
        each tied back to its case.
      </p>

      <Tabs defaultValue="invoices" className="mt-8">
        <TabsList variant="line">
          <TabsTrigger value="invoices">Invoices</TabsTrigger>
          <TabsTrigger value="credit-notes">Credit notes</TabsTrigger>
          <TabsTrigger value="write-offs">Write-offs</TabsTrigger>
          <TabsTrigger value="settings">Settings</TabsTrigger>
        </TabsList>
        <TabsContent value="invoices" className="mt-4">
          <InvoicesTab />
        </TabsContent>
        <TabsContent value="credit-notes" className="mt-4">
          <CreditNotesTab />
        </TabsContent>
        <TabsContent value="write-offs" className="mt-4">
          <WriteOffsTab />
        </TabsContent>
        <TabsContent value="settings" className="mt-4">
          <BillingSettings />
        </TabsContent>
      </Tabs>
    </div>
  );
}
