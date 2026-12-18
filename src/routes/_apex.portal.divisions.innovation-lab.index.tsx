import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Activity,
  ArrowRight,
  Calendar,
  Cpu,
  FlaskConical,
  Handshake,
  Inbox,
  Lightbulb,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import {
  createDemoDay,
  getInnovationWorkspace,
  listDemoDays,
  listExperiments,
  listInnovationSubmissions,
  promoteSubmission,
  reviewSubmission,
  scheduleSlot,
  SUBMISSION_STATUSES,
  unscheduleSlot,
} from "@/lib/innovation.functions";
import { authHeaders } from "@/lib/auth-headers";
import {
  DataPanel,
  EmptyState,
  KpiStat,
  QueryError,
  SkeletonRows,
  StatusBadge,
  WorkspaceActionBar,
} from "@/components/portal/blocks";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_apex/portal/divisions/innovation-lab/")({
  component: InnovationLabWorkspace,
});

type SubmissionFilter = "all" | (typeof SUBMISSION_STATUSES)[number];

/**
 * Workspace overview: Lab command telemetry, public submission triage,
 * cross-tab digests, and demo day scheduler.
 */
function InnovationLabWorkspace() {
  const qc = useQueryClient();

  const [submissionFilter, setSubmissionFilter] = useState<SubmissionFilter>("all");
  const [demoTitle, setDemoTitle] = useState("");
  const [demoDate, setDemoDate] = useState("");
  const [slotDay, setSlotDay] = useState("");
  const [slotProto, setSlotProto] = useState("");

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["innovation-workspace"],
    queryFn: async () => getInnovationWorkspace({ headers: await authHeaders() }),
  });

  const { data: submissions, isLoading: submissionsLoading } = useQuery({
    queryKey: ["innovation-submissions"],
    queryFn: async () => listInnovationSubmissions({ headers: await authHeaders() }),
  });

  const { data: experiments } = useQuery({
    queryKey: ["innovation-experiments"],
    queryFn: async () => listExperiments({ headers: await authHeaders() }),
  });

  const { data: demoData } = useQuery({
    queryKey: ["innovation-demo-days"],
    queryFn: async () => listDemoDays({ headers: await authHeaders() }),
  });

  const reviewMut = useMutation({
    mutationFn: async (v: { id: string; status: (typeof SUBMISSION_STATUSES)[number] }) =>
      reviewSubmission({ data: v, headers: await authHeaders() }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["innovation-submissions"] }),
    onError: (e: Error) => toast.error(e.message),
  });

  const promoteMut = useMutation({
    mutationFn: async (id: string) =>
      promoteSubmission({ data: { id }, headers: await authHeaders() }),
    onSuccess: (r) => {
      toast.success(
        r.alreadyPromoted
          ? "This submission is already in the venture pipeline."
          : "Promoted into the idea pipeline.",
      );
      qc.invalidateQueries({ queryKey: ["innovation-submissions"] });
      qc.invalidateQueries({ queryKey: ["innovation-workspace"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const createDemoDayMut = useMutation({
    mutationFn: async () =>
      createDemoDay({
        data: { title: demoTitle, event_date: demoDate },
        headers: await authHeaders(),
      }),
    onSuccess: () => {
      toast.success("Demo day scheduled");
      setDemoTitle("");
      setDemoDate("");
      qc.invalidateQueries({ queryKey: ["innovation-demo-days"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const scheduleSlotMut = useMutation({
    mutationFn: async () =>
      scheduleSlot({
        data: { demo_day_id: slotDay, prototype_id: slotProto },
        headers: await authHeaders(),
      }),
    onSuccess: () => {
      setSlotProto("");
      qc.invalidateQueries({ queryKey: ["innovation-demo-days"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const unscheduleSlotMut = useMutation({
    mutationFn: async (id: string) =>
      unscheduleSlot({ data: { id }, headers: await authHeaders() }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["innovation-demo-days"] }),
    onError: (e: Error) => toast.error(e.message),
  });

  const stats = data?.stats;
  const ideas = data?.ideas ?? [];
  const prototypes = data?.prototypes ?? [];
  const partners = data?.partners ?? [];
  const allSubmissions = submissions ?? [];
  const ideaTitleById = new Map(ideas.map((i) => [i.id, i.title]));
  const newSubmissions = allSubmissions.filter((s) => s.status === "new");
  const runningExperiments = (experiments ?? []).filter((e) => e.status === "running");

  const filteredSubmissions =
    submissionFilter === "all"
      ? allSubmissions
      : allSubmissions.filter((s) => s.status === submissionFilter);

  const countSubmissions = (key: SubmissionFilter) =>
    key === "all" ? allSubmissions.length : allSubmissions.filter((s) => s.status === key).length;

  return (
    <div className="space-y-8">
      <WorkspaceActionBar
        label="Innovation Lab"
        actions={[
          {
            to: "/portal/divisions/innovation-lab/ideas",
            label: "Idea pipeline",
            icon: Lightbulb,
            primary: true,
          },
          { to: "/portal/divisions/innovation-lab/prototypes", label: "Prototypes", icon: Cpu },
          {
            to: "/portal/divisions/innovation-lab/experiments",
            label: "Experiments",
            icon: FlaskConical,
          },
          { to: "/portal/divisions/innovation-lab/partners", label: "Partners", icon: Handshake },
          { to: "/divisions/innovation-lab/submit", label: "Public form", icon: Inbox },
        ]}
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiStat icon={Lightbulb} label="Total ideas" value={stats?.totalIdeas ?? "—"} />
        <KpiStat icon={Cpu} label="Active prototypes" value={stats?.activePrototypes ?? "—"} />
        <KpiStat icon={Handshake} label="Ecosystem partners" value={stats?.totalPartners ?? "—"} />
        <KpiStat
          icon={Inbox}
          label="Submissions to triage"
          value={submissionsLoading ? "—" : newSubmissions.length}
          hint={
            runningExperiments.length > 0
              ? `${runningExperiments.length} experiments running`
              : "Up to date"
          }
        />
      </div>

      <DataPanel
        title={`Public idea submissions (${allSubmissions.length})`}
        action={{ to: "/divisions/innovation-lab/submit", label: "View public form" }}
      >
        <div className="mb-4 flex flex-wrap items-center gap-1.5 border-b border-border pb-3">
          {(["all", ...SUBMISSION_STATUSES] as const).map((key) => {
            const active = submissionFilter === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => setSubmissionFilter(key)}
                className={cn(
                  "rounded-md px-2.5 py-1 text-xs font-medium capitalize transition whitespace-nowrap shrink-0",
                  active
                    ? "bg-surface-elevated text-foreground border border-gold/40"
                    : "text-muted-foreground hover:text-foreground border border-transparent",
                )}
              >
                {key}{" "}
                <span className="ml-1 text-[11px] text-muted-foreground tabular-nums">
                  {countSubmissions(key)}
                </span>
              </button>
            );
          })}
        </div>

        {submissionsLoading ? (
          <SkeletonRows rows={3} />
        ) : filteredSubmissions.length === 0 ? (
          <EmptyState
            icon={Inbox}
            title={
              submissionFilter === "all"
                ? "No public submissions yet"
                : `No ${submissionFilter} submissions`
            }
            description={
              submissionFilter === "all"
                ? "Ideas sent through the public form on the Innovation Lab site land here for triage."
                : "Select another submission status filter above."
            }
          />
        ) : (
          <div className="divide-y divide-border">
            {filteredSubmissions.map((s) => {
              const promoted = /\[promoted:/.test(s.reviewer_notes ?? "");
              return (
                <div key={s.id} className="space-y-2.5 py-4 first:pt-0 last:pb-0">
                  <div className="flex items-start justify-between gap-4">
                    <div className="min-w-0">
                      <h4 className="text-base font-display font-semibold">{s.idea_title}</h4>
                      <p className="mt-1 text-sm text-muted-foreground leading-relaxed">
                        {s.idea_description}
                      </p>
                      <p className="mt-2 text-xs text-muted-foreground">
                        {s.full_name} · {s.email}
                        {s.phone ? ` · ${s.phone}` : ""}
                        {s.category ? ` · ${s.category}` : ""}
                      </p>
                    </div>
                    <StatusBadge status={s.status} />
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {SUBMISSION_STATUSES.filter((st) => st !== s.status).map((st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => reviewMut.mutate({ id: s.id, status: st })}
                        className="rounded border border-border px-2.5 py-1 text-[11px] capitalize text-muted-foreground transition hover:border-gold/50 hover:text-foreground whitespace-nowrap shrink-0"
                      >
                        Mark {st}
                      </button>
                    ))}
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="ml-auto h-7 text-xs whitespace-nowrap shrink-0"
                      disabled={promoted || promoteMut.isPending}
                      onClick={() => promoteMut.mutate(s.id)}
                    >
                      <Lightbulb className="mr-1.5 h-3 w-3" />
                      {promoted ? "In the pipeline" : "Promote to idea"}
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </DataPanel>

      <div className="grid gap-6 lg:grid-cols-2">
        <DataPanel
          title="Idea pipeline"
          action={{ to: "/portal/divisions/innovation-lab/ideas", label: "Open ideas" }}
        >
          {error ? (
            <QueryError error={error} onRetry={() => refetch()} label="ideas" />
          ) : isLoading ? (
            <SkeletonRows rows={3} />
          ) : ideas.length === 0 ? (
            <EmptyState icon={Lightbulb} title="No ideas yet" />
          ) : (
            <ul className="divide-y divide-border">
              {ideas.slice(0, 5).map((i) => (
                <li
                  key={i.id}
                  className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0"
                >
                  <span className="truncate text-sm">{i.title}</span>
                  <StatusBadge status={i.status ?? "concept"} />
                </li>
              ))}
            </ul>
          )}
        </DataPanel>

        <DataPanel
          title="Prototypes in flight"
          action={{ to: "/portal/divisions/innovation-lab/prototypes", label: "Open prototypes" }}
        >
          {isLoading ? (
            <SkeletonRows rows={3} />
          ) : prototypes.length === 0 ? (
            <EmptyState icon={Cpu} title="No prototypes registered" />
          ) : (
            <ul className="divide-y divide-border">
              {prototypes.slice(0, 5).map((p) => (
                <li
                  key={p.id}
                  className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0"
                >
                  <span className="truncate text-sm">
                    {p.idea_id ? (ideaTitleById.get(p.idea_id) ?? "Prototype") : "Prototype"}
                  </span>
                  <StatusBadge status={p.status ?? "concept"} />
                </li>
              ))}
            </ul>
          )}
        </DataPanel>

        <DataPanel
          title="Experiments"
          action={{ to: "/portal/divisions/innovation-lab/experiments", label: "Open experiments" }}
        >
          {(experiments?.length ?? 0) === 0 ? (
            <EmptyState icon={FlaskConical} title="No experiments logged yet" />
          ) : (
            <ul className="divide-y divide-border">
              {(experiments ?? []).slice(0, 5).map((e) => (
                <li
                  key={e.id}
                  className="flex items-start justify-between gap-3 py-2.5 first:pt-0 last:pb-0"
                >
                  <span className="line-clamp-2 text-sm">{e.hypothesis}</span>
                  <StatusBadge status={e.status} />
                </li>
              ))}
            </ul>
          )}
        </DataPanel>

        <DataPanel
          title="Ecosystem partners"
          action={{ to: "/portal/divisions/innovation-lab/partners", label: "Open partners" }}
        >
          {isLoading ? (
            <SkeletonRows rows={3} />
          ) : partners.length === 0 ? (
            <EmptyState
              icon={Handshake}
              title="No partners registered"
              description="Add the corporates, funds and universities the Lab co-builds with."
            />
          ) : (
            <ul className="divide-y divide-border">
              {partners.slice(0, 5).map((p) => (
                <li
                  key={p.id}
                  className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0"
                >
                  <span className="truncate text-sm">{p.name}</span>
                  <span className="shrink-0 text-xs capitalize text-muted-foreground">
                    {p.type?.replace(/_/g, " ") ?? "—"}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </DataPanel>
      </div>

      <DataPanel title="Demo day scheduler">
        <form
          className="grid gap-2 sm:grid-cols-[1fr_auto_auto]"
          onSubmit={(e) => {
            e.preventDefault();
            if (demoTitle.trim() && demoDate) createDemoDayMut.mutate();
          }}
        >
          <Input
            placeholder="Demo day title"
            value={demoTitle}
            onChange={(e) => setDemoTitle(e.target.value)}
            maxLength={180}
          />
          <Input
            type="date"
            value={demoDate}
            onChange={(e) => setDemoDate(e.target.value)}
            aria-label="Demo day date"
          />
          <Button
            type="submit"
            variant="outline"
            className="whitespace-nowrap shrink-0"
            disabled={!demoTitle.trim() || !demoDate || createDemoDayMut.isPending}
          >
            <Calendar className="mr-2 h-4 w-4" /> Schedule
          </Button>
        </form>

        {(demoData?.days.length ?? 0) === 0 ? (
          <div className="mt-4">
            <EmptyState icon={Calendar} title="No demo days scheduled" />
          </div>
        ) : (
          <div className="mt-4 space-y-3">
            {(demoData?.days ?? []).map((day) => {
              const slots = (demoData?.slots ?? []).filter((s) => s.demo_day_id === day.id);
              return (
                <div key={day.id} className="rounded-lg border border-border bg-background p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-medium">{day.title}</span>
                    <span className="text-xs text-muted-foreground tabular-nums">
                      {day.event_date}
                    </span>
                  </div>
                  <div className="mt-2 space-y-1">
                    {slots.map((s) => {
                      const proto = prototypes.find((p) => p.id === s.prototype_id);
                      const title = proto?.idea_id ? ideaTitleById.get(proto.idea_id) : undefined;
                      return (
                        <div key={s.id} className="flex items-center justify-between text-xs">
                          <span>{title ?? "Prototype"}</span>
                          <button
                            type="button"
                            aria-label="Remove from demo day"
                            onClick={() => unscheduleSlotMut.mutate(s.id)}
                            className="text-muted-foreground hover:text-destructive"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                  <form
                    className="mt-2.5 flex gap-1.5"
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (slotProto && slotDay === day.id) scheduleSlotMut.mutate();
                    }}
                  >
                    <select
                      value={slotDay === day.id ? slotProto : ""}
                      onChange={(e) => {
                        setSlotDay(day.id);
                        setSlotProto(e.target.value);
                      }}
                      aria-label={`Add a prototype to ${day.title}`}
                      className="h-8 flex-1 rounded-md border border-input bg-transparent px-2 text-xs"
                    >
                      <option value="">Add prototype to this demo day…</option>
                      {prototypes
                        .filter((p) => !slots.some((s) => s.prototype_id === p.id))
                        .map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.idea_id
                              ? (ideaTitleById.get(p.idea_id) ?? "Prototype")
                              : "Prototype"}
                          </option>
                        ))}
                    </select>
                    <Button
                      type="submit"
                      size="sm"
                      className="h-8 text-xs whitespace-nowrap shrink-0"
                      disabled={!slotProto || slotDay !== day.id}
                    >
                      Add
                    </Button>
                  </form>
                </div>
              );
            })}
          </div>
        )}
      </DataPanel>

      <div className="rounded-xl border border-border bg-surface/60 p-5">
        <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
          <Activity className="h-4 w-4 acc-text shrink-0" />
          <span>
            Pitching, prototyping, experiments and partners each have their own workspace tab above.
          </span>
          <Link
            to="/portal/divisions/innovation-lab/ideas"
            className="inline-flex items-center gap-1 font-medium acc-text hover:underline"
          >
            Start with ideas <ArrowRight className="h-3 w-3" />
          </Link>
        </div>
      </div>
    </div>
  );
}
