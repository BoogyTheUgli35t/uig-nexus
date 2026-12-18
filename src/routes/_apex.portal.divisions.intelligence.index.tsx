import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowRight,
  BrainCircuit,
  Cpu,
  Database,
  Gauge,
  Layers,
  Plug,
  Rocket,
  Sparkles,
} from "lucide-react";
import { getIntelligenceWorkspace, MODEL_LIFECYCLE } from "@/lib/intelligence.functions";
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

export const Route = createFileRoute("/_apex/portal/divisions/intelligence/")({
  component: IntelligenceOverview,
});

type Stage = (typeof MODEL_LIFECYCLE)[number];

const STAGE_LABELS: Record<Stage, string> = {
  draft: "Draft",
  training: "Training",
  trained: "Evaluated",
  deployed: "Deployed",
  monitoring: "Monitoring",
};

function IntelligenceOverview() {
  const [selectedStage, setSelectedStage] = useState<Stage | null>(null);

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["intelligence-workspace"],
    queryFn: async () => getIntelligenceWorkspace({ headers: await authHeaders() }),
  });

  const stats = data?.stats;
  const models = data?.models ?? [];
  const modelName = new Map(models.map((m) => [m.id, m.name]));

  const visibleModels = (
    selectedStage ? models.filter((m) => m.status === selectedStage) : models
  ).slice(0, 6);

  return (
    <div className="space-y-8">
      <WorkspaceActionBar
        label="Intelligence suite"
        actions={[
          {
            to: "/portal/divisions/intelligence/assistant",
            label: "AI assistant",
            icon: Sparkles,
            primary: true,
          },
          { to: "/portal/divisions/intelligence/models", label: "Models", icon: Cpu },
          { to: "/portal/divisions/intelligence/datasets", label: "Datasets", icon: Database },
          { to: "/portal/divisions/intelligence/integrations", label: "Integrations", icon: Plug },
        ]}
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiStat
          icon={Cpu}
          label="Models"
          value={stats?.models ?? "—"}
          hint={`${stats?.deployed ?? 0} in production`}
        />
        <KpiStat
          icon={Gauge}
          label="Avg accuracy"
          value={stats ? `${stats.avgAccuracy}%` : "—"}
          hint="across trained models"
        />
        <KpiStat
          icon={Database}
          label="Datasets"
          value={stats?.datasets ?? "—"}
          hint={`${(stats?.totalRows ?? 0).toLocaleString()} rows`}
        />
        <KpiStat
          icon={Rocket}
          label="Deployed"
          value={stats?.deployed ?? "—"}
          hint="live & monitored"
        />
      </div>

      <DataPanel
        title="Model lifecycle"
        action={
          <div className="flex items-center gap-3">
            {selectedStage && (
              <button
                type="button"
                onClick={() => setSelectedStage(null)}
                className="text-xs text-muted-foreground hover:text-foreground whitespace-nowrap shrink-0"
              >
                Show all stages
              </button>
            )}
            <Link
              to="/portal/divisions/intelligence/models"
              className="inline-flex items-center gap-1 text-xs font-medium text-gold hover:underline whitespace-nowrap shrink-0"
            >
              Manage models <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        }
      >
        {error ? (
          <QueryError error={error} onRetry={() => refetch()} label="Intelligence models" />
        ) : isLoading ? (
          <SkeletonRows rows={3} />
        ) : models.length === 0 ? (
          <EmptyState
            icon={Cpu}
            title="No models yet"
            description="Create your first model from the Models tab."
          />
        ) : (
          <div className="space-y-5">
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
              {MODEL_LIFECYCLE.map((stage) => {
                const count = models.filter((m) => m.status === stage).length;
                const active = selectedStage === stage;
                return (
                  <button
                    key={stage}
                    type="button"
                    onClick={() => setSelectedStage(active ? null : stage)}
                    aria-pressed={active}
                    className={cn(
                      "rounded-lg border p-3.5 text-left transition",
                      active
                        ? "border-gold/50 bg-surface-elevated"
                        : "border-border bg-background hover:border-border/80 hover:bg-surface-elevated/50",
                    )}
                  >
                    <div className="text-2xl font-display font-semibold tabular-nums">{count}</div>
                    <div className="mt-1 text-xs text-muted-foreground">{STAGE_LABELS[stage]}</div>
                  </button>
                );
              })}
            </div>

            {visibleModels.length === 0 ? (
              <p className="py-3 text-sm text-muted-foreground">
                No models currently in the {selectedStage ? STAGE_LABELS[selectedStage] : ""} stage.
              </p>
            ) : (
              <div className="divide-y divide-border border-t border-border pt-3">
                {visibleModels.map((m) => (
                  <Link
                    key={m.id}
                    to="/portal/divisions/intelligence/models/$id"
                    params={{ id: m.id }}
                    className="group flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0"
                  >
                    <div className="min-w-0">
                      <div className="truncate text-sm font-medium group-hover:text-gold transition-colors">
                        {m.name}
                      </div>
                      <div className="text-xs text-muted-foreground capitalize">
                        {m.model_type} · {m.target_division.replace(/-/g, " ")} · v{m.version ?? 1}
                      </div>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      {Number(m.accuracy) > 0 && (
                        <span className="text-xs font-medium text-gold tabular-nums">
                          {Number(m.accuracy).toFixed(1)}%
                        </span>
                      )}
                      <StatusBadge status={m.status} />
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </div>
        )}
      </DataPanel>

      <DataPanel
        title="Recent prediction runs"
        action={
          <Link
            to="/portal/divisions/intelligence/assistant"
            className="inline-flex items-center gap-1 text-xs font-medium text-gold hover:underline whitespace-nowrap shrink-0"
          >
            Run a prediction <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        }
      >
        {isLoading ? (
          <SkeletonRows rows={3} />
        ) : (data?.predictions.length ?? 0) === 0 ? (
          <EmptyState
            icon={Layers}
            title="No predictions yet"
            description="Run a live prediction from the Assistant tab."
          />
        ) : (
          <div className="space-y-3">
            {(data?.predictions ?? []).slice(0, 8).map((p) => (
              <div key={p.id} className="rounded-lg border border-border bg-background p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                    <BrainCircuit className="h-3.5 w-3.5 shrink-0" />
                    {p.model_id ? (modelName.get(p.model_id) ?? "Model") : "General model"}
                  </span>
                  <span className="text-xs font-medium acc-text tabular-nums">
                    {Number(p.confidence).toFixed(0)}% confidence
                  </span>
                </div>
                <div className="mt-1.5 text-sm font-medium leading-snug">{p.prompt}</div>
                {p.result && (
                  <p className="mt-1 text-xs text-muted-foreground leading-relaxed">{p.result}</p>
                )}
              </div>
            ))}
          </div>
        )}
      </DataPanel>
    </div>
  );
}
