"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { RiArrowLeftLine } from "@remixicon/react";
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
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import { useCreateReport, useReportPreview, useReportTypes } from "@/hooks/features/use-reports";
import { normalizeApiError } from "@/lib/error";
import { cn } from "@/lib/utils";
import type { ReportConfig, ReportType, ReportVisibility } from "@/types/report";
import { FilterFields, RangeFields, ReportTable, cleanConfig, defaultRange } from "../_components/report-parts";

const PAGE_SIZE = 50;

export default function NewReportPage() {
  const { data: types, isLoading } = useReportTypes();
  const [type, setType] = useState<ReportType | null>(null);
  const [config, setConfig] = useState<ReportConfig>({});
  const [range, setRange] = useState({ from: "", to: "" });
  const [page, setPage] = useState(0);
  const [saving, setSaving] = useState(false);

  const pick = (t: ReportType) => {
    setType(t);
    setConfig({ ...(t.defaultConfig ?? {}) });
    setRange(defaultRange(t));
    setPage(0);
  };

  const preview = useReportPreview(
    type
      ? {
          reportType: type.type,
          config: cleanConfig(config),
          from: type.snapshot ? undefined : range.from || undefined,
          to: type.snapshot ? undefined : range.to || undefined,
          page,
          size: PAGE_SIZE,
        }
      : null,
  );
  const previewError = preview.isError ? normalizeApiError(preview.error) : null;

  return (
    <div>
      <Link href="/reports" className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
        <RiArrowLeftLine className="size-4" />
        Reports
      </Link>
      <h1 className="font-newsreader text-[28px] font-medium text-foreground">New report</h1>
      <p className="mt-1.5 max-w-xl text-sm text-muted-foreground">
        Choose what to report on and narrow it down. The preview updates as you go; save it when it looks right.
      </p>

      <section className="mt-6">
        <h2 className="mb-2 text-sm font-medium">1. What to report on</h2>
        {isLoading ? (
          <p className="text-sm text-muted-foreground">Loading…</p>
        ) : (
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {(types ?? []).map((t) => (
              <button
                key={t.type}
                type="button"
                onClick={() => pick(t)}
                aria-pressed={type?.type === t.type}
                className={cn(
                  "rounded-lg border px-4 py-3 text-left text-sm transition-colors hover:bg-muted/40",
                  type?.type === t.type && "border-primary bg-primary/5",
                )}
              >
                <p className="font-medium">{t.label}</p>
                <p className="mt-0.5 text-xs text-muted-foreground">{t.description}</p>
              </button>
            ))}
          </div>
        )}
      </section>

      {type ? (
        <>
          <section className="mt-6 max-w-2xl space-y-3">
            <h2 className="text-sm font-medium">2. Narrow it down</h2>
            {type.snapshot ? (
              <p className="text-xs text-muted-foreground">This report shows how things stand today; it has no date range.</p>
            ) : (
              <RangeFields from={range.from} to={range.to} onChange={(r) => { setRange(r); setPage(0); }} />
            )}
            <FilterFields filters={type.filters} config={config} onChange={(c) => { setConfig(c); setPage(0); }} />
            {!type.filters.length && type.snapshot ? (
              <p className="text-xs text-muted-foreground">Nothing to set for this report.</p>
            ) : null}
          </section>

          <section className="mt-6 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-medium">3. Preview</h2>
              <AppButton onClick={() => setSaving(true)} disabled={!!previewError}>
                Save report
              </AppButton>
            </div>
            {previewError ? (
              <p className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
                {previewError.errorCode === "INVALID_REPORT_CONFIG"
                  ? `That setting isn't valid${(previewError.data as { field?: string } | undefined)?.field ? ` (${(previewError.data as { field?: string }).field})` : ""}: ${previewError.message}`
                  : previewError.message}
              </p>
            ) : preview.data ? (
              <div className={cn(preview.isFetching && "opacity-60")}>
                <ReportTable data={preview.data} currencyKey={type.currencyKey} onPage={setPage} />
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">Running…</p>
            )}
          </section>

          <SaveDialog
            key={saving ? "open" : "closed"}
            open={saving}
            onOpenChange={setSaving}
            type={type}
            config={{
              ...cleanConfig(config),
              ...(type.snapshot ? {} : cleanConfig({ from: range.from, to: range.to })),
            }}
          />
        </>
      ) : null}
    </div>
  );
}

function SaveDialog({
  open,
  onOpenChange,
  type,
  config,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  type: ReportType;
  config: ReportConfig;
}) {
  const router = useRouter();
  const create = useCreateReport();
  const [name, setName] = useState(type.label);
  const [description, setDescription] = useState("");
  const [visibility, setVisibility] = useState<ReportVisibility>("FIRM");
  // Saving the dates fixes the report to them; usually a rolling default is wanted.
  const [keepDates, setKeepDates] = useState(false);
  const [error, setError] = useState<string | null>(null);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Save report</DialogTitle>
          <DialogDescription>{type.label}</DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="rep-name">Name</Label>
            <Input id="rep-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={200} autoFocus />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="rep-desc">Description (optional)</Label>
            <Textarea id="rep-desc" value={description} onChange={(e) => setDescription(e.target.value)} maxLength={1000} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="rep-vis">Who can see it</Label>
            <NativeSelect id="rep-vis" className="w-full" value={visibility} onChange={(e) => setVisibility(e.target.value as ReportVisibility)}>
              <NativeSelectOption value="FIRM">Everyone at the firm who can run it</NativeSelectOption>
              <NativeSelectOption value="PRIVATE">Only me</NativeSelectOption>
            </NativeSelect>
          </div>
          {!type.snapshot && (config.from || config.to) ? (
            <label className="flex items-start gap-2 text-sm">
              <input type="checkbox" className="mt-1" checked={keepDates} onChange={(e) => setKeepDates(e.target.checked)} />
              <span>
                Always use these dates
                <span className="block text-xs text-muted-foreground">
                  Otherwise it opens on the usual period each time, and you can change the dates when you view it.
                </span>
              </span>
            </label>
          ) : null}
          {error ? <p className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p> : null}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={create.isPending}>
            Cancel
          </Button>
          <AppButton
            loading={create.isPending}
            loadingText="Saving…"
            disabled={!name.trim()}
            onClick={() => {
              setError(null);
              const saved = { ...config };
              if (!keepDates) {
                delete saved.from;
                delete saved.to;
              }
              create.mutate(
                {
                  name: name.trim(),
                  description: description.trim() || undefined,
                  reportType: type.type,
                  config: saved,
                  visibility,
                },
                {
                  onSuccess: (r) => router.push(`/reports/${r.id}`),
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
