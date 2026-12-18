import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import {
  Activity,
  AlertTriangle,
  Bell,
  CloudSun,
  MapPinned,
  Radio,
  Sprout,
  TrendingUp,
  Users,
} from "lucide-react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { getAgriWorkspace } from "@/lib/agritech.functions";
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

export const Route = createFileRoute("/_apex/portal/divisions/agritech/")({
  component: AgritechOverview,
});

const FIELD_FILTERS = [
  { key: "attention", label: "Needs attention" },
  { key: "all", label: "All fields" },
  { key: "healthy", label: "Healthy" },
] as const;

type FieldFilter = (typeof FIELD_FILTERS)[number]["key"];

function AgritechOverview() {
  const [fieldFilter, setFieldFilter] = useState<FieldFilter>("attention");

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["agri-workspace"],
    queryFn: async () => getAgriWorkspace({ headers: await authHeaders() }),
  });

  const stats = data?.stats;
  const fields = data?.fields ?? [];

  const yieldBySeason = (() => {
    const m = new Map<string, number>();
    (data?.predictions ?? []).forEach((p) => {
      m.set(p.season, (m.get(p.season) ?? 0) + Number(p.predicted_yield_tons));
    });
    return Array.from(m.entries()).map(([season, tons]) => ({
      season,
      tons: Math.round(tons * 10) / 10,
    }));
  })();

  const openAlerts = (data?.alerts ?? []).filter((a) => !a.acknowledged).slice(0, 4);

  const filteredFields = fields
    .filter((f) => {
      if (fieldFilter === "attention") return f.status !== "healthy";
      if (fieldFilter === "healthy") return f.status === "healthy";
      return true;
    })
    .sort((a, b) => a.health - b.health)
    .slice(0, 6);

  const attentionCount = fields.filter((f) => f.status !== "healthy").length;
  const healthyCount = fields.filter((f) => f.status === "healthy").length;

  if (error) {
    return <QueryError error={error} onRetry={() => refetch()} label="the AgriTech workspace" />;
  }

  const pending = isLoading && !data;

  return (
    <div className="space-y-8">
      <WorkspaceActionBar
        label="AgriTech operations"
        actions={[
          {
            to: "/portal/divisions/agritech/fields",
            label: "Fields",
            icon: MapPinned,
            primary: true,
          },
          { to: "/portal/divisions/agritech/farmers", label: "Farmers", icon: Users },
          { to: "/portal/divisions/agritech/sensors", label: "Sensors", icon: Radio },
          { to: "/portal/divisions/agritech/predictions", label: "Forecasts", icon: TrendingUp },
          { to: "/portal/divisions/agritech/alerts", label: "Alerts", icon: Bell },
        ]}
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiStat icon={Users} label="Farmers" value={stats?.farmers ?? "—"} />
        <KpiStat icon={MapPinned} label="Fields monitored" value={stats?.fields ?? "—"} />
        <KpiStat icon={Sprout} label="Hectares" value={stats?.totalHectares ?? "—"} />
        <KpiStat
          icon={Activity}
          label="Avg. field health"
          value={stats ? `${stats.avgHealth}%` : "—"}
          hint={`${stats?.atRiskFields ?? 0} need attention`}
        />
      </div>

      {openAlerts.length > 0 && (
        <DataPanel
          title="Open field alerts"
          action={{ to: "/portal/divisions/agritech/alerts", label: "View all" }}
        >
          <div className="space-y-2">
            {openAlerts.map((a) => (
              <div
                key={a.id}
                className="flex items-start gap-2.5 rounded-lg border border-destructive/30 bg-destructive/5 px-3.5 py-2.5 text-sm"
              >
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-destructive" />
                <span>{a.message}</span>
              </div>
            ))}
          </div>
        </DataPanel>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <DataPanel
          title="Field health watchlist"
          action={{ to: "/portal/divisions/agritech/fields", label: "All fields" }}
        >
          <div className="mb-4 flex flex-wrap items-center gap-1.5 border-b border-border pb-3">
            {FIELD_FILTERS.map((f) => {
              const active = fieldFilter === f.key;
              const count =
                f.key === "attention"
                  ? attentionCount
                  : f.key === "healthy"
                    ? healthyCount
                    : fields.length;
              return (
                <button
                  key={f.key}
                  type="button"
                  onClick={() => setFieldFilter(f.key)}
                  className={cn(
                    "rounded-md px-2.5 py-1 text-xs font-medium transition whitespace-nowrap shrink-0",
                    active
                      ? "bg-surface-elevated text-foreground border border-gold/40"
                      : "text-muted-foreground hover:text-foreground border border-transparent",
                  )}
                >
                  {f.label}{" "}
                  <span className="ml-1 text-[11px] text-muted-foreground tabular-nums">
                    {count}
                  </span>
                </button>
              );
            })}
          </div>

          {pending ? (
            <SkeletonRows rows={4} />
          ) : filteredFields.length === 0 ? (
            <EmptyState
              icon={Sprout}
              title={
                fieldFilter === "attention"
                  ? "All monitored fields are healthy"
                  : "No fields registered yet"
              }
              description={
                fieldFilter === "attention"
                  ? "Switch to All fields to inspect individual telemetry."
                  : "Add fields under the Fields tab to monitor crop health."
              }
            />
          ) : (
            <div className="divide-y divide-border">
              {filteredFields.map((field) => (
                <Link
                  key={field.id}
                  to="/portal/divisions/agritech/fields/$id"
                  params={{ id: field.id }}
                  className="group flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                >
                  <div className="min-w-0">
                    <div className="truncate text-sm font-medium group-hover:text-gold transition-colors">
                      {field.name}
                    </div>
                    <div className="text-xs text-muted-foreground tabular-nums">
                      {field.crop || "Mixed crop"} · {Number(field.hectares ?? 0).toFixed(1)} ha
                    </div>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <span className="text-xs font-medium tabular-nums">{field.health}%</span>
                    <StatusBadge status={field.status} />
                  </div>
                </Link>
              ))}
            </div>
          )}
        </DataPanel>

        <DataPanel
          title="AI yield forecast (tonnes by season)"
          action={
            <Link
              to="/portal/divisions/intelligence/assistant"
              search={{
                ask: "Looking at UIG AgriTech's yield forecast, what should we watch for next season?",
              }}
              className="text-xs font-medium text-gold hover:underline whitespace-nowrap shrink-0"
            >
              Ask Intelligence AI
            </Link>
          }
        >
          {pending ? (
            <SkeletonRows rows={4} />
          ) : yieldBySeason.length === 0 ? (
            <EmptyState
              icon={CloudSun}
              title="No predictions yet"
              description="Forecasts appear once a field has a season's worth of sensor readings."
            />
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={yieldBySeason} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                  <XAxis
                    dataKey="season"
                    tick={{ fontSize: 12, fill: "var(--muted-foreground)" }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fontSize: 12, fill: "var(--muted-foreground)" }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    cursor={{ fill: "color-mix(in oklab, var(--muted) 30%, transparent)" }}
                    contentStyle={{
                      background: "var(--surface)",
                      border: "1px solid var(--border)",
                      borderRadius: 8,
                      fontSize: 12,
                    }}
                  />
                  <Bar dataKey="tons" radius={[6, 6, 0, 0]} fill="var(--acc, var(--gold))" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </DataPanel>
      </div>

      <DataPanel
        title="Recent farmers"
        action={{ to: "/portal/divisions/agritech/farmers", label: "View all" }}
      >
        {pending ? (
          <SkeletonRows rows={3} />
        ) : (data?.farmers.length ?? 0) === 0 ? (
          <EmptyState icon={Users} title="No farmers onboarded yet" />
        ) : (
          <div className="divide-y divide-border">
            {(data?.farmers ?? []).slice(0, 6).map((f) => (
              <div
                key={f.id}
                className="flex items-center justify-between gap-2 py-2.5 first:pt-0 last:pb-0 text-sm"
              >
                <div className="min-w-0">
                  <span className="truncate font-medium">{f.full_name}</span>
                  {f.primary_crop && (
                    <span className="ml-2 text-xs text-muted-foreground">· {f.primary_crop}</span>
                  )}
                </div>
                <span className="text-xs text-muted-foreground shrink-0">
                  {f.cooperative ?? "Independent"}
                </span>
              </div>
            ))}
          </div>
        )}
      </DataPanel>
    </div>
  );
}
