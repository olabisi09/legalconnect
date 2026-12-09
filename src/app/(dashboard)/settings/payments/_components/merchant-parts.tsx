"use client";

import { RiDownloadLine } from "@remixicon/react";
import { Button } from "@/components/ui/button";
import { formatDateString } from "@/lib/formatter";
import type { KycDocument, Merchant, MerchantStatus } from "@/types/merchant";

/** Shared by the firm's Payments setup page and the platform's review screens. */

const STATUS_TONE: Record<MerchantStatus, string> = {
  PENDING: "bg-secondary text-muted-foreground",
  UNDER_REVIEW: "bg-secondary text-muted-foreground",
  KYC_REQUIRED: "bg-amber-50 text-amber-800",
  REJECTED: "bg-lc-stamp/12 text-lc-stamp",
  APPROVED: "bg-blue-50 text-blue-800",
  SANDBOX: "bg-lc-ledger-pale text-lc-ledger",
  PRODUCTION: "bg-lc-ledger-pale text-lc-ledger",
};

export function MerchantStatusBadge({
  status,
  label,
}: {
  status: MerchantStatus;
  label?: string | null;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 font-plexmono text-[10px] uppercase tracking-wide ${STATUS_TONE[status] ?? STATUS_TONE.PENDING}`}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-current" />
      {label || status.replaceAll("_", " ")}
    </span>
  );
}

export function fileSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function DocumentRow({
  doc,
  onDownload,
  downloading,
  extra,
}: {
  doc: KycDocument;
  onDownload: () => void;
  downloading?: boolean;
  extra?: React.ReactNode;
}) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-[3px] border border-border px-3 py-2 text-[13px]">
      <div className="min-w-0">
        <p className="truncate font-medium">{doc.fileName}</p>
        <p className="text-xs text-muted-foreground">
          {doc.documentTypeLabel} · {fileSize(doc.sizeBytes)} · uploaded{" "}
          {formatDateString(doc.uploadedAt)}
        </p>
      </div>
      <div className="flex shrink-0 gap-1.5">
        <Button
          type="button"
          variant="outline"
          size="xs"
          onClick={onDownload}
          disabled={downloading}
        >
          <RiDownloadLine />
          Download
        </Button>
        {extra}
      </div>
    </div>
  );
}

export function Detail({ label, value }: { label: string; value?: React.ReactNode }) {
  return (
    <div>
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 text-[13px]">{value || "—"}</dd>
    </div>
  );
}

export function addressOf(m: Merchant) {
  return [
    m.businessAddressLine1,
    m.businessAddressLine2,
    m.businessCity,
    m.businessState,
    m.businessPostalCode,
    m.businessCountry,
  ]
    .filter(Boolean)
    .join(", ");
}

export function accountOf(a: {
  settlementBankName: string | null;
  settlementAccountNumber: string | null;
  settlementAccountName: string | null;
}) {
  if (!a.settlementAccountNumber) return null;
  return `${a.settlementAccountName ?? "—"} · ${a.settlementBankName ?? "—"} · ${a.settlementAccountNumber}`;
}
