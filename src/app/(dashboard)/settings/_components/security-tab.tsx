"use client";

import { useState } from "react";
import { FormProvider, useForm } from "react-hook-form";
import { toast } from "sonner";
import { AppButton } from "@/components/app-button";
import { Button } from "@/components/ui/button";
import { FormInput } from "@/components/forms/form-input";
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
import {
  useChangePassword,
  useMfaDisable,
  useMfaEnroll,
  useMfaStatus,
  useMfaVerify,
  useRegenerateBackupCodes,
  useSessions,
  useSignOutOthers,
  useSignOutSession,
} from "@/hooks/features/use-settings";
import { normalizeApiError } from "@/lib/error";
import type { MfaEnrollment } from "@/types/settings";
import { formatWhen, Notice, SettingsSection } from "./settings-ui";

// ---------------- Password ----------------

type PasswordValues = { currentPassword: string; newPassword: string; confirm: string };

function ChangePassword() {
  const change = useChangePassword();
  const [problems, setProblems] = useState<string[]>([]);
  const form = useForm<PasswordValues>({
    defaultValues: { currentPassword: "", newPassword: "", confirm: "" },
  });

  const onSubmit = async (v: PasswordValues) => {
    setProblems([]);
    if (!v.currentPassword) return form.setError("currentPassword", { message: "Required" });
    if (!v.newPassword) return form.setError("newPassword", { message: "Required" });
    if (v.newPassword !== v.confirm) {
      return form.setError("confirm", { message: "The two new passwords don't match" });
    }
    try {
      await change.mutateAsync({ currentPassword: v.currentPassword, newPassword: v.newPassword });
      form.reset();
      toast.success("Password changed. Your other devices have been signed out.");
    } catch (e) {
      const err = normalizeApiError(e);
      if (err.errorCode === "INVALID_CURRENT_PASSWORD") {
        form.setError("currentPassword", { message: "That isn't your current password" });
      } else if (err.errorCode === "PASSWORD_REUSED") {
        form.setError("newPassword", { message: "You've used this password before; choose a new one" });
      } else if (err.errorCode === "PASSWORD_POLICY_VIOLATION") {
        const messages = err.data?.messages;
        setProblems(Array.isArray(messages) ? messages.map(String) : [err.message]);
      } else {
        setProblems([err.message]);
      }
    }
  };

  return (
    <FormProvider {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="grid max-w-md gap-4">
        <FormInput name="currentPassword" label="Current password" type="password" autoComplete="current-password" />
        <FormInput name="newPassword" label="New password" type="password" autoComplete="new-password" />
        <FormInput name="confirm" label="New password again" type="password" autoComplete="new-password" />
        {problems.length ? (
          <Notice tone="bad">
            <p className="font-medium">The new password doesn&apos;t meet your firm&apos;s rules:</p>
            <ul className="mt-1 list-disc pl-5">
              {problems.map((p) => (
                <li key={p}>{p}</li>
              ))}
            </ul>
          </Notice>
        ) : null}
        <div>
          <AppButton type="submit" loading={change.isPending} loadingText="Changing…">
            Change password
          </AppButton>
        </div>
      </form>
    </FormProvider>
  );
}

// ---------------- Two-factor ----------------

function BackupCodeList({ codes }: { codes: string[] }) {
  return (
    <Notice tone="warn">
      <p className="font-medium">Save these backup codes now. They won&apos;t be shown again.</p>
      <p className="mt-1">Each one signs you in once if you lose your phone.</p>
      <div className="mt-3 grid grid-cols-2 gap-1.5 font-plexmono text-[13px] sm:grid-cols-5">
        {codes.map((c) => (
          <span key={c} className="rounded-[3px] bg-white/70 px-2 py-1 text-center">
            {c}
          </span>
        ))}
      </div>
      <Button
        type="button"
        size="sm"
        variant="outline"
        className="mt-3"
        onClick={async () => {
          await navigator.clipboard.writeText(codes.join("\n"));
          toast.success("Backup codes copied");
        }}
      >
        Copy codes
      </Button>
    </Notice>
  );
}

function CodeDialog({
  open,
  onOpenChange,
  title,
  description,
  withPassword,
  confirmLabel,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  title: string;
  description: string;
  withPassword?: boolean;
  confirmLabel: string;
  onConfirm: (values: { code: string; currentPassword: string }) => Promise<void>;
}) {
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const close = (o: boolean) => {
    if (!o) {
      setCode("");
      setPassword("");
      setError(null);
    }
    onOpenChange(o);
  };
  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          {withPassword ? (
            <div className="space-y-1">
              <Label htmlFor="mfa-password">Current password</Label>
              <Input
                id="mfa-password"
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>
          ) : null}
          <div className="space-y-1">
            <Label htmlFor="mfa-code">Code</Label>
            <Input
              id="mfa-code"
              inputMode="numeric"
              autoComplete="one-time-code"
              value={code}
              onChange={(e) => setCode(e.target.value.trim())}
            />
          </div>
          {error ? <p className="text-xs text-destructive">{error}</p> : null}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => close(false)} disabled={busy}>
            Cancel
          </Button>
          <AppButton
            loading={busy}
            loadingText="Checking…"
            disabled={!code || (withPassword && !password)}
            onClick={async () => {
              setBusy(true);
              setError(null);
              try {
                await onConfirm({ code, currentPassword: password });
                close(false);
              } catch (e) {
                const err = normalizeApiError(e);
                setError(
                  err.errorCode === "INVALID_CURRENT_PASSWORD"
                    ? "That isn't your current password."
                    : err.errorCode === "INVALID_MFA_CODE"
                      ? "That code didn't work. Check the time on your phone and try a fresh code."
                      : err.message,
                );
              } finally {
                setBusy(false);
              }
            }}
          >
            {confirmLabel}
          </AppButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function SetUpTwoFactor({ onDone }: { onDone: (codes: string[] | null) => void }) {
  const enroll = useMfaEnroll();
  const verify = useMfaVerify();
  const [enrollment, setEnrollment] = useState<MfaEnrollment | null>(null);
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);

  if (!enrollment) {
    return (
      <AppButton
        loading={enroll.isPending}
        loadingText="Starting…"
        onClick={async () => {
          try {
            setEnrollment(await enroll.mutateAsync(undefined));
          } catch (e) {
            toast.error(normalizeApiError(e).message);
          }
        }}
      >
        Turn on two-factor sign-in
      </AppButton>
    );
  }

  return (
    <div className="max-w-md space-y-4">
      <ol className="list-decimal space-y-2 pl-5 text-[13px]">
        <li>
          Open an authenticator app (Google Authenticator, Microsoft Authenticator, 1Password…).
        </li>
        <li>
          Add an account and enter this setup key:
          <div className="mt-1.5 break-all rounded-[3px] border border-border bg-secondary px-3 py-2 font-plexmono text-[13px] tracking-widest">
            {enrollment.secret}
          </div>
          <a href={enrollment.qrCodeUrl} className="mt-1 inline-block text-xs text-primary hover:underline">
            On this phone? Open it in your authenticator app
          </a>
        </li>
        <li>Enter the 6-digit code the app shows.</li>
      </ol>
      <div className="flex items-end gap-2">
        <div className="flex-1 space-y-1">
          <Label htmlFor="mfa-setup-code">Code</Label>
          <Input
            id="mfa-setup-code"
            inputMode="numeric"
            autoComplete="one-time-code"
            value={code}
            onChange={(e) => setCode(e.target.value.trim())}
          />
        </div>
        <AppButton
          loading={verify.isPending}
          loadingText="Checking…"
          disabled={!code}
          onClick={async () => {
            setError(null);
            try {
              const result = await verify.mutateAsync(code);
              onDone(result.backupCodes ?? null);
              toast.success("Two-factor sign-in is on");
            } catch (e) {
              const err = normalizeApiError(e);
              setError(
                err.errorCode === "INVALID_MFA_CODE" || err.status === 400
                  ? "That code didn't work. Try the newest code from the app."
                  : err.message,
              );
            }
          }}
        >
          Confirm
        </AppButton>
      </div>
      {error ? <p className="text-xs text-destructive">{error}</p> : null}
      <Button variant="ghost" size="sm" onClick={() => setEnrollment(null)}>
        Cancel
      </Button>
    </div>
  );
}

function TwoFactor() {
  const { data: status, isLoading } = useMfaStatus();
  const disable = useMfaDisable();
  const regenerate = useRegenerateBackupCodes();
  const [freshCodes, setFreshCodes] = useState<string[] | null>(null);
  const [dialog, setDialog] = useState<"disable" | "codes" | null>(null);

  if (isLoading || !status) return <p className="text-sm text-muted-foreground">Loading…</p>;

  return (
    <div className="space-y-4">
      {freshCodes?.length ? <BackupCodeList codes={freshCodes} /> : null}

      {status.enabled ? (
        <>
          <Notice tone="good">
            <p className="font-medium">Two-factor sign-in is on</p>
            <p className="mt-0.5">
              Since {formatWhen(status.enrolledAt)}. You&apos;ll be asked for a code from your
              authenticator app when you sign in.
            </p>
            {status.backupCodesAllowed ? (
              <p className="mt-0.5">Backup codes left: {status.backupCodesLeft}</p>
            ) : null}
          </Notice>
          <div className="flex flex-wrap gap-2">
            {status.backupCodesAllowed ? (
              <Button variant="outline" size="sm" onClick={() => setDialog("codes")}>
                New backup codes
              </Button>
            ) : null}
            {status.requiredByFirm ? (
              <p className="text-xs text-muted-foreground">
                Your firm requires two-factor sign-in, so it can&apos;t be turned off.
              </p>
            ) : (
              <Button variant="outline" size="sm" onClick={() => setDialog("disable")}>
                Turn off
              </Button>
            )}
          </div>
        </>
      ) : (
        <>
          <p className="text-[13px] text-muted-foreground">
            Adds a code from your phone to your password, so a stolen password alone can&apos;t get
            into your account.
          </p>
          <SetUpTwoFactor onDone={setFreshCodes} />
        </>
      )}

      <CodeDialog
        open={dialog === "disable"}
        onOpenChange={(o) => !o && setDialog(null)}
        title="Turn off two-factor sign-in?"
        description="Enter your password and a code from your authenticator app (or a backup code)."
        withPassword
        confirmLabel="Turn off"
        onConfirm={async (v) => {
          await disable.mutateAsync(v);
          setFreshCodes(null);
          toast.success("Two-factor sign-in is off");
        }}
      />
      <CodeDialog
        open={dialog === "codes"}
        onOpenChange={(o) => !o && setDialog(null)}
        title="Get new backup codes"
        description="Your old codes stop working. Enter a code from your authenticator app (not a backup code)."
        confirmLabel="Get new codes"
        onConfirm={async ({ code }) => {
          const result = await regenerate.mutateAsync(code);
          setFreshCodes(result.codes ?? null);
        }}
      />
    </div>
  );
}

// ---------------- Sessions ----------------

function Sessions() {
  const { data: sessions, isLoading } = useSessions();
  const signOut = useSignOutSession();
  const signOutOthers = useSignOutOthers();
  const others = (sessions ?? []).filter((s) => !s.current);

  if (isLoading) return <p className="text-sm text-muted-foreground">Loading…</p>;

  return (
    <div className="space-y-3">
      <div className="divide-y divide-border rounded-[3px] border border-border">
        {(sessions ?? []).map((s) => (
          <div key={s.id} className="flex items-center justify-between gap-3 px-4 py-3 text-[13px]">
            <div className="min-w-0">
              <p className="font-medium">
                {s.device || [s.browser, s.operatingSystem].filter(Boolean).join(" on ") || "Unknown device"}
                {s.current ? (
                  <span className="ml-2 rounded-full bg-lc-ledger-pale px-2 py-0.5 font-plexmono text-[10px] uppercase text-lc-ledger">
                    This device
                  </span>
                ) : null}
              </p>
              <p className="text-xs text-muted-foreground">
                {[s.location, s.ipAddress].filter(Boolean).join(" · ")} · signed in {formatWhen(s.signedInAt)} · last active{" "}
                {formatWhen(s.lastActiveAt)}
              </p>
            </div>
            {!s.current ? (
              <Button
                variant="outline"
                size="xs"
                disabled={signOut.isPending}
                onClick={async () => {
                  await signOut.mutateAsync(s.id);
                  toast.success("Signed out that device");
                }}
              >
                Sign out
              </Button>
            ) : null}
          </div>
        ))}
      </div>
      {others.length ? (
        <AppButton
          variant="outline"
          size="sm"
          loading={signOutOthers.isPending}
          loadingText="Signing out…"
          onClick={async () => {
            const r = await signOutOthers.mutateAsync(undefined);
            toast.success(`Signed out ${r.signedOut} other ${r.signedOut === 1 ? "device" : "devices"}`);
          }}
        >
          Sign out all other devices
        </AppButton>
      ) : null}
      <p className="text-xs text-muted-foreground">Devices signed in before 9 December 2026 aren&apos;t listed.</p>
    </div>
  );
}

export function SecurityTab() {
  return (
    <div>
      <SettingsSection
        title="Password"
        description="Changing it signs you out on your other devices; this one stays signed in."
      >
        <ChangePassword />
      </SettingsSection>
      <SettingsSection title="Two-factor sign-in" description="A code from your phone each time you sign in.">
        <TwoFactor />
      </SettingsSection>
      <SettingsSection title="Where you're signed in" description="Sign out any device you don't recognise.">
        <Sessions />
      </SettingsSection>
    </div>
  );
}
