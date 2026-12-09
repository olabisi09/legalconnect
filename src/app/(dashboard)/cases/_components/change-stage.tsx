"use client";

import { useState } from "react";
import { FormProvider, useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { FormSelect } from "@/components/forms/form-select";
import { FormTextarea } from "@/components/forms/form-textarea";
import { AppButton } from "@/components/app-button";
import {
  useOverrideStage,
  useTransitionCase,
} from "@/hooks/features/use-cases";
import { CASE_STAGES, CaseStage, NextStage } from "@/types/case";

export type StageMode = "move" | "close" | "reopen";

export function stageLabel(stage: string | null | undefined) {
  if (!stage) return "—";
  const s = stage.replace(/_/g, " ").toLowerCase();
  return s.charAt(0).toUpperCase() + s.slice(1);
}

const COPY: Record<StageMode, { title: string; description: string; submit: string }> = {
  move: {
    title: "Move to the next stage",
    description: "Only the moves this kind of case allows from its current stage are listed.",
    submit: "Move case",
  },
  close: {
    title: "Close case",
    description: "Closing ends work on the case. It can be reopened later.",
    submit: "Close case",
  },
  reopen: {
    title: "Reopen case",
    description: "The case goes back to active work.",
    submit: "Reopen case",
  },
};

type Values = { stage: string; reason: string };

/**
 * Stage moves come from the case's nextStages, so the backend accepts every option shown.
 * Close and reopen are the moves to CLOSED and REOPENED. People who may override get a
 * second mode that sets any stage; it is recorded as an override and always needs a reason.
 */
export function ChangeStageModal({
  caseId,
  currentStage,
  nextStages,
  mode,
  canOverride,
  open,
  onOpenChange,
}: {
  caseId: string;
  currentStage: string;
  nextStages: NextStage[];
  mode: StageMode;
  canOverride: boolean;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const transition = useTransitionCase();
  const override = useOverrideStage();
  const [overriding, setOverriding] = useState(false);
  const fixed: CaseStage | null =
    mode === "close" ? "CLOSED" : mode === "reopen" ? "REOPENED" : null;

  const form = useForm<Values>({ defaultValues: { stage: fixed ?? "", reason: "" } });

  const moves = nextStages.filter(
    (s) => s.stage !== "CLOSED" && s.stage !== "REOPENED",
  );
  const options = (
    overriding
      ? CASE_STAGES.filter((s) => s !== currentStage)
      : moves.map((s) => s.stage)
  ).map((s) => ({ value: s, label: stageLabel(s) }));

  const reset = (next: boolean) => {
    if (!next) {
      form.reset({ stage: fixed ?? "", reason: "" });
      setOverriding(false);
    }
    onOpenChange(next);
  };

  const onSubmit = async ({ stage, reason }: Values) => {
    const newStage = (fixed ?? stage) as CaseStage;
    if (!newStage) {
      form.setError("stage", { message: "Choose a stage" });
      return;
    }
    const needsReason =
      overriding || nextStages.find((s) => s.stage === newStage)?.requiresReason;
    const text = reason.trim();
    if (needsReason && !text) {
      form.setError("reason", { message: "A reason is required for this move" });
      return;
    }
    if (overriding) {
      await override.mutateAsync({ caseId, newStage, reason: text });
    } else {
      await transition.mutateAsync({ caseId, newStage, reason: text || undefined });
    }
    reset(false);
  };

  const copy = overriding
    ? {
        title: "Set any stage",
        description:
          "Skips the usual order. It is recorded as an override in the case history.",
        submit: "Set stage",
      }
    : COPY[mode];

  return (
    <Dialog open={open} onOpenChange={reset}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{copy.title}</DialogTitle>
          <DialogDescription>{copy.description}</DialogDescription>
        </DialogHeader>

        <FormProvider {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <div className="rounded-lg border bg-muted/30 px-4 py-3 text-sm">
              <span className="text-muted-foreground">Current stage: </span>
              <span className="font-medium">{stageLabel(currentStage)}</span>
            </div>

            {fixed ? null : (
              <FormSelect
                name="stage"
                label="New stage"
                placeholder="Choose a stage"
                options={options}
              />
            )}

            {mode === "move" && canOverride ? (
              <button
                type="button"
                className="text-xs text-primary hover:underline"
                onClick={() => {
                  form.setValue("stage", "");
                  setOverriding((v) => !v);
                }}
              >
                {overriding ? "Back to the usual next stages" : "Set any stage instead (override)"}
              </button>
            ) : null}

            <FormTextarea
              name="reason"
              label="Reason"
              placeholder="Why the case is moving"
            />

            <DialogFooter>
              <DialogClose type="button" render={<Button variant="outline" />}>
                Cancel
              </DialogClose>
              <AppButton
                type="submit"
                loading={transition.isPending || override.isPending}
                loadingText="Saving…"
              >
                {copy.submit}
              </AppButton>
            </DialogFooter>
          </form>
        </FormProvider>
      </DialogContent>
    </Dialog>
  );
}
