"use client";

import { useState } from "react";
import { RiAddLine } from "@remixicon/react";
import { Button } from "@/components/ui/button";
import { usePermission } from "@/hooks/use-permission";
import { P } from "@/lib/permissions";
import { ExpenseDialog, TimeDialog } from "@/app/(dashboard)/time/_components/time-dialogs";
import { ExpenseTable, TimeTable } from "@/app/(dashboard)/time/_components/time-records";

/** Everyone's time and expenses on this case, with logging fixed to the case. */
export function CaseTime({ caseId }: { caseId: string }) {
  const { has } = usePermission();
  const canLog = has(P.TIME_CREATE);
  const [logOpen, setLogOpen] = useState(false);
  const [expenseOpen, setExpenseOpen] = useState(false);

  return (
    <div className="grid gap-8">
      <section className="grid gap-3">
        <h2 className="font-newsreader text-lg font-medium">Time</h2>
        <TimeTable
          scope={{ kind: "case", caseId }}
          action={
            canLog ? (
              <Button size="sm" variant="outline" onClick={() => setLogOpen(true)}>
                <RiAddLine />
                Log time
              </Button>
            ) : null
          }
        />
      </section>
      <section className="grid gap-3">
        <h2 className="font-newsreader text-lg font-medium">Expenses</h2>
        <ExpenseTable
          scope={{ kind: "case", caseId }}
          action={
            canLog ? (
              <Button size="sm" variant="outline" onClick={() => setExpenseOpen(true)}>
                <RiAddLine />
                Add expense
              </Button>
            ) : null
          }
        />
      </section>
      {logOpen ? <TimeDialog caseId={caseId} open onOpenChange={setLogOpen} /> : null}
      {expenseOpen ? <ExpenseDialog caseId={caseId} open onOpenChange={setExpenseOpen} /> : null}
    </div>
  );
}
