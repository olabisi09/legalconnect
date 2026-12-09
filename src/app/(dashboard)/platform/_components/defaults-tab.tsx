"use client";

import { useState } from "react";
import { toast } from "sonner";
import { AppButton } from "@/components/app-button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { usePlatformSettings, useUpdatePlatformSettings } from "@/hooks/features/use-settings";
import { useAuthStore } from "@/store/auth-store";
import type { PlatformSettings } from "@/types/settings";

export function DefaultsTab() {
  const { data, dataUpdatedAt } = usePlatformSettings();
  if (!data) return <p className="text-sm text-muted-foreground">Loading…</p>;
  return <DefaultsEditor key={dataUpdatedAt} saved={data} />;
}

function DefaultsEditor({ saved }: { saved: PlatformSettings }) {
  const isAdmin = useAuthStore((s) => s.user?.platformRole === "PLATFORM_ADMIN");
  const update = useUpdatePlatformSettings();
  const [attempts, setAttempts] = useState(String(saved.lockoutMaxAttempts));
  const [minutes, setMinutes] = useState(String(saved.lockoutMinutes));
  const [backupCodes, setBackupCodes] = useState(saved.backupCodesAllowedByDefault);
  const [requireMfa, setRequireMfa] = useState(saved.newFirmsRequireMfa);

  const a = Number(attempts);
  const m = Number(minutes);
  const invalid = !(a >= 3 && a <= 50) || !(m >= 1 && m <= 1440);

  return (
    <div className="max-w-xl space-y-6">
      <p className="text-[13px] text-muted-foreground">
        Defaults for every firm. A firm&apos;s own password policy or security settings override them.
        {isAdmin ? "" : " Only platform admins can change these."}
      </p>

      <fieldset disabled={!isAdmin} className="space-y-6">
        <div>
          <p className="text-[13px] font-medium">Sign-in lockout</p>
          <div className="mt-2 grid gap-4 sm:grid-cols-2">
            <div className="space-y-1">
              <Label htmlFor="pd-attempts">Lock after failed sign-ins (3–50)</Label>
              <Input id="pd-attempts" inputMode="numeric" value={attempts} onChange={(e) => setAttempts(e.target.value.replace(/\D/g, ""))} />
            </div>
            <div className="space-y-1">
              <Label htmlFor="pd-minutes">Lock for, in minutes (1–1440)</Label>
              <Input id="pd-minutes" inputMode="numeric" value={minutes} onChange={(e) => setMinutes(e.target.value.replace(/\D/g, ""))} />
            </div>
          </div>
        </div>

        <div className="divide-y divide-border rounded-[3px] border border-border">
          <div className="flex items-start justify-between gap-4 px-4 py-3">
            <div>
              <p className="text-[13px] font-medium">Backup codes allowed by default</p>
              <p className="text-xs text-muted-foreground">For firms that haven&apos;t chosen.</p>
            </div>
            <Switch checked={backupCodes} onCheckedChange={(v: boolean) => setBackupCodes(v)} aria-label="Backup codes allowed by default" />
          </div>
          <div className="flex items-start justify-between gap-4 px-4 py-3">
            <div>
              <p className="text-[13px] font-medium">New firms require two-factor sign-in</p>
              <p className="text-xs text-muted-foreground">Applies to firms created from now on.</p>
            </div>
            <Switch checked={requireMfa} onCheckedChange={(v: boolean) => setRequireMfa(v)} aria-label="New firms require two-factor sign-in" />
          </div>
        </div>

        {isAdmin ? (
          <AppButton
            loading={update.isPending}
            loadingText="Saving…"
            disabled={invalid}
            onClick={async () => {
              await update.mutateAsync({
                lockoutMaxAttempts: a,
                lockoutMinutes: m,
                backupCodesAllowedByDefault: backupCodes,
                newFirmsRequireMfa: requireMfa,
              });
              toast.success("Platform defaults saved");
            }}
          >
            Save defaults
          </AppButton>
        ) : null}
      </fieldset>

      {saved.updatedAt ? (
        <p className="text-xs text-muted-foreground">
          Last changed {new Date(saved.updatedAt).toLocaleString("en-GB")}.
        </p>
      ) : null}
    </div>
  );
}
