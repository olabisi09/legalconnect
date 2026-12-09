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
import { useCancelEmailChange, useRequestEmailChange } from "@/hooks/features/use-settings";
import { normalizeApiError } from "@/lib/error";
import type { MyProfile } from "@/types/settings";

/**
 * The email changes only once the person opens the link sent to the new address; until then the
 * profile shows pendingEmail and the old address keeps working.
 */
export function EmailField({ profile }: { profile: MyProfile }) {
  const request = useRequestEmailChange();
  const cancel = useCancelEmailChange();
  const [open, setOpen] = useState(false);
  const [newEmail, setNewEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);

  const close = (o: boolean) => {
    if (!o) {
      setNewEmail("");
      setPassword("");
      setError(null);
    }
    setOpen(o);
  };

  return (
    <div className="space-y-1">
      <Label htmlFor="email">Email</Label>
      <div className="flex gap-2">
        <Input id="email" value={profile.email} readOnly className="opacity-80" />
        {!profile.pendingEmail ? (
          <Button type="button" variant="outline" size="sm" className="h-auto" onClick={() => setOpen(true)}>
            Change
          </Button>
        ) : null}
      </div>
      {profile.pendingEmail ? (
        <p className="text-xs text-muted-foreground">
          Waiting for you to confirm <span className="font-medium text-foreground">{profile.pendingEmail}</span>:
          open the link we sent there.{" "}
          <button
            type="button"
            className="text-primary hover:underline"
            disabled={cancel.isPending}
            onClick={async () => {
              await cancel.mutateAsync(undefined);
              toast.success("Email change cancelled");
            }}
          >
            Cancel the change
          </button>
        </p>
      ) : null}

      <Dialog open={open} onOpenChange={close}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Change your email</DialogTitle>
            <DialogDescription>
              We&apos;ll send a link to the new address. Your email changes once you open it; until
              then, sign in with {profile.email}.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1">
              <Label htmlFor="new-email">New email</Label>
              <Input
                id="new-email"
                type="email"
                name="new-email"
                // Not "email": browsers fill in the current address, which is the one being replaced.
                autoComplete="off"
                value={newEmail}
                onChange={(e) => setNewEmail(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="email-password">Current password</Label>
              {/* Password managers fill the field just before a password with the saved username.
                  Give them this hidden one, so the new-email box stays empty. */}
              <input
                type="text"
                name="username"
                autoComplete="username"
                value={profile.email}
                readOnly
                tabIndex={-1}
                aria-hidden="true"
                className="sr-only"
              />
              <Input
                id="email-password"
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>
            {error ? <p className="text-xs text-destructive">{error}</p> : null}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => close(false)} disabled={request.isPending}>
              Cancel
            </Button>
            <AppButton
              loading={request.isPending}
              loadingText="Sending…"
              disabled={!newEmail.trim() || !password}
              onClick={async () => {
                setError(null);
                if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(newEmail.trim())) {
                  setError("Enter a valid email address.");
                  return;
                }
                if (newEmail.trim().toLowerCase() === profile.email.toLowerCase()) {
                  setError("That's already your email.");
                  return;
                }
                try {
                  await request.mutateAsync({ newEmail: newEmail.trim(), currentPassword: password });
                  toast.success(`Check ${newEmail.trim()} for the confirmation link`);
                  close(false);
                } catch (e) {
                  const err = normalizeApiError(e);
                  setError(
                    err.errorCode === "INVALID_CURRENT_PASSWORD"
                      ? "That isn't your current password."
                      : err.errorCode === "EMAIL_ALREADY_EXISTS"
                        ? "That email is already used by another account."
                        : err.message,
                  );
                }
              }}
            >
              Send link
            </AppButton>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
