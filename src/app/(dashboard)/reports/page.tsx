"use client";

import { useState } from "react";
import Link from "next/link";
import { RiAddLine, RiLockLine, RiMailSettingsLine } from "@remixicon/react";
import { toast } from "sonner";
import { AppButton } from "@/components/app-button";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  useReportSettings,
  useReportTypes,
  useReports,
  useUpdateReportSettings,
} from "@/hooks/features/use-reports";
import { usePermission } from "@/hooks/use-permission";
import { normalizeApiError } from "@/lib/error";
import { formatDateTimeString } from "@/lib/formatter";
import { P } from "@/lib/permissions";

export default function ReportsPage() {
  const { has } = usePermission();
  const isAdmin = has(P.ORGANIZATION_USER_INVITE);
  const { data: reports, isLoading } = useReports();
  const { data: types } = useReportTypes();
  const [settingsOpen, setSettingsOpen] = useState(false);
  const typeLabel = (t: string) => types?.find((x) => x.type === t)?.label ?? t;
  // Reports of types you can't run aren't listed (they'd only give 403).
  const runnable = new Set((types ?? []).map((t) => t.type));
  const shown = (reports ?? []).filter((r) => !types || runnable.has(r.reportType));

  return (
    <div>
      <p className="font-plexmono text-[11px] font-semibold uppercase tracking-[0.14em] text-primary">Firm</p>
      <div className="mt-2 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-newsreader text-[28px] font-medium text-foreground">Reports</h1>
          <p className="mt-1.5 max-w-xl text-sm text-muted-foreground">
            Saved reports on cases, time and money. Open one to see it, export it or email it on a schedule.
          </p>
        </div>
        <div className="flex gap-2">
          {isAdmin ? (
            <Button variant="outline" onClick={() => setSettingsOpen(true)}>
              <RiMailSettingsLine />
              Email settings
            </Button>
          ) : null}
          {has(P.REPORTING_CREATE) ? (
            <AppButton render={<Link href="/reports/new" />}>
              <RiAddLine />
              New report
            </AppButton>
          ) : null}
        </div>
      </div>

      <div className="mt-6">
        {isLoading ? (
          <p className="text-sm text-muted-foreground">Loading…</p>
        ) : shown.length === 0 ? (
          <p className="rounded-lg border py-10 text-center text-sm text-muted-foreground">
            No saved reports yet.
            {has(P.REPORTING_CREATE) ? " Start one with New report." : ""}
          </p>
        ) : (
          <div className="divide-y rounded-lg border">
            {shown.map((r) => (
              <Link key={r.id} href={`/reports/${r.id}`} className="flex flex-wrap items-center gap-3 px-4 py-3 text-sm hover:bg-muted/40">
                <div className="min-w-0 flex-1">
                  <p className="flex items-center gap-1.5 font-medium">
                    {r.name}
                    {r.visibility === "PRIVATE" ? (
                      <span className="inline-flex items-center gap-1 text-xs font-normal text-muted-foreground">
                        <RiLockLine className="size-3.5" />
                        Only you
                      </span>
                    ) : null}
                  </p>
                  <p className="truncate text-xs text-muted-foreground">
                    {typeLabel(r.reportType)}
                    {r.description ? ` · ${r.description}` : ""}
                  </p>
                </div>
                <span className="text-xs text-muted-foreground">
                  {r.createdBy?.name ?? "—"} · {formatDateTimeString(r.updatedAt ?? r.createdAt)}
                </span>
              </Link>
            ))}
          </div>
        )}
      </div>

      {isAdmin ? (
        <EmailSettingsDialog key={settingsOpen ? "open" : "closed"} open={settingsOpen} onOpenChange={setSettingsOpen} />
      ) : null}
    </div>
  );
}

/** Admin only: whether reports can be emailed, and to which domains. */
function EmailSettingsDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const { data, isLoading } = useReportSettings(open);
  const update = useUpdateReportSettings();
  const [enabled, setEnabled] = useState<boolean | null>(null);
  const [domains, setDomains] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const on = enabled ?? data?.scheduledEmailEnabled ?? false;
  const domainText = domains ?? (data?.allowedRecipientDomains ?? []).join(", ");

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Report email settings</DialogTitle>
          <DialogDescription>For the whole firm. Schedules only send while this is on.</DialogDescription>
        </DialogHeader>
        {isLoading ? (
          <p className="text-sm text-muted-foreground">Loading…</p>
        ) : (
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-3">
              <Label htmlFor="rep-email-on">Allow reports to be emailed on a schedule</Label>
              <Switch id="rep-email-on" checked={on} onCheckedChange={(v: boolean) => setEnabled(v)} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="rep-domains">Only to these email domains (optional)</Label>
              <Input id="rep-domains" value={domainText} onChange={(e) => setDomains(e.target.value)} placeholder="e.g. demo-abuja.test, client.com" />
              <p className="text-xs text-muted-foreground">Leave empty to allow any address.</p>
            </div>
            {error ? <p className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p> : null}
          </div>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={update.isPending}>
            Cancel
          </Button>
          <AppButton
            loading={update.isPending}
            loadingText="Saving…"
            onClick={() => {
              setError(null);
              update.mutate(
                {
                  scheduledEmailEnabled: on,
                  allowedRecipientDomains: domainText
                    .split(/[\s,;]+/)
                    .map((d) => d.trim().replace(/^@/, "").toLowerCase())
                    .filter(Boolean),
                },
                {
                  onSuccess: () => {
                    toast.success("Saved");
                    onOpenChange(false);
                  },
                  onError: (err) => setError(normalizeApiError(err).message),
                },
              );
            }}
          >
            Save
          </AppButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
