"use client";

import { useState } from "react";
import { toast } from "sonner";
import { AppButton } from "@/components/app-button";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ConfirmDialog } from "@/app/(dashboard)/billing/_components/invoice-dialogs";
import {
  useApiKeys,
  useGenerateApiKey,
  useRevokeApiKey,
  useRotateApiKey,
} from "@/hooks/features/use-settings";
import { useAuthStore } from "@/store/auth-store";
import type { ApiKey } from "@/types/settings";
import { formatWhen, Notice, SettingsSection } from "./settings-ui";

const ENVIRONMENTS = [
  { value: "STAGING", label: "Test" },
  { value: "PRODUCTION", label: "Live" },
];

/** The full key is returned once, on create or rotate; show it until the admin closes it. */
function NewKey({ value, onClose }: { value: string; onClose: () => void }) {
  return (
    <Notice tone="warn">
      <p className="font-medium">Copy this key now. It won&apos;t be shown again.</p>
      <p className="mt-1">
        It&apos;s the key and its secret together. Send it in the <span className="font-plexmono">X-API-Key</span> header.
      </p>
      <div className="mt-2 break-all rounded-[3px] bg-white/70 px-3 py-2 font-plexmono text-[13px]">
        {value}
      </div>
      <div className="mt-2 flex gap-2">
        <Button
          size="sm"
          variant="outline"
          onClick={async () => {
            await navigator.clipboard.writeText(value);
            toast.success("Key copied");
          }}
        >
          Copy key
        </Button>
        <Button size="sm" variant="ghost" onClick={onClose}>
          I&apos;ve saved it
        </Button>
      </div>
    </Notice>
  );
}

export function ApiKeysTab() {
  const orgId = useAuthStore((s) => s.user?.orgId) ?? null;
  const { data: keys, isLoading } = useApiKeys(orgId);
  const generate = useGenerateApiKey();
  const rotate = useRotateApiKey();
  const revoke = useRevokeApiKey();
  const [plain, setPlain] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [environment, setEnvironment] = useState("STAGING");
  const [days, setDays] = useState("");
  const [toRotate, setToRotate] = useState<ApiKey | null>(null);
  const [toRevoke, setToRevoke] = useState<ApiKey | null>(null);
  const [reason, setReason] = useState("");

  if (!orgId) return null;
  const active = (keys ?? []).filter((k) => k.status?.toUpperCase() === "ACTIVE");
  const inactive = (keys ?? []).filter((k) => k.status?.toUpperCase() !== "ACTIVE");

  const row = (k: ApiKey) => (
    <div key={k.id} className="flex items-center justify-between gap-3 px-4 py-3 text-[13px]">
      <div className="min-w-0">
        <p className="font-plexmono">
          {k.keyPrefix}…{k.keyLastFour}{" "}
          <span className="ml-1 rounded-full bg-secondary px-2 py-0.5 font-plexmono text-[10px] uppercase text-muted-foreground">
            {k.environment}
          </span>
          {k.status?.toUpperCase() !== "ACTIVE" ? (
            <span className="ml-1 font-plexmono text-[10px] uppercase text-lc-stamp">{k.status}</span>
          ) : null}
          {k.needsRotation && k.status?.toUpperCase() === "ACTIVE" ? (
            <span className="ml-1 rounded-full bg-amber-50 px-2 py-0.5 font-plexmono text-[10px] uppercase text-amber-800">
              Replace to use
            </span>
          ) : null}
        </p>
        <p className="text-xs text-muted-foreground">
          {k.secretLastFour ? `Secret …${k.secretLastFour} · ` : ""}
          Created {formatWhen(k.createdAt)} · last used {k.lastUsedAt ? formatWhen(k.lastUsedAt) : "never"}
          {k.expiresAt ? ` · expires ${formatWhen(k.expiresAt)}` : ""}
        </p>
      </div>
      {k.status?.toUpperCase() === "ACTIVE" ? (
        <div className="flex shrink-0 gap-1.5">
          <Button size="xs" variant="outline" onClick={() => setToRotate(k)}>
            Replace
          </Button>
          <Button size="xs" variant="outline" className="text-destructive hover:text-destructive" onClick={() => setToRevoke(k)}>
            Revoke
          </Button>
        </div>
      ) : null}
    </div>
  );

  return (
    <div>
      <SettingsSection
        title="API keys"
        description="For connecting other software to your firm's LegalConnect data. Treat a key like a password."
      >
        <div className="space-y-4">
          {plain ? <NewKey value={plain} onClose={() => setPlain(null)} /> : null}
          <Notice>Keys can&apos;t be limited to certain data yet, so only give them to systems you trust.</Notice>
          {active.some((k) => k.needsRotation) ? (
            <Notice tone="warn">
              Some older keys lost their secret and won&apos;t work until you replace them.
            </Notice>
          ) : null}
          {isLoading ? (
            <p className="text-sm text-muted-foreground">Loading…</p>
          ) : active.length ? (
            <div className="divide-y divide-border rounded-[3px] border border-border">{active.map(row)}</div>
          ) : (
            <p className="text-[13px] text-muted-foreground">No active keys.</p>
          )}
          <Button size="sm" onClick={() => setCreateOpen(true)}>
            Create key
          </Button>
          {inactive.length ? (
            <details className="text-[13px]">
              <summary className="cursor-pointer text-muted-foreground">
                Revoked and replaced keys ({inactive.length})
              </summary>
              <div className="mt-2 divide-y divide-border rounded-[3px] border border-border">
                {inactive.map(row)}
              </div>
            </details>
          ) : null}
        </div>
      </SettingsSection>

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Create an API key</DialogTitle>
            <DialogDescription>The key is shown once, right after it&apos;s created.</DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1">
              <Label>Environment</Label>
              <div className="flex gap-2">
                {ENVIRONMENTS.map((e) => (
                  <Button
                    key={e.value}
                    type="button"
                    size="sm"
                    variant={environment === e.value ? "default" : "outline"}
                    onClick={() => setEnvironment(e.value)}
                  >
                    {e.label}
                  </Button>
                ))}
              </div>
            </div>
            <div className="space-y-1">
              <Label htmlFor="key-days">Expires after (days, optional)</Label>
              <Input
                id="key-days"
                inputMode="numeric"
                value={days}
                onChange={(e) => setDays(e.target.value.replace(/\D/g, ""))}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <AppButton
              loading={generate.isPending}
              loadingText="Creating…"
              onClick={async () => {
                const r = await generate.mutateAsync({
                  orgId,
                  environment,
                  expirationDays: days ? Number(days) : undefined,
                });
                setPlain(r.plainKey);
                setCreateOpen(false);
                setDays("");
              }}
            >
              Create key
            </AppButton>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={toRotate !== null}
        onOpenChange={(o) => !o && setToRotate(null)}
        title="Replace this key?"
        description="You get a new key, and the old one stops working. Update the systems that use it."
        confirmLabel="Replace key"
        pendingLabel="Replacing…"
        isPending={rotate.isPending}
        onConfirm={async () => {
          if (!toRotate) return;
          const r = await rotate.mutateAsync({ orgId, id: toRotate.id });
          setPlain(r.plainKey);
        }}
      />
      <Dialog
        open={toRevoke !== null}
        onOpenChange={(o) => {
          if (!o) {
            setToRevoke(null);
            setReason("");
          }
        }}
      >
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Revoke this key?</DialogTitle>
            <DialogDescription>
              Anything using it stops working straight away. This can&apos;t be undone.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-1">
            <Label htmlFor="revoke-reason">Reason (kept in the audit log)</Label>
            <Input id="revoke-reason" value={reason} onChange={(e) => setReason(e.target.value)} />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setToRevoke(null)} disabled={revoke.isPending}>
              Back
            </Button>
            <AppButton
              className="bg-lc-stamp text-lc-paper hover:bg-lc-stamp-dark"
              loading={revoke.isPending}
              loadingText="Revoking…"
              disabled={!reason.trim()}
              onClick={async () => {
                if (!toRevoke) return;
                await revoke.mutateAsync({ orgId, id: toRevoke.id, reason: reason.trim() });
                toast.success("Key revoked");
                setToRevoke(null);
                setReason("");
              }}
            >
              Revoke
            </AppButton>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
