import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import {
  AlertTriangle,
  Gauge,
  MapPin,
  PackageCheck,
  Route as RouteIcon,
  Truck,
  Users,
} from "lucide-react";
import { getLogisticsWorkspace } from "@/lib/logistics.functions";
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

export const Route = createFileRoute("/_apex/portal/divisions/logistics/")({
  component: LogisticsOverview,
});

const SHIPMENT_FILTERS = [
  { key: "all", label: "All shipments" },
  { key: "pending", label: "Pending" },
  { key: "in_transit", label: "In transit" },
  { key: "delivered", label: "Delivered" },
] as const;

type ShipmentFilter = (typeof SHIPMENT_FILTERS)[number]["key"];

function LogisticsOverview() {
  const [statusFilter, setStatusFilter] = useState<ShipmentFilter>("all");

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["logistics-workspace"],
    queryFn: async () => getLogisticsWorkspace({ headers: await authHeaders() }),
  });

  const stats = data?.stats;
  const shipments = data?.shipments ?? [];

  const filtered =
    statusFilter === "all"
      ? shipments
      : shipments.filter((s) => s.status.toLowerCase() === statusFilter);
  const recent = filtered.slice(0, 8);

  const countFor = (key: ShipmentFilter) =>
    key === "all"
      ? shipments.length
      : shipments.filter((s) => s.status.toLowerCase() === key).length;

  const alertCount =
    (stats?.serviceDue ?? 0) + (stats?.insuranceDue ?? 0) + (stats?.licenseDue ?? 0);

  return (
    <div className="space-y-8">
      <WorkspaceActionBar
        label="Dispatch & fleet"
        actions={[
          {
            to: "/portal/divisions/logistics/shipments",
            label: "Shipments",
            icon: PackageCheck,
            primary: true,
          },
          { to: "/portal/divisions/logistics/fleet", label: "Fleet", icon: Truck },
          { to: "/portal/divisions/logistics/drivers", label: "Drivers", icon: Users },
          { to: "/portal/divisions/logistics/routes", label: "Routes", icon: RouteIcon },
        ]}
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiStat
          icon={PackageCheck}
          label="Active shipments"
          value={stats?.active ?? "—"}
          hint={`${stats?.shipments ?? 0} total`}
        />
        <KpiStat
          icon={Gauge}
          label="On-time rate"
          value={stats ? `${stats.onTimeRate}%` : "—"}
          hint={`${stats?.delivered ?? 0} delivered`}
        />
        <KpiStat
          icon={Truck}
          label="Fleet"
          value={stats?.vehicles ?? "—"}
          hint={`${stats?.inTransitVehicles ?? 0} in transit`}
        />
        <KpiStat
          icon={RouteIcon}
          label="Active routes"
          value={stats?.routes ?? "—"}
          hint={`${stats?.drivers ?? 0} drivers`}
        />
      </div>

      {alertCount > 0 && (
        <div className="flex items-start gap-2.5 rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-destructive" />
          <div className="text-muted-foreground">
            <span className="font-medium text-foreground tabular-nums">
              {alertCount} item{alertCount === 1 ? "" : "s"}
            </span>{" "}
            need attention in the next 30 days:{" "}
            {stats?.serviceDue
              ? `${stats.serviceDue} vehicle service${stats.serviceDue === 1 ? "" : "s"} due`
              : ""}
            {stats?.serviceDue && (stats?.insuranceDue || stats?.licenseDue) ? " · " : ""}
            {stats?.insuranceDue
              ? `${stats.insuranceDue} insurance renewal${stats.insuranceDue === 1 ? "" : "s"}`
              : ""}
            {stats?.insuranceDue && stats?.licenseDue ? " · " : ""}
            {stats?.licenseDue
              ? `${stats.licenseDue} driver license${stats.licenseDue === 1 ? "" : "s"} expiring`
              : ""}
            {" — see "}
            <Link to="/portal/divisions/logistics/fleet" className="text-gold hover:underline">
              Fleet
            </Link>{" "}
            and{" "}
            <Link to="/portal/divisions/logistics/drivers" className="text-gold hover:underline">
              Drivers
            </Link>
            .
          </div>
        </div>
      )}

      <DataPanel
        title="Shipment dispatch queue"
        action={
          <div className="flex items-center gap-4">
            <Link
              to="/portal/divisions/intelligence/assistant"
              search={{
                ask: `We have ${stats?.active ?? 0} active shipments and an on-time rate of ${stats?.onTimeRate ?? 0}%. Any patterns or risks worth flagging?`,
              }}
              className="text-xs font-medium text-muted-foreground hover:text-gold transition whitespace-nowrap shrink-0"
            >
              Ask Intelligence AI
            </Link>
            <Link
              to="/portal/divisions/logistics/shipments"
              className="text-xs font-medium text-gold hover:underline whitespace-nowrap shrink-0"
            >
              View all
            </Link>
          </div>
        }
      >
        <div className="mb-4 flex flex-wrap items-center gap-1.5 border-b border-border pb-3">
          {SHIPMENT_FILTERS.map((f) => {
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
          <QueryError error={error} onRetry={() => refetch()} label="shipments" />
        ) : isLoading ? (
          <SkeletonRows rows={4} />
        ) : recent.length === 0 ? (
          <EmptyState
            icon={PackageCheck}
            title={statusFilter === "all" ? "No shipments yet" : "No shipments in this state"}
            description={
              statusFilter === "all"
                ? "Create your first shipment in the Shipments workspace."
                : "Select another dispatch filter above."
            }
          />
        ) : (
          <div className="divide-y divide-border">
            {recent.map((s) => (
              <Link
                key={s.id}
                to="/portal/divisions/logistics/shipments/$id"
                params={{ id: s.id }}
                className="group flex flex-wrap items-center justify-between gap-2 py-3 first:pt-0 last:pb-0"
              >
                <div className="min-w-0">
                  <div className="text-sm font-medium group-hover:text-gold transition-colors">
                    {s.customer}
                  </div>
                  <div className="mt-0.5 flex items-center gap-1 text-xs text-muted-foreground">
                    <MapPin className="h-3 w-3 shrink-0" />
                    <span>
                      {s.pickup_city ?? "—"} → {s.dropoff_city ?? "—"}
                    </span>
                  </div>
                </div>
                <StatusBadge status={s.status} />
              </Link>
            ))}
          </div>
        )}
      </DataPanel>
    </div>
  );
}
