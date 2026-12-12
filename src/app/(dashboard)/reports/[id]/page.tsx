"use client";

import { useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  RiArrowLeftLine,
  RiDeleteBinLine,
  RiDownloadLine,
  RiEditLine,
  RiLockLine,
} from "@remixicon/react";
import { toast } from "sonner";
import { AppButton } from "@/components/app-button";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import { ConfirmDialog } from "@/app/(dashboard)/billing/_components/invoice-dialogs";
import {
  useDeleteReport,
  useExportReport,
  useReport,
  useReportData,
  useReportTypes,
  useUpdateReport,
} from "@/hooks/features/use-reports";
import { usePermission } from "@/hooks/use-permission";
import { normalizeApiError } from "@/lib/error";
import { P } from "@/lib/permissions";
import { cn } from "@/lib/utils";
import type { ReportConfig, ReportFormat, ReportType, ReportVisibility, SavedReport } from "@/types/report";
import { FilterFields, RangeFields, ReportTable, cleanConfig, defaultRange } from "../_components/report-parts";
import { ReportSchedules } from "../_components/report-schedules";

const PAGE_SIZE = 50;

export default function ReportPage() {
  const { id } = useParams<{ id: string }>();
  const { data: report, isLoading, isError, error } = useReport(id);
  const { data: types, isLoading: typesLoading } = useReportTypes();
  const type = types?.find((t) => t.type === report?.reportType);

  // The type sets the starting date range, so wait for it before the view takes its first state.
  if (isLoading || typesLoading) return <p className="text-sm text-muted-foreground">Loading…</p>;
  if (isError || !report) {
    return (
      <div className="space-y-3">
        <BackLink />
        <p className="text-sm text-muted-foreground">
          {normalizeApiError(error).status === 404
            ? "This report doesn't exist, or it's private to someone else."
            : normalizeApiError(error).message}
        </p>
      </div>
    );
  }
  // Keyed so the range and settings start fresh for each report.
  return <ReportView key={report.id} report={report} type={type} />;
}

function BackLink() {
  return (
    <Link href="/reports" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
      <RiArrowLeftLine className="size-4" />
      Reports
    </Link>
  );
}

function ReportView({ report, type }: { report: SavedReport; type: ReportType | undefined }) {
  const { has } = usePermission();
  const router = useRouter();
  const saved: ReportConfig = report.config ?? {};
  const snapshot = type?.snapshot ?? false;
  // Saved dates win; otherwise the type's usual period.
  const initialRange = saved.from || saved.to ? { from: saved.from ?? "", to: saved.to ?? "" } : defaultRange(type);
  const [range, setRange] = useState(initialRange);
  const [config, setConfig] = useState<ReportConfig>(saved);
  const [page, setPage] = useState(0);
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const update = useUpdateReport();
  const remove = useDeleteReport();
  const exporter = useExportReport();

  const filtersChanged =
    JSON.stringify(cleanConfig({ ...config, from: undefined, to: undefined })) !==
    JSON.stringify(cleanConfig({ ...saved, from: undefined, to: undefined }));

  const data = useReportData(report.id, {
    from: snapshot ? undefined : range.from || undefined,
    to: snapshot ? undefined : range.to || undefined,
    page,
    size: PAGE_SIZE,
  });
  const dataError = data.isError ? normalizeApiError(data.error) : null;

  const doExport = (format: ReportFormat) => {
    setError(null);
    exporter.mutate(
      {
        id: report.id,
        format,
        from: snapshot ? undefined : range.from || undefined,
        to: snapshot ? undefined : range.to || undefined,
      },
      { onError: (err) => setError(normalizeApiError(err).message) },
    );
  };

  return (
    <div className="space-y-6">
      <BackLink />
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="font-plexmono text-[11px] uppercase tracking-[0.14em] text-primary">{type?.label ?? report.reportType}</p>
          <h1 className="mt-1 font-newsreader text-[28px] font-medium text-foreground">{report.name}</h1>
          <p className="mt-1 flex flex-wrap items-center gap-1.5 text-sm text-muted-foreground">
            {report.visibility === "PRIVATE" ? (
              <>
                <RiLockLine className="size-3.5" />
                Only {report.canEdit ? "you" : report.createdBy?.name}
                {" · "}
              </>
            ) : null}
            By {report.createdBy?.name ?? "—"}
            {report.description ? ` · ${report.description}` : ""}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {has(P.REPORTING_EXPORT) ? (
            <>
              {(["PDF", "XLSX", "CSV"] as ReportFormat[]).map((f) => (
                <Button key={f} variant="outline" size="sm" disabled={exporter.isPending} onClick={() => doExport(f)}>
                  <RiDownloadLine />
                  {f === "XLSX" ? "Excel" : f}
                </Button>
              ))}
            </>
          ) : null}
          {report.canEdit ? (
            <>
              <Button variant="outline" size="sm" onClick={() => setEditing(true)}>
                <RiEditLine />
                Rename
              </Button>
              <Button variant="outline" size="sm" className="text-destructive hover:text-destructive" onClick={() => setDeleting(true)}>
                <RiDeleteBinLine />
                Delete
              </Button>
            </>
          ) : null}
        </div>
      </div>

      {error ? <p className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p> : null}

      {type ? (
        <section className="max-w-2xl space-y-3">
          {snapshot ? (
            <p className="text-xs text-muted-foreground">How things stand today.</p>
          ) : (
            <RangeFields from={range.from} to={range.to} onChange={(r) => { setRange(r); setPage(0); }} />
          )}
          <FilterFields filters={type.filters} config={config} onChange={setConfig} disabled={!report.canEdit} />
          {report.canEdit && filtersChanged ? (
            <div className="flex items-center gap-2">
              <AppButton
                size="sm"
                loading={update.isPending}
                loadingText="Saving…"
                onClick={() => {
                  setError(null);
                  // Keep any saved dates; only the filters change here.
                  const next = cleanConfig({ ...config, from: saved.from, to: saved.to });
                  update.mutate(
                    { id: report.id, config: next },
                    {
                      onSuccess: () => {
                        setPage(0);
                        toast.success("Report updated");
                      },
                      onError: (err) => {
                        const e = normalizeApiError(err);
                        setError(
                          e.errorCode === "INVALID_REPORT_CONFIG"
                            ? `That setting isn't valid: ${e.message}`
                            : e.message,
                        );
                      },
                    },
                  );
                }}
              >
                Save filters and refresh
              </AppButton>
              <Button size="sm" variant="ghost" onClick={() => setConfig(saved)}>
                Undo
              </Button>
            </div>
          ) : null}
        </section>
      ) : null}

      <section>
        {dataError ? (
          <p className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
            {dataError.errorCode === "REPORT_NOT_PERMITTED"
              ? "You don't have the access this report needs."
              : dataError.message}
          </p>
        ) : data.data ? (
          <div className={cn(data.isFetching && "opacity-60")}>
            <ReportTable data={data.data} currencyKey={type?.currencyKey ?? null} onPage={setPage} />
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">Running…</p>
        )}
      </section>

      {report.canEdit && has(P.REPORTING_SCHEDULE) ? <ReportSchedules reportId={report.id} /> : null}

      <RenameDialog key={editing ? "open" : "closed"} report={report} open={editing} onOpenChange={setEditing} />
      <ConfirmDialog
        open={deleting}
        onOpenChange={setDeleting}
        title="Delete this report?"
        description="Its email schedules stop too. The underlying records aren't touched."
        confirmLabel="Delete"
        pendingLabel="Deleting…"
        isPending={remove.isPending}
        danger
        onConfirm={async () => {
          try {
            await remove.mutateAsync(report.id);
            router.push("/reports");
          } catch (err) {
            setError(normalizeApiError(err).message);
          }
        }}
      />
    </div>
  );
}

function RenameDialog({
  report,
  open,
  onOpenChange,
}: {
  report: SavedReport;
  open: boolean;
  onOpenChange: (o: boolean) => void;
}) {
  const update = useUpdateReport();
  const [name, setName] = useState(report.name);
  const [description, setDescription] = useState(report.description ?? "");
  const [visibility, setVisibility] = useState<ReportVisibility>(report.visibility);
  const [error, setError] = useState<string | null>(null);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Report details</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="rn-name">Name</Label>
            <Input id="rn-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={200} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="rn-desc">Description</Label>
            <Textarea id="rn-desc" value={description} onChange={(e) => setDescription(e.target.value)} maxLength={1000} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="rn-vis">Who can see it</Label>
            <NativeSelect id="rn-vis" className="w-full" value={visibility} onChange={(e) => setVisibility(e.target.value as ReportVisibility)}>
              <NativeSelectOption value="FIRM">Everyone at the firm who can run it</NativeSelectOption>
              <NativeSelectOption value="PRIVATE">Only the creator</NativeSelectOption>
            </NativeSelect>
          </div>
          {error ? <p className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p> : null}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={update.isPending}>
            Cancel
          </Button>
          <AppButton
            loading={update.isPending}
            loadingText="Saving…"
            disabled={!name.trim()}
            onClick={() =>
              update.mutate(
                { id: report.id, name: name.trim(), description: description.trim(), visibility },
                {
                  onSuccess: () => onOpenChange(false),
                  onError: (err) => setError(normalizeApiError(err).message),
                },
              )
            }
          >
            Save
          </AppButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
