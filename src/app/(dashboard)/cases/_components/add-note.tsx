"use client";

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
import { FormTextarea } from "@/components/forms/form-textarea";
import { FormCheckbox } from "@/components/forms/form-checkbox";
import { AppButton } from "@/components/app-button";
import { useAddCaseNote } from "@/hooks/features/use-cases";

type Values = { content: string; isPrivate: boolean };

export function AddNoteModal({
  caseId,
  open,
  onOpenChange,
}: {
  caseId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const addNote = useAddCaseNote();
  const form = useForm<Values>({ defaultValues: { content: "", isPrivate: false } });

  const close = (next: boolean) => {
    if (!next) form.reset();
    onOpenChange(next);
  };

  const onSubmit = async ({ content, isPrivate }: Values) => {
    const text = content.trim();
    if (!text) {
      form.setError("content", { message: "Write the note first" });
      return;
    }
    await addNote.mutateAsync({ caseId, content: text, isPrivate });
    close(false);
  };

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Add note</DialogTitle>
          <DialogDescription>
            A private note is seen only by you and the case team.
          </DialogDescription>
        </DialogHeader>
        <FormProvider {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <FormTextarea name="content" label="Note" placeholder="Write a note" />
            <FormCheckbox name="isPrivate" label="Private to the case team" />
            <DialogFooter>
              <DialogClose type="button" render={<Button variant="outline" />}>
                Cancel
              </DialogClose>
              <AppButton type="submit" loading={addNote.isPending} loadingText="Saving…">
                Add note
              </AppButton>
            </DialogFooter>
          </form>
        </FormProvider>
      </DialogContent>
    </Dialog>
  );
}
