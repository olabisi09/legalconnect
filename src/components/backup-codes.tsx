"use client";

import { toast } from "sonner";
import { Button } from "@/components/ui/button";

/**
 * One-time backup codes, returned only when two-factor is confirmed or the codes are renewed,
 * and only if the firm allows them. They can't be fetched again, so the person must save them now.
 */
export function BackupCodeList({ codes }: { codes: string[] }) {
  return (
    <div className="rounded-[3px] border border-amber-200 bg-amber-50 px-4 py-3 text-[13px] text-amber-900">
      <p className="font-medium">Save these backup codes now. They won&apos;t be shown again.</p>
      <p className="mt-1">Each one signs you in once if you lose your phone.</p>
      <div className="mt-3 grid grid-cols-2 gap-1.5 font-plexmono text-[13px] sm:grid-cols-5">
        {codes.map((c) => (
          <span key={c} className="rounded-[3px] bg-white/70 px-2 py-1 text-center">
            {c}
          </span>
        ))}
      </div>
      <div className="mt-3 flex gap-2">
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={async () => {
            await navigator.clipboard.writeText(codes.join("\n"));
            toast.success("Backup codes copied");
          }}
        >
          Copy codes
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => {
            const url = URL.createObjectURL(
              new Blob([`LegalConnect backup codes\n\n${codes.join("\n")}\n`], { type: "text/plain" }),
            );
            const a = document.createElement("a");
            a.href = url;
            a.download = "legalconnect-backup-codes.txt";
            a.click();
            URL.revokeObjectURL(url);
          }}
        >
          Download
        </Button>
      </div>
    </div>
  );
}
