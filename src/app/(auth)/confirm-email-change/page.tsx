"use client";

import Link from "next/link";
import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { RiCheckboxCircleLine, RiErrorWarningLine } from "@remixicon/react";
import { AppButton } from "@/components/app-button";
import { AuthForm } from "@/components/auth-form";
import { accountAPI } from "@/lib/api";
import { normalizeApiError } from "@/lib/error";

export default function ConfirmEmailChange() {
  return (
    <Suspense fallback={null}>
      <Confirm />
    </Suspense>
  );
}

type State = { kind: "idle" } | { kind: "done" } | { kind: "failed"; message: string };

/**
 * Opened from the link sent to the new address. It confirms on a click rather than on load, so a
 * mail scanner that opens links can't use the one-time token up.
 */
function Confirm() {
  const token = useSearchParams().get("token");
  const [state, setState] = useState<State>({ kind: "idle" });
  const [busy, setBusy] = useState(false);

  if (!token) {
    return (
      <AuthForm title="Link not complete" subtitle="Open the link from the email again, or copy all of it.">
        <Link href="/login" className="text-sm text-primary hover:underline">
          Go to sign in
        </Link>
      </AuthForm>
    );
  }

  if (state.kind === "done") {
    return (
      <AuthForm title="Email changed" subtitle="Use your new email address to sign in from now on.">
        <div className="flex items-center gap-2 text-sm text-lc-ledger">
          <RiCheckboxCircleLine className="size-5" />
          Your email address is updated.
        </div>
        <Link href="/settings" className="mt-6 inline-block text-sm text-primary hover:underline">
          Go to your settings
        </Link>
      </AuthForm>
    );
  }

  return (
    <AuthForm title="Confirm your new email" subtitle="This finishes changing the email on your LegalConnect account.">
      {state.kind === "failed" ? (
        <div className="mb-5 flex items-start gap-2 text-sm text-lc-stamp">
          <RiErrorWarningLine className="mt-0.5 size-5 shrink-0" />
          <span>{state.message}</span>
        </div>
      ) : null}
      <AppButton
        type="button"
        className="w-full bg-lc-stamp text-lc-paper hover:bg-lc-stamp-dark"
        loading={busy}
        loadingText="Confirming…"
        onClick={async () => {
          setBusy(true);
          try {
            await accountAPI.confirmEmailChange(token);
            setState({ kind: "done" });
          } catch (e) {
            const err = normalizeApiError(e);
            setState({
              kind: "failed",
              message:
                err.status === 409
                  ? "Another account now uses that address, so it can't be moved to yours."
                  : "This link has expired or was already used. Start the change again from your settings.",
            });
          } finally {
            setBusy(false);
          }
        }}
      >
        Confirm new email
      </AppButton>
    </AuthForm>
  );
}
