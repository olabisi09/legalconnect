"use client";

import { useState } from "react";
import { RiAddLine } from "@remixicon/react";
import { AppButton } from "@/components/app-button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useHashTab } from "@/hooks/use-hash-tab";
import { usePermission } from "@/hooks/use-permission";
import { P } from "@/lib/permissions";
import { ExpenseDialog, TimeDialog } from "./_components/time-dialogs";
import { ExpenseTable, TimeTable } from "./_components/time-records";
import { TimeSummary } from "./_components/time-summary";
import { TeamTab } from "./_components/team-tab";
import { useTimeSummary } from "@/hooks/features/use-time";

const TABS = ["my-time", "my-expenses", "approvals", "team"] as const;

function SectionHeading({ title, description }: { title: string; description: string }) {
  return (
    <div>
      <h2 className="font-newsreader text-lg font-medium">{title}</h2>
      <p className="mt-0.5 text-[13px] text-muted-foreground">{description}</p>
    </div>
  );
}

export default function TimeAndExpenses() {
  const { has } = usePermission();
  const [tab, setTab] = useHashTab(TABS, "my-time");
  const [logOpen, setLogOpen] = useState(false);
  const [expenseOpen, setExpenseOpen] = useState(false);
  const canLog = has(P.TIME_CREATE);
  const canApprove = has(P.TIME_APPROVE);
  // Admins and finance read the whole firm's time; approvers see their cases'.
  const canSeeTeam =
    canApprove || has(P.ORGANIZATION_BILLING_READ) || has(P.ORGANIZATION_USER_INVITE);
  const { data: summary } = useTimeSummary();

  return (
    <div>
      <p className="font-plexmono text-[11px] font-semibold uppercase tracking-[0.14em] text-primary">
        Practice
      </p>
      <h1 className="mt-2 font-newsreader text-[28px] font-medium text-foreground">
        Time &amp; Expenses
      </h1>
      <p className="mt-1.5 max-w-xl text-sm text-muted-foreground">
        The work you do and the money you spend on cases. Approved billable
        items go on each case&apos;s next invoice.
      </p>

      <Tabs value={tab} onValueChange={(v) => setTab(v as (typeof TABS)[number])} className="mt-8">
        <TabsList variant="line">
          <TabsTrigger value="my-time">My time</TabsTrigger>
          <TabsTrigger value="my-expenses">My expenses</TabsTrigger>
          {canApprove ? <TabsTrigger value="approvals">Approvals</TabsTrigger> : null}
          {canSeeTeam ? <TabsTrigger value="team">Team</TabsTrigger> : null}
        </TabsList>

        <TabsContent value="my-time" className="mt-4 grid gap-4">
          <TimeSummary />
          <TimeTable
            scope={{ kind: "mine" }}
            action={
              canLog ? (
                <AppButton onClick={() => setLogOpen(true)}>
                  <RiAddLine />
                  Log time
                </AppButton>
              ) : null
            }
          />
        </TabsContent>

        <TabsContent value="my-expenses" className="mt-4">
          <ExpenseTable
            scope={{ kind: "mine" }}
            action={
              canLog ? (
                <AppButton onClick={() => setExpenseOpen(true)}>
                  <RiAddLine />
                  Add expense
                </AppButton>
              ) : null
            }
          />
        </TabsContent>

        {canApprove ? (
          <TabsContent value="approvals" className="mt-4 grid gap-8">
            <section className="grid gap-3">
              <SectionHeading
                title="Time waiting for approval"
                description="Submitted on cases you approve for. You can't approve your own time while someone else can."
              />
              <TimeTable scope={{ kind: "approvals" }} />
            </section>
            <section className="grid gap-3">
              <SectionHeading
                title="Expenses waiting for approval"
                description="Approved billable expenses go on the case's next invoice."
              />
              <ExpenseTable scope={{ kind: "approvals" }} />
            </section>
          </TabsContent>
        ) : null}
        {canSeeTeam ? (
          <TabsContent value="team" className="mt-4">
            <TeamTab currency={summary?.currency ?? null} />
          </TabsContent>
        ) : null}
      </Tabs>

      {logOpen ? <TimeDialog open onOpenChange={setLogOpen} /> : null}
      {expenseOpen ? <ExpenseDialog open onOpenChange={setExpenseOpen} /> : null}
    </div>
  );
}
