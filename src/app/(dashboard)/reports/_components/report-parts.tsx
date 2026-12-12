"use client";

import { useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { RiArrowDownSLine } from "@remixicon/react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Switch } from "@/components/ui/switch";
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useCases, useFirmDirectory } from "@/hooks/features/use-cases";
import { lookupAPI } from "@/lib/api";
import {
  formatCalendarDate,
  formatDateTimeString,
  formatMoney,
  localToday,
} from "@/lib/formatter";
import { cn } from "@/lib/utils";
import { personName } from "@/app/(dashboard)/cases/_components/case-team";
import type {
  ReportColumn,
  ReportConfig,
  ReportData,
  ReportFilter,
  ReportRow,
  ReportType,
} from "@/types/report";

// ---------- Date ranges ----------

const isoDay = (d: Date) => {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

/** The from/to a type starts with, worked out from its defaultRange. */
export function defaultRange(type: ReportType | undefined): { from: string; to: string } {
  if (!type || type.snapshot || !type.defaultRange) return { from: "", to: "" };
  const now = new Date();
  const to = localToday();
  switch (type.defaultRange) {
    case "THIS_MONTH":
      return { from: isoDay(new Date(now.getFullYear(), now.getMonth(), 1)), to };
    case "LAST_MONTH":
      return {
        from: isoDay(new Date(now.getFullYear(), now.getMonth() - 1, 1)),
        to: isoDay(new Date(now.getFullYear(), now.getMonth(), 0)),
      };
    case "THIS_YEAR":
      return { from: isoDay(new Date(now.getFullYear(), 0, 1)), to };
    case "LAST_12_MONTHS":
      return { from: isoDay(new Date(now.getFullYear(), now.getMonth() - 11, 1)), to };
    default:
      // A range we don't know: let the backend use its own default.
      return { from: "", to: "" };
  }
}

export function RangeFields({
  from,
  to,
  onChange,
}: {
  from: string;
  to: string;
  onChange: (range: { from: string; to: string }) => void;
}) {
  return (
    <div className="grid grid-cols-2 gap-3">
      <div className="space-y-1.5">
        <Label htmlFor="report-from">From</Label>
        <Input id="report-from" type="date" value={from} onChange={(e) => onChange({ from: e.target.value, to })} />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="report-to">To</Label>
        <Input id="report-to" type="date" value={to} onChange={(e) => onChange({ from, to: e.target.value })} />
      </div>
    </div>
  );
}

// ---------- Filters, built from the catalogue ----------

type Option = { id: string; label: string };

/** Pick several from a list, with a search box. */
function MultiPick({
  label,
  options,
  value,
  onChange,
  loading,
}: {
  label: string;
  options: Option[];
  value: string[];
  onChange: (ids: string[]) => void;
  loading?: boolean;
}) {
  const [query, setQuery] = useState("");
  const shown = options.filter((o) => o.label.toLowerCase().includes(query.trim().toLowerCase()));
  const summary = value.length
    ? value.length === 1
      ? (options.find((o) => o.id === value[0])?.label ?? "1 chosen")
      : `${value.length} chosen`
    : "All";
  return (
    <Popover>
      <PopoverTrigger render={<Button variant="outline" className="w-full justify-between font-normal" />}>
        <span className="truncate">{summary}</span>
        <RiArrowDownSLine className="text-muted-foreground" />
      </PopoverTrigger>
      <PopoverContent align="start" className="w-72 p-2">
        <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search" aria-label={`Search ${label}`} className="mb-2" />
        <div className="max-h-60 overflow-y-auto">
          {loading ? (
            <p className="p-2 text-sm text-muted-foreground">Loading…</p>
          ) : shown.length === 0 ? (
            <p className="p-2 text-sm text-muted-foreground">Nothing matches.</p>
          ) : (
            shown.map((o) => (
              <label key={o.id} className="flex cursor-pointer items-center gap-2 rounded px-1.5 py-1.5 text-sm hover:bg-muted">
                <Checkbox
                  checked={value.includes(o.id)}
                  onCheckedChange={(v: boolean) =>
                    onChange(v ? [...value, o.id] : value.filter((x) => x !== o.id))
                  }
                />
                <span className="truncate">{o.label}</span>
              </label>
            ))
          )}
        </div>
        {value.length ? (
          <Button size="sm" variant="ghost" className="mt-1 w-full" onClick={() => onChange([])}>
            Clear (all)
          </Button>
        ) : null}
      </PopoverContent>
    </Popover>
  );
}

function UserFilter(props: { label: string; value: string[]; onChange: (v: string[]) => void }) {
  const { data, isLoading } = useFirmDirectory();
  const options = (data?.data ?? []).map((u) => ({ id: u.id, label: personName(u) ?? u.email }));
  return <MultiPick {...props} options={options} loading={isLoading} />;
}

function CaseFilter(props: { label: string; value: string[]; onChange: (v: string[]) => void }) {
  const { data, isLoading } = useCases({ size: 200 });
  const options = (data?.data ?? []).map((c) => ({ id: c.id, label: `${c.caseNumber} · ${c.title}` }));
  return <MultiPick {...props} options={options} loading={isLoading} />;
}

function LookupFilter({
  id,
  list,
  value,
  onChange,
}: {
  id: string;
  list: string;
  value: string;
  onChange: (v: string) => void;
}) {
  const { data } = useQuery({
    queryKey: ["lookups", [list]],
    queryFn: () => lookupAPI.get([list]),
    staleTime: 60 * 60_000,
  });
  return (
    <NativeSelect id={id} className="w-full" value={value} onChange={(e) => onChange(e.target.value)}>
      <NativeSelectOption value="">All</NativeSelectOption>
      {(data?.[list] ?? []).map((o) => (
        <NativeSelectOption key={o.code} value={o.code}>
          {o.label}
        </NativeSelectOption>
      ))}
    </NativeSelect>
  );
}

const readable = (s: string) => s.replace(/_/g, " ").toLowerCase().replace(/^./, (c) => c.toUpperCase());

/** Empty values are left out, so the report uses everything. */
export function cleanConfig(config: ReportConfig): ReportConfig {
  return Object.fromEntries(
    Object.entries(config).filter(
      ([, v]) => v !== "" && v !== undefined && v !== null && !(Array.isArray(v) && v.length === 0),
    ),
  );
}

export function FilterFields({
  filters,
  config,
  onChange,
  disabled,
}: {
  filters: ReportFilter[];
  config: ReportConfig;
  onChange: (config: ReportConfig) => void;
  disabled?: boolean;
}) {
  if (!filters.length) return null;
  const set = (key: string, value: unknown) => onChange({ ...config, [key]: value });
  return (
    <fieldset disabled={disabled} className="grid gap-3 sm:grid-cols-2">
      {filters.map((f) => {
        const id = `report-filter-${f.key}`;
        const value = config[f.key];
        return (
          <div key={f.key} className="space-y-1.5">
            <Label htmlFor={id}>{f.label}</Label>
            {f.kind === "USER_LIST" ? (
              <UserFilter label={f.label} value={(value as string[]) ?? []} onChange={(v) => set(f.key, v)} />
            ) : f.kind === "CASE_LIST" ? (
              <CaseFilter label={f.label} value={(value as string[]) ?? []} onChange={(v) => set(f.key, v)} />
            ) : f.kind === "LOOKUP" && f.list ? (
              <LookupFilter id={id} list={f.list} value={(value as string) ?? ""} onChange={(v) => set(f.key, v)} />
            ) : f.kind === "CHOICE" ? (
              <NativeSelect id={id} className="w-full" value={(value as string) ?? ""} onChange={(e) => set(f.key, e.target.value)}>
                <NativeSelectOption value="">Default</NativeSelectOption>
                {(f.choices ?? []).map((c) => (
                  <NativeSelectOption key={c} value={c}>
                    {readable(c)}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
            ) : f.kind === "BOOLEAN" ? (
              <div className="pt-1">
                <Switch id={id} checked={!!value} onCheckedChange={(v: boolean) => set(f.key, v)} />
              </div>
            ) : (
              <Input
                id={id}
                type={f.kind === "NUMBER" ? "number" : "text"}
                value={(value as string | number | undefined) ?? ""}
                onChange={(e) => set(f.key, f.kind === "NUMBER" && e.target.value !== "" ? Number(e.target.value) : e.target.value)}
              />
            )}
          </div>
        );
      })}
    </fieldset>
  );
}

// ---------- The table ----------

function formatCell(col: ReportColumn, row: ReportRow, currencyKey: string | null, fallbackCurrency: string | null) {
  const v = row[col.key];
  if (v === null || v === undefined || v === "") return "—";
  switch (col.kind) {
    case "MONEY":
      return formatMoney(Number(v), (currencyKey ? (row[currencyKey] as string) : null) ?? fallbackCurrency);
    case "HOURS":
      return `${Number(v).toLocaleString("en-NG", { maximumFractionDigits: 2 })} h`;
    case "NUMBER":
      return Number(v).toLocaleString("en-NG", { maximumFractionDigits: 2 });
    case "PERCENT":
      return `${Number(v).toLocaleString("en-NG", { maximumFractionDigits: 1 })}%`;
    case "DATE":
      return formatCalendarDate(String(v));
    case "DATETIME":
      return formatDateTimeString(String(v));
    default:
      return String(v);
  }
}

const numeric = (k: ReportColumn["kind"]) => ["MONEY", "HOURS", "NUMBER", "PERCENT"].includes(k);

/** Text columns link to the case or person when the row carries their id. */
function cellLink(col: ReportColumn, row: ReportRow): string | null {
  if (typeof row.caseId === "string" && /case/i.test(col.key)) return `/cases/${row.caseId}`;
  return null;
}

export function ReportTable({
  data,
  currencyKey,
  onPage,
}: {
  data: ReportData;
  currencyKey: string | null;
  onPage?: (page: number) => void;
}) {
  const cols = data.columns;
  const totalsRows = data.totals ? [data.totals] : (data.totalsByCurrency ?? []);
  const firstText = cols.findIndex((c) => !numeric(c.kind));
  const page = data.page ?? 0;
  const size = data.size ?? data.rows.length;
  const pages = size ? Math.ceil(Math.min(data.totalRows, data.maxRows) / size) : 1;

  return (
    <div className="space-y-2">
      <div className="overflow-x-auto rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow>
              {cols.map((c) => (
                <TableHead key={c.key} className={cn(numeric(c.kind) && "text-right")}>
                  {c.label}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {data.rows.length === 0 ? (
              <TableRow>
                <TableCell colSpan={cols.length} className="py-8 text-center text-muted-foreground">
                  Nothing to show for this range.
                </TableCell>
              </TableRow>
            ) : (
              data.rows.map((row, i) => (
                <TableRow key={i}>
                  {cols.map((c) => {
                    const text = formatCell(c, row, currencyKey, data.currency);
                    const href = cellLink(c, row);
                    return (
                      <TableCell key={c.key} className={cn(numeric(c.kind) && "text-right font-plexmono text-[12.5px]")}>
                        {href ? (
                          <Link href={href} className="hover:underline">
                            {text}
                          </Link>
                        ) : (
                          text
                        )}
                      </TableCell>
                    );
                  })}
                </TableRow>
              ))
            )}
          </TableBody>
          {totalsRows.length && data.rows.length ? (
            <TableFooter>
              {totalsRows.map((t, i) => (
                <TableRow key={i} className="font-medium">
                  {cols.map((c, j) => (
                    <TableCell key={c.key} className={cn(numeric(c.kind) && "text-right font-plexmono text-[12.5px]")}>
                      {c.total
                        ? formatCell(c, t, currencyKey, data.currency)
                        : j === (firstText === -1 ? 0 : firstText)
                          ? totalsRows.length > 1 && currencyKey
                            ? `Total (${String(t[currencyKey] ?? "")})`
                            : "Total"
                          : ""}
                    </TableCell>
                  ))}
                </TableRow>
              ))}
            </TableFooter>
          ) : null}
        </Table>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
        <span>
          {data.totalRows.toLocaleString()} row{data.totalRows === 1 ? "" : "s"}
          {data.from || data.to
            ? ` · ${data.from ? formatCalendarDate(data.from) : "start"} to ${data.to ? formatCalendarDate(data.to) : "today"}`
            : " · as of now"}
          {data.truncated ? ` · only the first ${data.maxRows.toLocaleString()} rows are included` : ""}
        </span>
        {onPage && pages > 1 ? (
          <span className="flex items-center gap-2">
            <Button size="sm" variant="outline" disabled={page <= 0} onClick={() => onPage(page - 1)}>
              Previous
            </Button>
            Page {page + 1} of {pages}
            <Button size="sm" variant="outline" disabled={page + 1 >= pages} onClick={() => onPage(page + 1)}>
              Next
            </Button>
          </span>
        ) : null}
      </div>
    </div>
  );
}
