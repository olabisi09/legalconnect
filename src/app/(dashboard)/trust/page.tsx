"use client";

import { useEffect, useState } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { usePermission } from "@/hooks/use-permission";
import { P } from "@/lib/permissions";
import { LedgersTab } from "./_components/ledgers-tab";
import {
  AccountPicker,
  AccountsTab,
  ReconciliationTab,
  useDefaultAccountId,
} from "./_components/trust-accounts";
import {
  ApprovalsTable,
  FundingTable,
  HoldsTable,
  TransactionsTable,
} from "./_components/trust-records";

function SectionHeading({ title, description }: { title: string; description: string }) {
  return (
    <div>
      <h2 className="font-newsreader text-lg font-medium">{title}</h2>
      <p className="mt-0.5 text-[13px] text-muted-foreground">{description}</p>
    </div>
  );
}

function ApprovalsTab() {
  return (
    <div className="grid gap-8">
      <section className="grid gap-3">
        <SectionHeading
          title="Payments waiting for approval"
          description="Payments out above the account's approval limit. Someone other than the person who asked approves them."
        />
        <ApprovalsTable params={{ status: ["PENDING_APPROVAL"] }} />
      </section>
      <section className="grid gap-3">
        <SectionHeading
          title="Holds waiting for release"
          description="Someone says the condition is met. A second person approves the release, or keeps the money held."
        />
        <HoldsTable
          params={{ status: ["RELEASE_REQUESTED"] }}
          emptyText="No holds are waiting for release."
        />
      </section>
    </div>
  );
}

function CashBookTab({ defaultAccountId }: { defaultAccountId: string }) {
  const [accountId, setAccountId] = useState("");
  const account = accountId || defaultAccountId;
  return (
    <div className="grid gap-3">
      <section className="flex flex-wrap items-center gap-2">
        <AccountPicker value={account} onChange={setAccountId} includeClosed />
        <p className="text-xs text-muted-foreground">
          Every client&apos;s entries in this account, in date order.
        </p>
      </section>
      {account ? <TransactionsTable key={account} accountId={account} /> : null}
    </div>
  );
}

const TABS = ["ledgers", "approvals", "funding", "cash-book", "reconciliation", "accounts"];

/** The tab named in the address (#approvals), so links such as notifications can open one. */
function useHashTab(fallback: string) {
  const [tab, setTab] = useState(fallback);
  useEffect(() => {
    const read = () => {
      const name = window.location.hash.slice(1);
      if (TABS.includes(name)) setTab(name);
    };
    read();
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
  }, []);
  const change = (name: string) => {
    setTab(name);
    window.history.replaceState(null, "", `#${name}`);
  };
  return [tab, change] as const;
}

export default function Trust() {
  const { has } = usePermission();
  const defaultAccountId = useDefaultAccountId();
  const [tab, setTab] = useHashTab("ledgers");

  return (
    <div>
      <p className="font-plexmono text-[11px] font-semibold uppercase tracking-[0.14em] text-primary">
        Finance
      </p>
      <h1 className="mt-2 font-newsreader text-[28px] font-medium text-foreground">
        Trust Accounting
      </h1>
      <p className="mt-1.5 max-w-xl text-sm text-muted-foreground">
        Clients&apos; money the firm holds, one ledger per client, kept apart
        from the firm&apos;s own and reconciled against the bank.
      </p>

      <Tabs value={tab} onValueChange={(v) => setTab(v as string)} className="mt-8">
        <TabsList variant="line">
          <TabsTrigger value="ledgers">Client ledgers</TabsTrigger>
          <TabsTrigger value="approvals">Approvals</TabsTrigger>
          <TabsTrigger value="funding">Funding requests</TabsTrigger>
          <TabsTrigger value="cash-book">Cash book</TabsTrigger>
          {has(P.TRUST_RECONCILE) ? (
            <TabsTrigger value="reconciliation">Reconciliation</TabsTrigger>
          ) : null}
          <TabsTrigger value="accounts">Accounts</TabsTrigger>
        </TabsList>
        <TabsContent value="ledgers" className="mt-4">
          <LedgersTab defaultAccountId={defaultAccountId} />
        </TabsContent>
        <TabsContent value="approvals" className="mt-4">
          <ApprovalsTab />
        </TabsContent>
        <TabsContent value="funding" className="mt-4">
          <FundingTable params={{}} withFilters />
        </TabsContent>
        <TabsContent value="cash-book" className="mt-4">
          <CashBookTab defaultAccountId={defaultAccountId} />
        </TabsContent>
        {has(P.TRUST_RECONCILE) ? (
          <TabsContent value="reconciliation" className="mt-4">
            <ReconciliationTab accountId={defaultAccountId} />
          </TabsContent>
        ) : null}
        <TabsContent value="accounts" className="mt-4">
          <AccountsTab />
        </TabsContent>
      </Tabs>
    </div>
  );
}
