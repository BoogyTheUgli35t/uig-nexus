import { divisionPath } from "@/lib/division-paths";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { motion } from "motion/react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { getDashboard, getCrossDivisionPulse, getDashboardInsight } from "@/lib/portal.functions";
import { getMyWorkspace } from "@/lib/divisions.functions";
import { authHeaders } from "@/lib/auth-headers";
import { DIVISIONS } from "@/lib/divisions";
import { NEXUS_MEDIA } from "@/lib/nexus-media";
import {
  DataPanel,
  EmptyState,
  KpiStat,
  QueryError,
  SkeletonRows,
  StatusBadge,
  WorkspaceActionBar,
} from "@/components/portal/blocks";
import {
  FolderKanban,
  CheckSquare,
  FileText,
  Sparkles,
  ArrowRight,
  CreditCard,
  Settings,
  Layers,
} from "lucide-react";

type Pulse = Awaited<ReturnType<typeof getCrossDivisionPulse>>;

export const Route = createFileRoute("/_apex/portal/dashboard")({
  head: () => ({
    meta: [{ title: "Command Dashboard — UIG Nexus" }, { name: "robots", content: "noindex" }],
  }),
  component: DashboardPage,
});

type Data = Awaited<ReturnType<typeof getDashboard>>;

const EASE_LUXURY = [0.16, 1, 0.3, 1] as const;

function DashboardPage() {
  const [data, setData] = useState<Data | null>(null);
  const [divisionSlugs, setDivisionSlugs] = useState<string[]>([]);
  const [pulse, setPulse] = useState<Pulse>([]);
  const [insight, setInsight] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    const fetchData = async (session: Session | null) => {
      if (!session) return;
      try {
        const headers = { authorization: `Bearer ${session.access_token}` };
        const [res, ws, pulseRes] = await Promise.all([
          getDashboard({ headers }),
          getMyWorkspace({ headers: await authHeaders() }),
          getCrossDivisionPulse({ headers }).catch(() => []),
        ]);
        if (active) {
          setData(res);
          setDivisionSlugs(ws.divisionSlugs);
          setPulse(pulseRes);
          setError(null);
        }
        getDashboardInsight({ headers })
          .then((r) => {
            if (active) setInsight(r.insight);
          })
          .catch(() => {});
      } catch (e) {
        if (active) {
          setError(e instanceof Error ? e.message : "Failed to load");
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };

    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session) {
        fetchData(session);
      } else {
        if (active) setLoading(true);
      }
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (session) {
        fetchData(session);
      } else if (event === "SIGNED_OUT") {
        if (active) {
          setData(null);
          setLoading(false);
        }
      }
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  if (loading) {
    return (
      <div className="space-y-6 max-w-6xl">
        <div className="h-10 w-64 animate-pulse rounded-lg bg-surface-elevated" />
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="h-28 animate-pulse rounded-xl bg-surface" />
          <div className="h-28 animate-pulse rounded-xl bg-surface" />
          <div className="h-28 animate-pulse rounded-xl bg-surface" />
        </div>
        <SkeletonRows rows={4} />
      </div>
    );
  }
  if (error) return <QueryError error={error} label="your Nexus dashboard" />;
  if (!data) return null;

  const greeting = data.profile?.full_name?.split(" ")[0] ?? "there";
  const myDivisions = DIVISIONS.filter((d) => divisionSlugs.includes(d.slug));

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, ease: EASE_LUXURY }}
      className="space-y-8 max-w-6xl"
    >
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="nexus-eyebrow">Nexus Command</p>
          <h1 className="mt-3 text-3xl sm:text-4xl font-display font-semibold tracking-tight">
            Welcome back, {greeting}.
          </h1>
          <p className="mt-2 text-sm sm:text-base text-muted-foreground">
            Your active divisions, projects, and tasks in one unified view.
          </p>
        </div>
      </div>

      <WorkspaceActionBar
        label="Quick actions"
        actions={[
          { to: "/portal/projects", label: "Projects", icon: FolderKanban, primary: true },
          { to: "/portal/products", label: "Products & plans", icon: CreditCard },
          { to: "/portal/documents", label: "Documents", icon: FileText },
          { to: "/portal/settings", label: "Preferences", icon: Settings },
        ]}
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <KpiStat icon={FolderKanban} label="Active projects" value={data.stats.projects} />
        <KpiStat icon={CheckSquare} label="Open tasks" value={data.stats.openTasks} />
        <KpiStat icon={FileText} label="Documents" value={data.stats.documents} />
      </div>

      <div className="rounded-xl border border-gold/25 bg-surface p-6">
        <div className="flex items-start gap-3">
          <Sparkles className="h-4 w-4 text-gold mt-1 shrink-0" />
          <div className="min-w-0">
            <h2 className="text-sm font-display font-semibold text-foreground">
              Executive summary
            </h2>
            <p className="mt-1.5 text-sm text-muted-foreground leading-relaxed">
              {insight ?? "Synthesizing activity across your authorized workspaces…"}
            </p>
          </div>
        </div>
      </div>

      <div>
        <div className="flex items-end justify-between gap-4">
          <div>
            <h2 className="text-lg font-display font-semibold">Your divisions</h2>
            <p className="text-sm text-muted-foreground">
              Jump directly into your active sector workspaces.
            </p>
          </div>
          <Link to="/portal/products" className="text-xs font-medium text-gold hover:underline">
            Manage workspaces
          </Link>
        </div>

        {myDivisions.length === 0 ? (
          <div className="mt-4">
            <EmptyState
              icon={Layers}
              title="No division workspaces attached yet"
              description="Subscribe to any of the six UIG Nexus divisions to open your operational workspace."
              action={
                <Link
                  to="/portal/products"
                  className="inline-flex items-center gap-1.5 text-sm font-medium text-gold hover:underline"
                >
                  Choose a workspace <ArrowRight className="h-4 w-4" />
                </Link>
              }
            />
          </div>
        ) : (
          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {myDivisions.map((d) => {
              const p = pulse.find((x) => x.slug === d.slug);
              return (
                <Link
                  key={d.slug}
                  to={divisionPath(d.slug)}
                  className={`${d.accentClass} group relative overflow-hidden rounded-xl border border-border bg-surface transition hover:acc-border-soft`}
                >
                  <div className="relative h-24 overflow-hidden border-b border-border">
                    <img
                      src={NEXUS_MEDIA[d.slug]}
                      alt=""
                      aria-hidden="true"
                      loading="lazy"
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover opacity-55 transition duration-300 group-hover:scale-105"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-surface via-surface/50 to-transparent" />
                    <div className="absolute bottom-3 left-4 flex items-center gap-2">
                      <div className="flex h-8 w-8 items-center justify-center rounded-lg acc-bg-soft acc-text">
                        <d.icon className="h-4 w-4" />
                      </div>
                      <span className="font-display font-semibold text-sm">{d.short}</span>
                    </div>
                  </div>
                  <div className="p-4 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="truncate text-xs text-muted-foreground tabular-nums">
                        {p ? `${p.count} ${p.label}` : d.tagline}
                      </div>
                    </div>
                    <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground transition group-hover:translate-x-0.5 group-hover:acc-text" />
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <DataPanel title="Recent projects" action={{ to: "/portal/projects", label: "View all" }}>
          {data.recentProjects.length === 0 ? (
            <EmptyState icon={FolderKanban} title="No projects yet" />
          ) : (
            <ul className="divide-y divide-border">
              {data.recentProjects.map((p) => (
                <li key={p.id}>
                  <Link
                    to="/portal/projects/$id"
                    params={{ id: p.id }}
                    className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0 hover:text-gold transition"
                  >
                    <div className="min-w-0">
                      <div className="truncate text-sm font-medium">{p.name}</div>
                      <div className="mt-0.5 text-xs text-muted-foreground capitalize">
                        {p.type.replace("_", " ")}
                      </div>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <StatusBadge status={p.status} />
                      <ArrowRight className="h-3.5 w-3.5 text-muted-foreground" />
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </DataPanel>

        <DataPanel title="Recent tasks">
          {data.recentTasks.length === 0 ? (
            <EmptyState icon={CheckSquare} title="No open tasks" />
          ) : (
            <ul className="divide-y divide-border">
              {data.recentTasks.map((t) => (
                <li
                  key={t.id}
                  className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="truncate text-sm font-medium">{t.title}</div>
                    <div className="mt-0.5 text-xs text-muted-foreground tabular-nums">
                      {t.due_date ? `Due ${t.due_date}` : "No due date"}
                    </div>
                  </div>
                  <StatusBadge status={t.status} />
                </li>
              ))}
            </ul>
          )}
        </DataPanel>
      </div>
    </motion.div>
  );
}
