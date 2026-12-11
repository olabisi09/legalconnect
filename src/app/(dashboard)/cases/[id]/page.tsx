"use client";

import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { useCaseDetails, useDeleteCase } from "@/hooks/features/use-cases";
import { formatDateString, formatDateTimeString } from "@/lib/formatter";
import { capitalize } from "@/lib/utils";
import { CaseAction, CaseDetail, Note } from "@/types/case";
import Link from "next/link";
import {
  RiAddLine,
  RiArrowLeftLine,
  RiBriefcaseLine,
  RiCalendarCheckLine,
  RiCalendarLine,
  RiDeleteBinLine,
  RiArrowGoBackLine,
  RiCheckboxCircleLine,
  RiEditLine,
  RiExchangeLine,
  RiLockLine,
  RiMapPinLine,
  RiShieldCheckLine,
  RiUserLine,
} from "@remixicon/react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import {
  ChangeStageModal,
  StageMode,
  stageLabel,
} from "@/app/(dashboard)/cases/_components/change-stage";
import { AddNoteModal } from "@/app/(dashboard)/cases/_components/add-note";
import { ConfirmDialog } from "@/app/(dashboard)/billing/_components/invoice-dialogs";
import { EditCaseModal } from "@/app/(dashboard)/cases/_components/edit-case";
import {
  ApplyLegalHoldModal,
  RemoveLegalHoldModal,
} from "@/app/(dashboard)/cases/_components/legal-hold";
import { AppEmpty } from "@/components/app-empty";
import { AddDeadlineModal } from "@/app/(dashboard)/cases/_components/add-deadline";
import { DataTable } from "@/components/data-table";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { useDocuments } from "@/hooks/features/use-documents";
import { UploadDocumentModal } from "../_components/upload-document";
import { DocumentDrawer } from "../_components/document-details";
import { CaseBilling } from "../_components/case-billing";
import { CaseTrust } from "../_components/case-trust";
import { CaseTime } from "../_components/case-time";
import { usePermission } from "@/hooks/use-permission";
import { P } from "@/lib/permissions";
import {
  deadlineColumns,
  partyColumns,
  transitionColumns,
  documentColumns,
} from "../case-utils";
import { CaseTeam, JoinTeamPrompt } from "../_components/case-team";
import { CaseMessages } from "../_components/case-messages";
import { CaseTasks } from "../_components/case-tasks";
import { CaseProceedings } from "../_components/case-proceedings";
import { CaseClients } from "../_components/case-clients";
import { useCaseAccess } from "@/hooks/use-case-access";

const CASE_TABS = [
  "parties",
  "proceedings",
  "clients",
  "team",
  "messages",
  "tasks",
  "deadlines",
  "notes",
  "transitions",
  "documents",
  "time",
  "billing",
  "trust",
];

export default function CaseDetails() {
  const params = useParams<{ id: string }>();
  const { data, isLoading } = useCaseDetails(params?.id);
  const { data: documentsData, isLoading: isDocumentsLoading } = useDocuments(
    params?.id,
  );
  const caseDetail = data as CaseDetail;

  // Modal state management
  const [stageMode, setStageMode] = useState<StageMode | null>(null);
  const [addNoteOpen, setAddNoteOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const deleteCase = useDeleteCase();
  const router = useRouter();
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [applyHoldOpen, setApplyHoldOpen] = useState(false);
  const [removeHoldOpen, setRemoveHoldOpen] = useState(false);
  const [addDeadlineOpen, setAddDeadlineOpen] = useState(false);
  const [uploadDocumentOpen, setUploadDocumentOpen] = useState(false);
  const { has } = usePermission();
  const access = useCaseAccess(caseDetail);

  // The tab and an open document live in the URL, so notices can link to them.
  const searchParams = useSearchParams();
  const tabParam = searchParams.get("tab") ?? "";
  const tab = CASE_TABS.includes(tabParam) ? tabParam : "parties";
  const openDocId = searchParams.get("doc") ?? "";
  const setQuery = (next: { tab?: string; doc?: string | null }) => {
    const q = new URLSearchParams(searchParams.toString());
    if (next.tab !== undefined) q.set("tab", next.tab);
    if (next.doc) q.set("doc", next.doc);
    else if (next.doc === null) q.delete("doc");
    router.replace(`?${q.toString()}`, { scroll: false });
  };

  if (isLoading) {
    return (
      <div className="mx-auto max-w-6xl px-6 py-8 text-sm text-muted-foreground">
        Loading case...
      </div>
    );
  }

  const documents = documentsData?.content || [];
  const isOpenCase = !caseDetail?.closedAt;
  const actions = new Set<CaseAction>(caseDetail?.availableActions ?? []);
  const can = (a: CaseAction) => actions.has(a);

  return (
    <div>
      <Link
        href="/cases"
        className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
      >
        <RiArrowLeftLine className="size-4" />
        Cases
      </Link>

      {/* Header */}
      <div className="flex flex-col gap-4 border-b pb-6 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-xs text-muted-foreground">
              {caseDetail?.caseNumber}
            </span>
            <StatusBadge status={caseDetail?.status} />
            <PriorityBadge priority={caseDetail?.priority} />
            {caseDetail?.legalHold && (
              <Badge
                variant="outline"
                className="gap-1 border-red-200 bg-red-50 text-red-700"
              >
                <RiShieldCheckLine className="size-3.5" />
                Legal hold
              </Badge>
            )}
          </div>
          <h1 className="text-2xl font-semibold leading-tight">
            {caseDetail?.title}
          </h1>
          <p className="text-sm text-muted-foreground">
            {stageLabel(caseDetail?.stage)} · {caseDetail?.practiceArea || "—"} ·
            Opened{" "}
            {formatDateString(caseDetail?.openedAt)} ·{" "}
            {caseDetail?.jurisdictionCode || "—"}
          </p>
          {caseDetail?.currentProceeding ? (
            <p className="text-sm">
              <span className="text-muted-foreground">Now at </span>
              {caseDetail.currentProceeding.displayName ||
                caseDetail.currentProceeding.courtName ||
                "a proceeding"}
              {caseDetail.currentProceeding.suitNumber
                ? ` · Suit ${caseDetail.currentProceeding.suitNumber}`
                : ""}
            </p>
          ) : null}
        </div>

        {/* Each button follows the backend's availableActions for this person and case. */}
        <div className="flex shrink-0 flex-wrap gap-2">
          {can("PLACE_LEGAL_HOLD") ? (
            <Button variant="outline" onClick={() => setApplyHoldOpen(true)}>
              <RiShieldCheckLine />
              Legal hold
            </Button>
          ) : null}
          {can("LIFT_LEGAL_HOLD") ? (
            <Button
              variant="outline"
              onClick={() => setRemoveHoldOpen(true)}
              className="border-red-200 bg-red-50 text-red-700 hover:bg-red-100 hover:text-red-800"
            >
              <RiShieldCheckLine />
              Remove hold
            </Button>
          ) : null}
          {can("CHANGE_STAGE") || can("OVERRIDE_STAGE") ? (
            <Button variant="outline" onClick={() => setStageMode("move")}>
              <RiExchangeLine />
              Change stage
            </Button>
          ) : null}
          {can("CLOSE") ? (
            <Button variant="outline" onClick={() => setStageMode("close")}>
              <RiCheckboxCircleLine />
              Close case
            </Button>
          ) : null}
          {can("REOPEN") ? (
            <Button variant="outline" onClick={() => setStageMode("reopen")}>
              <RiArrowGoBackLine />
              Reopen
            </Button>
          ) : null}
          {can("EDIT") ? (
            <Button variant="outline" onClick={() => setEditModalOpen(true)}>
              <RiEditLine />
              Edit case
            </Button>
          ) : null}
          {can("DELETE") ? (
            <Button
              variant="outline"
              className="text-destructive hover:text-destructive"
              onClick={() => setDeleteOpen(true)}
            >
              <RiDeleteBinLine />
              Delete
            </Button>
          ) : null}
        </div>
      </div>

      {/* Overview */}
      <div className="mt-6">
        <section className="rounded-lg border">
          <div className="border-b px-5 py-3">
            <h2 className="text-sm font-medium">Overview</h2>
          </div>
          <div className="grid grid-cols-1 gap-x-6 gap-y-3 px-5 py-4 text-sm sm:grid-cols-2 lg:grid-cols-4">
            <OverviewRow
              icon={RiBriefcaseLine}
              label="Practice area"
              value={caseDetail?.practiceArea || "—"}
            />
            <OverviewRow
              icon={RiMapPinLine}
              label="Jurisdiction"
              value={caseDetail?.jurisdictionCode || "—"}
            />
            <OverviewRow
              icon={RiCalendarLine}
              label="Opened"
              value={formatDateString(caseDetail?.openedAt)}
            />
            <OverviewRow
              icon={RiCalendarCheckLine}
              label="Closed"
              value={
                isOpenCase ? (
                  <span className="text-green-700">Ongoing</span>
                ) : (
                  formatDateString(caseDetail?.closedAt)
                )
              }
            />
          </div>
          {caseDetail?.description && (
            <>
              <Separator />
              <p className="px-5 py-4 text-sm leading-relaxed text-muted-foreground">
                {caseDetail.description}
              </p>
            </>
          )}
        </section>
      </div>

      {access.needsToJoin && caseDetail ? (
        <JoinTeamPrompt caseDetail={caseDetail} />
      ) : null}

      {/* Tabs */}
      <div className="mt-6">
        <Tabs value={tab} onValueChange={(v) => setQuery({ tab: String(v) })}>
          <TabsList variant="line">
            <TabsTrigger value="parties">
              Parties (
              {caseDetail?.partyCount ?? caseDetail?.parties?.length ?? 0})
            </TabsTrigger>
            <TabsTrigger value="proceedings">
              Proceedings ({caseDetail?.proceedings?.length ?? 0})
            </TabsTrigger>
            <TabsTrigger value="clients">Client portal</TabsTrigger>
            <TabsTrigger value="team">
              Team ({caseDetail?.teamCount ?? caseDetail?.team?.length ?? 0})
            </TabsTrigger>
            <TabsTrigger value="messages">Messages</TabsTrigger>
            <TabsTrigger value="tasks">Tasks</TabsTrigger>
            <TabsTrigger value="deadlines">
              Deadlines ({caseDetail?.deadlines?.length ?? 0})
            </TabsTrigger>
            <TabsTrigger value="notes">
              Notes ({caseDetail?.notes?.length ?? 0})
            </TabsTrigger>
            <TabsTrigger value="transitions">
              Stage history ({caseDetail?.transitions?.length ?? 0})
            </TabsTrigger>
            <TabsTrigger value="documents">
              Documents ({documents?.length ?? 0})
            </TabsTrigger>
            {has(P.TIME_READ) ? (
              <TabsTrigger value="time">Time &amp; expenses</TabsTrigger>
            ) : null}
            {has(P.BILLING_READ) ? (
              <TabsTrigger value="billing">Billing</TabsTrigger>
            ) : null}
            {has(P.TRUST_READ) ? (
              <TabsTrigger value="trust">Trust</TabsTrigger>
            ) : null}
          </TabsList>

          {/* Parties */}
          <TabsContent value="parties" className="mt-4">
            <DataTable
              columns={partyColumns}
              data={caseDetail?.parties ?? []}
              emptyText="No parties on this case."
            />
          </TabsContent>

          {/* Team */}
          <TabsContent value="team" className="mt-4">
            {caseDetail ? <CaseTeam caseDetail={caseDetail} /> : null}
          </TabsContent>

          {/* Proceedings */}
          <TabsContent value="proceedings" className="mt-4">
            {caseDetail?.id ? (
              <CaseProceedings caseId={caseDetail.id} canWrite={access.canWrite} />
            ) : null}
          </TabsContent>

          {/* Client portal access */}
          <TabsContent value="clients" className="mt-4">
            {caseDetail ? (
              <CaseClients caseDetail={caseDetail} canWrite={access.canWrite} />
            ) : null}
          </TabsContent>

          {/* Tasks */}
          <TabsContent value="tasks" className="mt-4">
            {caseDetail?.id ? (
              <CaseTasks caseId={caseDetail.id} canAdd={!access.needsToJoin} />
            ) : null}
          </TabsContent>

          {/* Messages */}
          <TabsContent value="messages" className="mt-4">
            {caseDetail?.id ? (
              <CaseMessages
                caseId={caseDetail.id}
                documents={documents}
                canSend={access.canWrite}
                onOpenDocument={(id) => setQuery({ doc: id })}
              />
            ) : null}
          </TabsContent>

          {/* Deadlines */}
          <TabsContent value="deadlines" className="mt-4">
            <div className="mb-3 flex justify-end">
              {can("EDIT") && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setAddDeadlineOpen(true)}
                >
                  <RiAddLine />
                  Add Deadline
                </Button>
              )}
            </div>
            <DataTable
              columns={deadlineColumns}
              data={caseDetail?.deadlines ?? []}
              emptyText="No deadlines for this case."
            />
          </TabsContent>

          {/* Notes */}
          <TabsContent value="notes" className="mt-4">
            {can("ADD_NOTE") ? (
              <div className="mb-3 flex justify-end">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setAddNoteOpen(true)}
                >
                  <RiAddLine />
                  Add note
                </Button>
              </div>
            ) : null}
            {!caseDetail?.notes?.length ? (
              <AppEmpty
                title="No notes available"
                description="No notes have been added to this case yet."
              />
            ) : (
              <div className="space-y-3">
                {caseDetail.notes.map((note) => (
                  <NoteCard key={note.id} note={note} />
                ))}
              </div>
            )}
          </TabsContent>

          {/* Stage history */}
          <TabsContent value="transitions" className="mt-4">
            <DataTable
              columns={transitionColumns}
              data={caseDetail?.transitions ?? []}
              emptyText="No stage moves recorded."
            />
          </TabsContent>

          {/* Documents */}
          <TabsContent value="documents" className="mt-4">
            {access.canWrite ? (
              <div className="mb-3 flex justify-end">
                <UploadDocumentModal
                  caseId={caseDetail?.id}
                  open={uploadDocumentOpen}
                  setOpen={setUploadDocumentOpen}
                />
              </div>
            ) : null}
            <DataTable
              columns={documentColumns}
              data={documents}
              emptyComponent={
                <AppEmpty
                  title="No documents"
                  description="No documents uploaded for this case"
                >
                  {access.canWrite ? (
                    <Button onClick={() => setUploadDocumentOpen(true)}>
                      <RiAddLine />
                      Add document
                    </Button>
                  ) : null}
                </AppEmpty>
              }
              loading={isDocumentsLoading}
              isRowClickable
              onRowClick={(row) => setQuery({ doc: row.id })}
            />
          </TabsContent>
          {/* Billing */}
          {has(P.BILLING_READ) && caseDetail?.id ? (
            <TabsContent value="billing" className="mt-4">
              <CaseBilling caseId={caseDetail.id} />
            </TabsContent>
          ) : null}
          {/* Time & expenses */}
          {has(P.TIME_READ) && caseDetail?.id ? (
            <TabsContent value="time" className="mt-4">
              <CaseTime caseId={caseDetail.id} />
            </TabsContent>
          ) : null}
          {/* Trust */}
          {has(P.TRUST_READ) && caseDetail?.id ? (
            <TabsContent value="trust" className="mt-4">
              <CaseTrust caseId={caseDetail.id} />
            </TabsContent>
          ) : null}
        </Tabs>
      </div>

      {/* Modals */}
      {caseDetail?.id ? (
        <>
          <ChangeStageModal
            key={stageMode ?? "closed"}
            caseId={caseDetail.id}
            currentStage={caseDetail.stage}
            nextStages={caseDetail.nextStages ?? []}
            mode={stageMode ?? "move"}
            canOverride={can("OVERRIDE_STAGE")}
            open={stageMode !== null}
            onOpenChange={(o) => !o && setStageMode(null)}
          />
          <AddNoteModal
            caseId={caseDetail.id}
            open={addNoteOpen}
            onOpenChange={setAddNoteOpen}
          />
          <ConfirmDialog
            open={deleteOpen}
            onOpenChange={setDeleteOpen}
            title="Delete this case?"
            description="Only for a case opened by mistake. It can't be deleted once invoices, documents, time or other records are linked to it; close it instead."
            confirmLabel="Delete case"
            pendingLabel="Deleting…"
            isPending={deleteCase.isPending}
            danger
            onConfirm={async () => {
              await deleteCase.mutateAsync(caseDetail.id);
              router.push("/cases");
            }}
          />
        </>
      ) : null}
      <EditCaseModal
        case={caseDetail}
        open={editModalOpen}
        onOpenChange={setEditModalOpen}
      />
      <ApplyLegalHoldModal
        caseId={caseDetail?.id}
        open={applyHoldOpen}
        onOpenChange={setApplyHoldOpen}
      />
      <RemoveLegalHoldModal
        caseId={caseDetail?.id}
        open={removeHoldOpen}
        onOpenChange={setRemoveHoldOpen}
      />
      <AddDeadlineModal
        caseId={caseDetail?.id}
        open={addDeadlineOpen}
        onOpenChange={setAddDeadlineOpen}
      />
      <DocumentDrawer
        caseId={caseDetail?.id}
        documentId={openDocId}
        open={!!openDocId}
        onOpenChange={(o) => !o && setQuery({ doc: null })}
      />
    </div>
  );
}

function NoteCard({ note }: { note: Note }) {
  return (
    <div className="rounded-lg border p-4 text-sm">
      <div className="mb-2 flex items-center justify-between">
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <RiUserLine className="size-3.5" />
          <span>{note.authorId}</span>
          <span>·</span>
          <span>{formatDateTimeString(note.createdAt)}</span>
        </div>
        {note.private && (
          <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
            <RiLockLine className="size-3.5" />
            Private
          </span>
        )}
      </div>
      <p className="leading-relaxed text-foreground">{note.content}</p>
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  const badgeMap: Record<string, string> = {
    DRAFT: "bg-gray-100 text-gray-700",
    INTAKE: "bg-blue-100 text-blue-700",
    ACTIVE: "bg-green-100 text-green-700",
    PENDING: "bg-yellow-100 text-yellow-700",
    CLOSED: "bg-red-100 text-red-700",
    ARCHIVED: "bg-purple-100 text-purple-700",
  };
  const className = badgeMap[status] ?? "";
  return <Badge className={className}>{capitalize(status)}</Badge>;
}

function PriorityBadge({ priority }: { priority: string }) {
  const variants: Record<string, string> = {
    LOW: "bg-slate-100 text-slate-700 border-slate-200",
    NORMAL: "bg-blue-100 text-blue-800 border-blue-200",
    HIGH: "bg-orange-100 text-orange-800 border-orange-200",
    URGENT: "bg-red-100 text-red-800 border-red-200",
  };
  return (
    <Badge
      variant="outline"
      className={variants[priority] ?? "bg-muted text-muted-foreground"}
    >
      {priority}
    </Badge>
  );
}

function OverviewRow({
  icon: Icon,
  label,
  value,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: React.ReactNode;
}) {
  return (
    <>
      <div className="flex items-center gap-2 text-muted-foreground">
        <Icon className="size-4" />
        {label}
      </div>
      <div className="text-right sm:text-left">{value}</div>
    </>
  );
}
