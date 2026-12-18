import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  Building2,
  Home,
  Plus,
  Sparkles,
  TrendingUp,
  Upload,
  Users,
  Wallet,
  Wrench,
} from "lucide-react";
import { getRealEstateWorkspace, listPropertiesFiltered } from "@/lib/realestate.functions";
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
import { cn, resolveImageUrl } from "@/lib/utils";

export const Route = createFileRoute("/_apex/portal/divisions/real-estate/")({
  component: RealEstateOverview,
});

const naira = (n: number) => {
  if (n >= 1_000_000_000) return `₦${(n / 1_000_000_000).toFixed(2)}B`;
  if (n >= 1_000_000) return `₦${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `₦${(n / 1_000).toFixed(0)}K`;
  return `₦${n}`;
};

function coverUrl(path: string | null) {
  if (!path) return null;
  return resolveImageUrl("property-images", path);
}

const PORTFOLIO_FILTERS = [
  { key: "all", label: "All listings" },
  { key: "available", label: "Available" },
  { key: "occupied", label: "Occupied" },
  { key: "under_offer", label: "Under offer" },
] as const;

type PortfolioFilter = (typeof PORTFOLIO_FILTERS)[number]["key"];

function RealEstateOverview() {
  const [statusFilter, setStatusFilter] = useState<PortfolioFilter>("all");

  const { data, error, refetch } = useQuery({
    queryKey: ["realestate-workspace"],
    queryFn: async () => getRealEstateWorkspace({ headers: await authHeaders() }),
  });

  const {
    data: previewProperties,
    isLoading: previewLoading,
    error: previewError,
    refetch: refetchPreview,
  } = useQuery({
    queryKey: ["realestate-properties-preview"],
    queryFn: async () => listPropertiesFiltered({ headers: await authHeaders(), data: {} }),
  });

  const stats = data?.stats;
  const allPreview = previewProperties ?? [];

  const filtered =
    statusFilter === "all"
      ? (() => {
          const featured = allPreview.filter((p) => p.featured);
          return featured.length > 0 ? featured : allPreview;
        })()
      : allPreview.filter((p) => p.status.toLowerCase() === statusFilter);

  const preview = filtered.slice(0, 6);

  const countFor = (key: PortfolioFilter) =>
    key === "all"
      ? allPreview.length
      : allPreview.filter((p) => p.status.toLowerCase() === key).length;

  return (
    <div className="space-y-8">
      <WorkspaceActionBar
        label="Real Estate portfolio"
        actions={[
          {
            to: "/portal/divisions/real-estate/properties/new",
            label: "List property",
            icon: Plus,
            primary: true,
          },
          { to: "/portal/divisions/real-estate/import", label: "Import CSV", icon: Upload },
          { to: "/portal/divisions/real-estate/leads", label: "Leads", icon: Users },
          { to: "/portal/divisions/real-estate/tenants", label: "Tenants", icon: Home },
          { to: "/portal/divisions/real-estate/maintenance", label: "Maintenance", icon: Wrench },
          { to: "/portal/divisions/real-estate/reports", label: "Reports", icon: BarChart3 },
        ]}
      />

      {error && <QueryError error={error} onRetry={() => refetch()} label="portfolio metrics" />}

      {(stats?.newLeadsLast24h ?? 0) > 0 || (stats?.overdueFollowUps ?? 0) > 0 ? (
        <div className="flex flex-wrap gap-3">
          {(stats?.newLeadsLast24h ?? 0) > 0 && (
            <Link
              to="/portal/divisions/real-estate/leads"
              className="inline-flex items-center gap-2 rounded-lg border border-gold/30 bg-gold/10 px-4 py-2 text-sm text-gold transition hover:bg-gold/15"
            >
              <Sparkles className="h-4 w-4 shrink-0" />
              <span className="tabular-nums">
                {stats!.newLeadsLast24h} new lead{stats!.newLeadsLast24h > 1 ? "s" : ""} in the last
                24 hours
              </span>
            </Link>
          )}
          {(stats?.overdueFollowUps ?? 0) > 0 && (
            <Link
              to="/portal/divisions/real-estate/leads"
              className="inline-flex items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-2 text-sm text-destructive transition hover:bg-destructive/15"
            >
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span className="tabular-nums">
                {stats!.overdueFollowUps} lead{stats!.overdueFollowUps > 1 ? "s" : ""} overdue for
                follow-up
              </span>
            </Link>
          )}
        </div>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiStat
          icon={Building2}
          label="Properties"
          value={stats?.properties ?? "—"}
          hint={`${stats?.available ?? 0} available`}
        />
        <KpiStat
          icon={Wallet}
          label="Portfolio value"
          value={stats ? naira(stats.portfolioValue) : "—"}
        />
        <KpiStat
          icon={Home}
          label="Monthly rent roll"
          value={stats ? naira(stats.monthlyRent) : "—"}
          hint={`${stats?.tenants ?? 0} tenants`}
        />
        <KpiStat
          icon={TrendingUp}
          label="Avg. investor ROI"
          value={stats ? `${stats.avgRoi}%` : "—"}
          hint={stats ? `${naira(stats.investorGain)} gains` : undefined}
        />
      </div>

      <DataPanel
        title="Portfolio listings"
        action={{ to: "/portal/divisions/real-estate/properties", label: "View all" }}
      >
        <div className="mb-4 flex flex-wrap items-center gap-1.5 border-b border-border pb-3">
          {PORTFOLIO_FILTERS.map((f) => {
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

        {previewError ? (
          <QueryError error={previewError} onRetry={() => refetchPreview()} label="listings" />
        ) : previewLoading ? (
          <SkeletonRows rows={3} />
        ) : preview.length === 0 ? (
          <EmptyState
            icon={Building2}
            title={statusFilter === "all" ? "No properties yet" : "No properties in this status"}
            description={
              statusFilter === "all"
                ? "List your first property to get started."
                : "Select another portfolio status filter above."
            }
          />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {preview.map((p) => (
              <Link
                key={p.id}
                to="/portal/divisions/real-estate/properties/$id"
                params={{ id: p.id }}
                className="group overflow-hidden rounded-xl border border-border bg-background transition hover:acc-border-soft"
              >
                <div className="aspect-[4/3] overflow-hidden bg-surface-elevated">
                  {p.coverImagePath ? (
                    <img
                      src={coverUrl(p.coverImagePath)!}
                      alt={p.title}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                      loading="lazy"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-muted-foreground">
                      <Building2 className="h-8 w-8 opacity-30" />
                    </div>
                  )}
                </div>
                <div className="p-3.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="truncate text-sm font-medium group-hover:text-gold transition-colors">
                        {p.title}
                      </div>
                      <div className="text-xs text-muted-foreground">{p.city || "—"}</div>
                    </div>
                    <StatusBadge status={p.status} />
                  </div>
                  <div className="mt-2.5 text-sm font-semibold acc-text tabular-nums">
                    {naira(Number(p.price))}
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
        <div className="mt-4 pt-3 border-t border-border">
          <Link
            to="/portal/divisions/real-estate/properties/new"
            className="inline-flex items-center gap-1.5 text-sm font-medium acc-text hover:underline"
          >
            <Plus className="h-3.5 w-3.5" /> List a new property
          </Link>
        </div>
      </DataPanel>

      <div className="grid gap-4 sm:grid-cols-3">
        <Link
          to="/portal/divisions/real-estate/leads"
          className="group rounded-xl border border-border bg-surface p-5 transition hover:acc-border-soft"
        >
          <div className="flex items-center justify-between">
            <div className="text-xs font-medium text-muted-foreground">Open leads</div>
            <ArrowRight className="h-4 w-4 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
          </div>
          <div className="mt-2 text-2xl font-display font-semibold tabular-nums">
            {stats?.openLeads ?? "—"}
          </div>
        </Link>
        <Link
          to="/portal/divisions/real-estate/tenants"
          className="group rounded-xl border border-border bg-surface p-5 transition hover:acc-border-soft"
        >
          <div className="flex items-center justify-between">
            <div className="text-xs font-medium text-muted-foreground">Active tenants</div>
            <ArrowRight className="h-4 w-4 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
          </div>
          <div className="mt-2 text-2xl font-display font-semibold tabular-nums">
            {stats?.tenants ?? "—"}
          </div>
        </Link>
        <Link
          to="/portal/divisions/real-estate/reports"
          className="group rounded-xl border border-border bg-surface p-5 transition hover:acc-border-soft"
        >
          <div className="flex items-center justify-between">
            <div className="text-xs font-medium text-muted-foreground">Full reports</div>
            <ArrowRight className="h-4 w-4 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
          </div>
          <div className="mt-2 text-sm text-muted-foreground">
            Occupancy, revenue &amp; pipeline
          </div>
        </Link>
      </div>
    </div>
  );
}
