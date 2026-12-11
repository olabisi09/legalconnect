"use client";

import { useState } from "react";
import { RiAttachment2, RiCloseLine, RiFileLine } from "@remixicon/react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { CasePicker } from "@/app/(dashboard)/hearings/_components/case-picker";
import { useDocuments } from "@/hooks/features/use-documents";
import { formatBytes } from "@/lib/formatter";

export type PickedDocument = { id: string; name: string };

/** Our own cap, to keep messages readable. */
export const MAX_ATTACHMENTS = 10;

/**
 * Attach documents to a team or direct chat message. There's no firm-wide document search,
 * so you choose a case and tick its documents; you can switch cases and keep what you ticked.
 */
export function AttachmentPicker({
  value,
  onChange,
  disabled,
}: {
  value: PickedDocument[];
  onChange: (docs: PickedDocument[]) => void;
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button
        type="button"
        size="sm"
        variant="ghost"
        disabled={disabled}
        onClick={() => setOpen(true)}
      >
        <RiAttachment2 />
        Attach documents
      </Button>
      <PickerDialog
        key={open ? "open" : "closed"}
        open={open}
        onOpenChange={setOpen}
        initial={value}
        onDone={onChange}
      />
    </>
  );
}

/** The ticked documents under the message box, each removable. */
export function PickedDocuments({
  value,
  onChange,
}: {
  value: PickedDocument[];
  onChange: (docs: PickedDocument[]) => void;
}) {
  if (!value.length) return null;
  return (
    <div className="flex flex-wrap gap-1.5">
      {value.map((d) => (
        <span
          key={d.id}
          className="inline-flex items-center gap-1 rounded border px-2 py-0.5 text-xs"
        >
          <RiFileLine className="size-3.5" />
          {d.name}
          <button
            type="button"
            aria-label={`Remove ${d.name}`}
            onClick={() => onChange(value.filter((x) => x.id !== d.id))}
          >
            <RiCloseLine className="size-3.5" />
          </button>
        </span>
      ))}
    </div>
  );
}

function PickerDialog({
  open,
  onOpenChange,
  initial,
  onDone,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initial: PickedDocument[];
  onDone: (docs: PickedDocument[]) => void;
}) {
  const [caseId, setCaseId] = useState("");
  const [picked, setPicked] = useState<PickedDocument[]>(initial);
  const { data, isLoading } = useDocuments(caseId);
  const documents = data?.content ?? [];
  const full = picked.length >= MAX_ATTACHMENTS;

  const toggle = (doc: PickedDocument, on: boolean) =>
    setPicked((list) =>
      on
        ? list.some((x) => x.id === doc.id) || list.length >= MAX_ATTACHMENTS
          ? list
          : [...list, doc]
        : list.filter((x) => x.id !== doc.id),
    );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Attach documents</DialogTitle>
          <DialogDescription>
            Choose a case, then tick its documents. People in the chat only see
            the ones they can open themselves.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3">
          <div className="space-y-1.5">
            <Label>Case</Label>
            <CasePicker
              value={caseId}
              onChange={setCaseId}
              placeholder="Choose a case"
            />
          </div>

          {caseId ? (
            <div className="max-h-64 overflow-y-auto rounded-md border">
              {isLoading ? (
                <p className="p-3 text-sm text-muted-foreground">Loading documents…</p>
              ) : documents.length === 0 ? (
                <p className="p-3 text-sm text-muted-foreground">
                  No documents on this case.
                </p>
              ) : (
                documents.map((d) => {
                  const checked = picked.some((x) => x.id === d.id);
                  return (
                    <label
                      key={d.id}
                      className="flex cursor-pointer items-center gap-2 border-b px-3 py-2 text-sm last:border-0 hover:bg-muted"
                    >
                      <Checkbox
                        checked={checked}
                        disabled={full && !checked}
                        onCheckedChange={(v: boolean) =>
                          toggle({ id: d.id, name: d.fileName }, v)
                        }
                      />
                      <span className="min-w-0 flex-1 truncate">{d.fileName}</span>
                      <span className="shrink-0 font-plexmono text-[10.5px] text-muted-foreground">
                        {formatBytes(d.fileSize)}
                      </span>
                    </label>
                  );
                })
              )}
            </div>
          ) : null}

          <p className="text-xs text-muted-foreground">
            {picked.length
              ? `${picked.length} of ${MAX_ATTACHMENTS} chosen.`
              : `Up to ${MAX_ATTACHMENTS} documents a message.`}
          </p>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            onClick={() => {
              onDone(picked);
              onOpenChange(false);
            }}
          >
            Done
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
