"use client";

import { useState } from "react";
import { RiAddLine } from "@remixicon/react";
import { AppEmpty } from "@/components/app-empty";
import { DataTable } from "@/components/data-table";
import { Button } from "@/components/ui/button";
import { useTrustLedgers } from "@/hooks/features/use-trust";
import { usePermission } from "@/hooks/use-permission";
import { P } from "@/lib/permissions";
import { LedgerDrawer } from "@/app/(dashboard)/trust/_components/ledger-drawer";
import { ledgerColumns } from "@/app/(dashboard)/trust/_components/ledgers-tab";
import { NewLedgerDialog } from "@/app/(dashboard)/trust/_components/trust-dialogs";
import { TrustSummary } from "@/app/(dashboard)/trust/_components/trust-summary";

/** The case's trust money: its client ledger(s), one per trust account. */
export function CaseTrust({ caseId }: { caseId: string }) {
  const { has } = usePermission();
  const [newOpen, setNewOpen] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const { data, isLoading } = useTrustLedgers({ caseId, size: 20 });
  const canOpen = has(P.TRUST_DEPOSIT);

  return (
    <div className="grid gap-4">
      <TrustSummary caseId={caseId} />
      {canOpen ? (
        <div className="flex justify-end">
          <Button size="sm" variant="outline" onClick={() => setNewOpen(true)}>
            <RiAddLine />
            Open client ledger
          </Button>
        </div>
      ) : null}
      <DataTable
        data={data?.data ?? []}
        columns={ledgerColumns}
        loading={isLoading}
        isRowClickable
        onRowClick={(row) => setOpenId(row.id)}
        emptyComponent={
          <AppEmpty
            title="No trust money"
            description="This case has no client ledger yet."
          >
            {canOpen ? (
              <Button onClick={() => setNewOpen(true)}>
                <RiAddLine />
                Open client ledger
              </Button>
            ) : null}
          </AppEmpty>
        }
      />
      {newOpen ? (
        <NewLedgerDialog
          open
          onOpenChange={setNewOpen}
          caseId={caseId}
          onCreated={setOpenId}
        />
      ) : null}
      <LedgerDrawer
        ledgerId={openId}
        showCaseLink={false}
        onOpenChange={(o) => !o && setOpenId(null)}
      />
    </div>
  );
}
