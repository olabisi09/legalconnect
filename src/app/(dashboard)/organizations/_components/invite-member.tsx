"use client";

import { useState } from "react";
import { FormProvider, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import z from "zod";
import { RiUserAddLine } from "@remixicon/react";

import { Button } from "@/components/ui/button";
import { AppButton } from "@/components/app-button";
import { FormInput } from "@/components/forms/form-input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

import { useInviteUser } from "@/hooks/features/use-team";
import { FormSelect } from "@/components/forms/form-select";
import { useRoles } from "@/hooks/features/use-settings";
import { normalizeApiError } from "@/lib/error";

const inviteSchema = z.object({
  email: z.email("Enter a valid email address"),
  firstName: z.string().min(1, "First name is required"),
  lastName: z.string().min(1, "Last name is required"),
  // Staff roles only (clients are invited from a case). The list comes from GET /admin/roles.
  role: z.string().min(1, "Select a role"),
});

type InviteValues = z.infer<typeof inviteSchema>;

export function InviteMemberDialog() {
  const [open, setOpen] = useState(false);
  const inviteUser = useInviteUser();
  const { data: roles } = useRoles(open);
  const roleOptions = (roles ?? [])
    .filter((r) => r.assignable)
    .map((r) => ({ value: r.role, label: r.label }));
  const [seatError, setSeatError] = useState<string | null>(null);

  const form = useForm<InviteValues>({
    defaultValues: { email: "", firstName: "", lastName: "", role: "" },
    resolver: zodResolver(inviteSchema),
  });
  const { handleSubmit, reset } = form;
  const chosenRole = useWatch({ control: form.control, name: "role" });
  const chosen = roles?.find((r) => r.role === chosenRole);

  const onSubmit = async (values: InviteValues) => {
    setSeatError(null);
    try {
      await inviteUser.mutateAsync(values);
    } catch (e) {
      const err = normalizeApiError(e);
      if (err.errorCode === "SEAT_LIMIT_REACHED") {
        setSeatError("Every seat on your plan is taken. Deactivate someone or ask LegalConnect for more seats.");
      }
      return;
    }
    reset();
    setOpen(false);
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) {
          reset();
        }
      }}
    >
      <DialogTrigger
        render={
          <Button
            size="sm"
            className="bg-primary text-primary-foreground hover:bg-lc-stamp-dark"
          >
            <RiUserAddLine className="mr-1.5 h-4 w-4" />
            Invite member
          </Button>
        }
      />

      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="font-newsreader text-xl font-medium">
            Invite a team member
          </DialogTitle>
          <DialogDescription>
            They&apos;ll get an email with a link to set their own password and
            sign in.
          </DialogDescription>
        </DialogHeader>

        <FormProvider {...form}>
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <FormInput
              id="email"
              name="email"
              type="email"
              className="w-full"
              placeholder="Email address"
              label="Email address"
              autoFocus
            />

            <div className="grid grid-cols-2 gap-3">
              <FormInput
                id="firstName"
                name="firstName"
                type="text"
                className="w-full"
                placeholder="First name"
                label="First name"
              />
              <FormInput
                id="lastName"
                name="lastName"
                type="text"
                className="w-full"
                placeholder="Last name"
                label="Last name"
              />
            </div>

            <FormSelect name="role" label="Role" placeholder="Choose a role" options={roleOptions} />
            {chosen ? (
              <p className="-mt-2 text-xs text-muted-foreground">{chosen.description}</p>
            ) : null}
            {seatError ? <p className="text-sm text-lc-stamp">{seatError}</p> : null}

            <DialogFooter className="pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setOpen(false)}
                disabled={inviteUser.isPending}
              >
                Cancel
              </Button>
              <AppButton
                type="submit"
                className="bg-primary text-primary-foreground hover:bg-lc-stamp-dark"
                loading={inviteUser.isPending}
                loadingText="Sending invite..."
              >
                Send invite
              </AppButton>
            </DialogFooter>
          </form>
        </FormProvider>
      </DialogContent>
    </Dialog>
  );
}
