import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { motion } from "motion/react";
import type { LucideIcon } from "lucide-react";
import { ArrowRight, Loader2, RefreshCw, TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { Division } from "@/lib/divisions";
import { NEXUS_MEDIA } from "@/lib/nexus-media";

const EASE_LUXURY = [0.16, 1, 0.3, 1] as const;

/** Full-width hero banner with a division background image + measured accent scrim. */
export function HeroBanner({
  division,
  eyebrow,
  title,
  subtitle,
  children,
}: {
  division?: Division;
  eyebrow?: string;
  title: string;
  subtitle?: string;
  children?: ReactNode;
}) {
  const Icon = division?.icon;
  return (
    <motion.div
      initial={false}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, ease: EASE_LUXURY }}
      className={cn(
        "relative overflow-hidden rounded-2xl border border-border bg-surface",
        division?.accentClass,
      )}
    >
      {division?.hero && (
        <img
          src={NEXUS_MEDIA[division.slug]}
          alt=""
          aria-hidden
          referrerPolicy="no-referrer"
          className="absolute inset-0 h-full w-full object-cover opacity-55"
          fetchPriority="high"
          width={1792}
          height={1008}
        />
      )}
      <div className="absolute inset-0 bg-gradient-to-r from-background/95 via-background/75 to-background/25" />
      <div className="relative p-6 sm:p-9">
        {eyebrow && (
          <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-[0.16em] acc-text">
            {Icon && <Icon className="h-4 w-4" />}
            {eyebrow}
          </div>
        )}
        <h1 className="mt-3 text-2xl sm:text-4xl font-display font-semibold tracking-tight text-balance">
          {title}
        </h1>
        {subtitle && (
          <p className="mt-2.5 max-w-2xl text-sm sm:text-base text-muted-foreground leading-relaxed">
            {subtitle}
          </p>
        )}
        {children && <div className="mt-5">{children}</div>}
      </div>
    </motion.div>
  );
}

/** Compact KPI stat tile with tabular figures. */
export function KpiStat({
  icon: Icon,
  label,
  value,
  hint,
}: {
  icon?: LucideIcon;
  label: string;
  value: ReactNode;
  hint?: string;
}) {
  return (
    <div className="rounded-xl border border-border bg-surface p-5 transition-colors hover:acc-border-soft">
      <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
        {Icon && <Icon className="h-3.5 w-3.5 acc-text shrink-0" />}
        <span className="truncate">{label}</span>
      </div>
      <div className="mt-2.5 text-3xl font-display font-semibold tracking-tight tabular-nums">
        {value}
      </div>
      {hint && <div className="mt-1 text-xs text-muted-foreground tabular-nums">{hint}</div>}
    </div>
  );
}

/** Single-row quick-action bar for division overview workspaces. */
export function WorkspaceActionBar({
  label,
  actions,
}: {
  label?: string;
  actions: { to: string; label: string; icon?: LucideIcon; primary?: boolean }[];
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-surface/60 px-4 py-3">
      {label && <span className="text-xs font-medium text-muted-foreground">{label}</span>}
      <div className="flex flex-wrap items-center gap-2">
        {actions.map((a) => {
          const Icon = a.icon;
          return (
            <Button
              key={a.to + a.label}
              asChild
              size="sm"
              variant={a.primary ? "default" : "outline"}
              className={cn(
                "h-8 text-xs whitespace-nowrap shrink-0",
                a.primary && "bg-gold text-gold-foreground hover:bg-gold/90",
              )}
            >
              <Link to={a.to}>
                {Icon && <Icon className="mr-1.5 h-3.5 w-3.5" />}
                {a.label}
              </Link>
            </Button>
          );
        })}
      </div>
    </div>
  );
}

/** Bordered panel with title + optional link header. */
export function DataPanel({
  title,
  action,
  className,
  children,
}: {
  title: string;
  action?: { to: string; label: string } | ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={cn("rounded-xl border border-border bg-surface p-6", className)}>
      <div className="flex items-center justify-between gap-3">
        <h3 className="font-display font-semibold tracking-tight">{title}</h3>
        {action && typeof action === "object" && "to" in action ? (
          <Link
            to={action.to}
            className="text-xs font-medium text-gold hover:underline whitespace-nowrap shrink-0"
          >
            {action.label}
          </Link>
        ) : (
          action
        )}
      </div>
      <div className="mt-4">{children}</div>
    </div>
  );
}

/** Friendly empty-state placeholder. */
export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  className,
}: {
  icon?: LucideIcon;
  title: string;
  description?: string;
  /** Optional call to action — a button or link that fills the empty state. */
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center rounded-lg border border-dashed border-border px-6 py-10 text-center",
        className,
      )}
    >
      {Icon && <Icon className="h-7 w-7 text-muted-foreground" />}
      <p className="mt-3 text-sm font-medium">{title}</p>
      {description && <p className="mt-1 max-w-sm text-xs text-muted-foreground">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

/** What a portal page shows when its data didn't load. */
export function QueryError({
  error,
  onRetry,
  label = "this page",
}: {
  error: unknown;
  onRetry?: () => void;
  /** What failed to load, e.g. "your shipments". Reads as "We couldn't load …". */
  label?: string;
}) {
  const message = error instanceof Error ? error.message : String(error ?? "Unknown error");
  return (
    <div
      role="alert"
      className="rounded-xl border border-destructive/30 bg-destructive/5 p-6 text-left"
    >
      <div className="flex items-start gap-3">
        <TriangleAlert className="mt-0.5 h-5 w-5 shrink-0 text-destructive" aria-hidden="true" />
        <div className="min-w-0 flex-1">
          <p className="font-semibold">We couldn&rsquo;t load {label}.</p>
          <p className="mt-1 break-words text-sm text-muted-foreground">{message}</p>
          <p className="mt-2 text-xs text-muted-foreground">
            This is a loading failure, not an empty workspace — your data is still there. If it
            keeps happening, quote the message above to UIG support.
          </p>
          {onRetry && (
            <Button variant="outline" size="sm" onClick={onRetry} className="mt-4">
              <RefreshCw className="mr-1.5 h-3.5 w-3.5" /> Try again
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}

/** Consistent in-flight state, so a slow fetch never looks like an empty page. */
export function LoadingPanel({ label = "Loading…" }: { label?: string }) {
  return (
    <div
      className="flex items-center gap-2 py-10 text-sm text-muted-foreground"
      role="status"
      aria-live="polite"
    >
      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
      {label}
    </div>
  );
}

/** Skeleton rows for a panel that is loading inside an already-rendered page. */
export function SkeletonRows({ rows = 3, className }: { rows?: number; className?: string }) {
  return (
    <div className={cn("space-y-2", className)} role="status" aria-label="Loading">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="h-10 animate-pulse rounded-lg bg-surface-elevated" />
      ))}
    </div>
  );
}

const STATUS_TEXT_STYLES: Record<string, string> = {
  live: "text-emerald-400",
  active: "text-emerald-400",
  paid: "text-emerald-400",
  delivered: "text-emerald-400",
  done: "text-emerald-400",
  approved: "text-emerald-400",
  connected: "text-emerald-400",
  available: "text-emerald-400",
  planning: "text-gold",
  discovery: "text-gold",
  reviewing: "text-gold",
  pending: "text-gold",
  in_progress: "text-blue-400",
  in_transit: "text-blue-400",
  building: "text-blue-400",
  running: "text-blue-400",
  review: "text-violet-400",
  past_due: "text-amber-400",
  under_offer: "text-amber-400",
  error: "text-destructive",
  rejected: "text-destructive",
  cancelled: "text-destructive",
  canceled: "text-destructive",
  overdue: "text-destructive",
  soon: "text-muted-foreground",
  todo: "text-muted-foreground",
  paused: "text-muted-foreground",
  disconnected: "text-muted-foreground",
  new: "text-gold",
};

/** Clean unboxed typographic status label with semantic color + explicit text. */
export function StatusBadge({ status }: { status: string }) {
  const key = status.toLowerCase();
  return (
    <span
      className={cn(
        "inline-flex items-center text-xs font-medium capitalize whitespace-nowrap shrink-0",
        STATUS_TEXT_STYLES[key] ?? "text-muted-foreground",
      )}
    >
      {status.replace(/_/g, " ")}
    </span>
  );
}

/** Module card used on division landing pages. */
export function ModuleCard({
  icon: Icon,
  label,
  description,
  status,
  to,
}: {
  icon?: LucideIcon;
  label: string;
  description: string;
  status?: string;
  to?: string;
}) {
  return (
    <div className="group h-full rounded-xl border border-border bg-surface p-5 transition hover:acc-border-soft">
      <div className="flex items-start justify-between gap-2">
        <div className="flex h-9 w-9 items-center justify-center rounded-lg acc-bg-soft acc-text">
          {Icon && <Icon className="h-4.5 w-4.5" />}
        </div>
        {status && <StatusBadge status={status} />}
      </div>
      <h4 className="mt-4 font-display font-semibold">{label}</h4>
      <p className="mt-1 text-sm text-muted-foreground leading-relaxed">{description}</p>
      {to && (
        <div className="mt-3 inline-flex items-center gap-1 text-sm acc-text opacity-0 transition group-hover:opacity-100">
          Open <ArrowRight className="h-3.5 w-3.5" />
        </div>
      )}
    </div>
  );
}
