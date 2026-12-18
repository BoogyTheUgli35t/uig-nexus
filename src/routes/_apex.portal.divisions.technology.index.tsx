import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  CheckSquare,
  FolderKanban,
  Plug,
  Plus,
  Rocket,
  Wallet,
  Workflow,
} from "lucide-react";
import { getTechWorkspace } from "@/lib/tech.functions";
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
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_apex/portal/divisions/technology/")({
  component: TechnologyOverview,
});

const naira = (n: number) => {
  if (n >= 1_000_000_000) return `₦${(n / 1_000_000_000).toFixed(2)}B`;
  if (n >= 1_000_000) return `₦${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `₦${(n / 1_000).toFixed(0)}K`;
  return `₦${n}`;
};

const PROJECT_FILTERS = [
  { key: "all", label: "All" },
  { key: "planning", label: "Planning" },
  { key: "in_progress", label: "In progress" },
  { key: "live", label: "Live" },
] as const;

type ProjectFilter = (typeof PROJECT_FILTERS)[number]["key"];

function TechnologyOverview() {
  const [statusFilter, setStatusFilter] = useState<ProjectFilter>("all");

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["tech-workspace"],
    queryFn: async () => getTechWorkspace({ headers: await authHeaders() }),
  });

  const stats = data?.stats;
  const projects = data?.projects ?? [];

  const filtered =
    statusFilter === "all"
      ? projects
      : projects.filter((p) => p.status.toLowerCase() === statusFilter);
  const visibleProjects = filtered.slice(0, 8);

  const countFor = (key: ProjectFilter) =>
    key === "all" ? projects.length : projects.filter((p) => p.status.toLowerCase() === key).length;

  return (
    <div className="space-y-8">
      <WorkspaceActionBar
        label="Technology command"
        actions={[
          {
            to: "/portal/divisions/technology/projects/new",
            label: "New engagement",
            icon: Plus,
            primary: true,
          },
          { to: "/portal/divisions/technology/projects", label: "Projects", icon: FolderKanban },
          { to: "/portal/divisions/technology/operations", label: "Operations", icon: Activity },
          { to: "/portal/divisions/technology/automation", label: "Automation", icon: Workflow },
          { to: "/portal/divisions/technology/integrations", label: "Integrations", icon: Plug },
        ]}
      />

      {((stats?.slaAtRisk ?? 0) > 0 || (stats?.overdueTasks ?? 0) > 0) && (
        <div className="flex flex-wrap gap-3">
          {(stats?.slaAtRisk ?? 0) > 0 && (
            <Link
              to="/portal/divisions/technology/operations"
              className="inline-flex items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-2 text-sm text-destructive transition hover:bg-destructive/15"
            >
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span className="tabular-nums">
                {stats!.slaAtRisk} project{stats!.slaAtRisk > 1 ? "s" : ""} at risk of missing SLA
              </span>
            </Link>
          )}
          {(stats?.overdueTasks ?? 0) > 0 && (
            <Link
              to="/portal/divisions/technology/operations"
              className="inline-flex items-center gap-2 rounded-lg border border-gold/30 bg-gold/10 px-4 py-2 text-sm text-gold transition hover:bg-gold/15"
            >
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span className="tabular-nums">
                {stats!.overdueTasks} overdue task{stats!.overdueTasks > 1 ? "s" : ""}
              </span>
            </Link>
          )}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiStat icon={FolderKanban} label="Active projects" value={stats?.activeProjects ?? "—"} />
        <KpiStat icon={Rocket} label="Live products" value={stats?.liveProjects ?? "—"} />
        <KpiStat
          icon={CheckSquare}
          label="Open tasks"
          value={stats?.openTasks ?? "—"}
          hint={stats?.overdueTasks ? `${stats.overdueTasks} overdue` : "On schedule"}
        />
        <KpiStat
          icon={Plug}
          label="Integrations"
          value={stats?.connectedIntegrations ?? "—"}
          hint="connected"
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-xl border border-border bg-surface p-5">
          <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
            <Wallet className="h-3.5 w-3.5 acc-text" /> Outstanding invoices
          </div>
          <div className="mt-2.5 text-2xl font-display font-semibold tabular-nums">
            {stats ? naira(stats.outstandingRevenue) : "—"}
          </div>
          <div className="mt-1 text-xs text-muted-foreground">
            Active client billing across engagements
          </div>
        </div>
        <Link
          to="/portal/divisions/technology/automation"
          className="group rounded-xl border border-border bg-surface p-5 transition hover:acc-border-soft"
        >
          <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
            <span>Automation rules</span>
            <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
          </div>
          <div className="mt-2.5 text-base font-display font-semibold">
            Triggers &amp; workflow actions
          </div>
          <div className="mt-1 text-xs text-muted-foreground">
            Orchestrate webhooks, SLA alerts, and delivery milestones
          </div>
        </Link>
      </div>

      <DataPanel
        title="Delivery pipeline"
        action={{ to: "/portal/divisions/technology/projects", label: "View all" }}
      >
        <div className="mb-4 flex flex-wrap items-center gap-1.5 border-b border-border pb-3">
          {PROJECT_FILTERS.map((f) => {
            const active = statusFilter === f.key;
            return (
              <button
                key={f.key}
                type="button"
                onClick={() => setStatusFilter(f.key)}
                className={cn(
                  "rounded-md px-2.5 py-1 text-xs font-medium transition whitespace-nowrap shrink-0",
                  active
                    ? "bg-surface-elevated text-foreground border border-gold/40"
                    : "text-muted-foreground hover:text-foreground border border-transparent",
                )}
              >
                {f.label}{" "}
                <span className="ml-1 text-[11px] text-muted-foreground tabular-nums">
                  {countFor(f.key)}
                </span>
              </button>
            );
          })}
        </div>

        {error ? (
          <QueryError error={error} onRetry={() => refetch()} label="Technology projects" />
        ) : isLoading ? (
          <SkeletonRows rows={4} />
        ) : visibleProjects.length === 0 ? (
          <EmptyState
            icon={FolderKanban}
            title={statusFilter === "all" ? "No projects yet" : "No projects in this stage"}
            description={
              statusFilter === "all"
                ? "Start your first engagement to track delivery and SLAs."
                : "Try selecting another pipeline stage above."
            }
          />
        ) : (
          <div className="divide-y divide-border">
            {visibleProjects.map((p) => (
              <Link
                key={p.id}
                to="/portal/divisions/technology/projects/$id"
                params={{ id: p.id }}
                className="group flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0 transition hover:text-foreground"
              >
                <div className="min-w-0">
                  <div className="truncate text-sm font-medium group-hover:text-gold transition-colors">
                    {p.title}
                  </div>
                  <div className="text-xs text-muted-foreground">{p.client_name || "Internal"}</div>
                </div>
                <StatusBadge status={p.status} />
              </Link>
            ))}
          </div>
        )}
        <div className="mt-4 pt-3 border-t border-border">
          <Link
            to="/portal/divisions/technology/projects/new"
            className="inline-flex items-center gap-1.5 text-sm font-medium acc-text hover:underline"
          >
            <Plus className="h-3.5 w-3.5" /> New engagement
          </Link>
        </div>
      </DataPanel>
    </div>
  );
}
