import { divisionPath } from "@/lib/division-paths";
import {
  Outlet,
  createFileRoute,
  redirect,
  Link,
  useNavigate,
  useRouter,
  useRouterState,
} from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { getProductAccess } from "@/lib/product-access.functions";
import { ProductSelection } from "@/components/portal/ProductSelection";
import { useEffect, useMemo, useState } from "react";
import {
  LayoutDashboard,
  FolderKanban,
  Settings,
  LogOut,
  ChevronRight,
  AlertTriangle,
  ShieldAlert,
  ShieldCheck,
  ScrollText,
  Truck,
  UserCheck,
  Users as Users2,
  FileText,
  MessageSquare,
  CreditCard,
  Home,
  Sprout,
  TrendingUp,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Logo } from "@/components/site/Logo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  logPortalEvent,
  submitAccessRequest,
  getMyAccessRequestStatus,
} from "@/lib/portal.functions";
import { getMyWorkspace } from "@/lib/divisions.functions";
import { authHeaders } from "@/lib/auth-headers";
import { DIVISIONS } from "@/lib/divisions";
import { NotificationBell } from "@/components/portal/NotificationBell";
import { GlobalSearch } from "@/components/portal/GlobalSearch";
import { toast } from "sonner";

type AppRole = "admin" | "staff" | "client" | "investor" | "farmer" | "driver";
const ALLOWED_ROLES: readonly AppRole[] = [
  "admin",
  "staff",
  "client",
  "investor",
  "farmer",
  "driver",
];

const ACCESS_DENIED_MSG =
  "Your account does not yet have access to the Apex Portal. Request access below and a UIG administrator will review it.";

export const Route = createFileRoute("/_apex")({
  ssr: false,
  beforeLoad: async () => {
    const { data: sessionData } = await supabase.auth.getSession();
    if (!sessionData.session) {
      logPortalEvent({ data: { event_type: "session_expired" } }).catch(() => {});
      throw redirect({ to: "/portal/login" });
    }

    const userId = sessionData.session.user.id;
    const email = sessionData.session.user.email ?? null;
    const { data: roles, error } = await supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", userId);

    if (error) {
      throw new Error("Could not verify your portal access. Please try again.");
    }
    const assignedRoles = (roles ?? [])
      .map((r) => r.role as AppRole)
      .filter((r) => ALLOWED_ROLES.includes(r));
    const userRoles: AppRole[] = assignedRoles.length ? assignedRoles : ["client"];
    if (userRoles.length === 0) {
      logPortalEvent({
        data: {
          event_type: "access_denied",
          user_id: userId,
          email,
          metadata: { stage: "portal_load" },
        },
      }).catch(() => {});
      throw new Error(ACCESS_DENIED_MSG);
    }
    return { roles: userRoles, userId, email };
  },
  component: PortalShell,
  errorComponent: PortalErrorBoundary,
  notFoundComponent: PortalNotFound,
});

function PortalErrorBoundary({
  error: rawError,
  reset,
}: import("@tanstack/react-router").ErrorComponentProps) {
  const error = rawError instanceof Error ? rawError : new Error(String(rawError));
  const router = useRouter();
  const navigate = useNavigate();
  const isAccessIssue = error.message?.includes("access");

  return (
    <div className="min-h-screen flex items-center justify-center p-6 bg-background">
      <div className="max-w-lg w-full">
        <div className="text-center">
          <div className="mx-auto h-12 w-12 rounded-full bg-gold/10 text-gold flex items-center justify-center">
            <ShieldAlert className="h-6 w-6" />
          </div>
          <h1 className="mt-6 text-2xl font-bold">Portal access issue</h1>
          <p className="mt-3 text-sm text-muted-foreground">
            {error.message || "Something went wrong while loading the portal."}
          </p>
        </div>

        {isAccessIssue && <AccessRequestForm />}

        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <Button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="bg-gold text-gold-foreground hover:bg-gold/90"
          >
            Try again
          </Button>
          <Button
            variant="outline"
            onClick={async () => {
              const { data } = await supabase.auth.getUser();
              if (data.user)
                logPortalEvent({
                  data: {
                    event_type: "sign_out",
                    user_id: data.user.id,
                    email: data.user.email ?? null,
                  },
                }).catch(() => {});
              await supabase.auth.signOut();
              navigate({ to: "/portal/login" });
            }}
          >
            Sign out
          </Button>
          <Button variant="ghost" asChild>
            <Link to="/">Back to UIG</Link>
          </Button>
        </div>
      </div>
    </div>
  );
}

function AccessRequestForm() {
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [checking, setChecking] = useState(true);
  const [existing, setExisting] = useState<{
    id: string;
    status: string;
    requested_role: string;
    created_at: string;
  } | null>(null);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [requestedRole, setRequestedRole] = useState<AppRole>("client");
  const [reason, setReason] = useState("");

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      if (data.user?.email) setEmail(data.user.email);
      const meta = data.user?.user_metadata as { full_name?: string; name?: string } | undefined;
      if (meta?.full_name) setName(meta.full_name);
      else if (meta?.name) setName(meta.name);
    });
    authHeaders()
      .then((headers) => getMyAccessRequestStatus({ headers }))
      .then((res) => setExisting(res as typeof existing))
      .catch(() => setExisting(null))
      .finally(() => setChecking(false));
  }, []);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      const { data: u } = await supabase.auth.getUser();
      await submitAccessRequest({
        data: {
          name,
          email,
          requested_role: requestedRole,
          reason,
          user_id: u.user?.id ?? null,
        },
      });
      setSubmitted(true);
      toast.success("Access request sent to UIG administrators.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not submit request");
    } finally {
      setLoading(false);
    }
  }

  if (checking) {
    return (
      <div className="mt-8 rounded-lg border border-border bg-surface p-6 text-center text-sm text-muted-foreground">
        Checking your access request status…
      </div>
    );
  }

  if (submitted || (existing && existing.status === "pending")) {
    return (
      <div className="mt-8 rounded-lg border border-border bg-surface p-6 text-center">
        <ShieldCheck className="h-6 w-6 text-gold mx-auto" />
        <p className="mt-3 text-sm">
          {submitted
            ? "Your access request has been submitted. You'll be notified once it is reviewed."
            : `Your request for ${existing?.requested_role ?? "portal"} access is pending review.`}
        </p>
      </div>
    );
  }

  if (existing && existing.status === "rejected") {
    return (
      <div className="mt-8 rounded-lg border border-border bg-surface p-6 text-left space-y-4">
        <div className="text-center">
          <AlertTriangle className="h-6 w-6 text-destructive mx-auto" />
          <p className="mt-3 text-sm">
            Your previous request for {existing.requested_role} access was not approved. You may
            submit a new request below.
          </p>
        </div>
        {renderForm()}
      </div>
    );
  }

  return <div className="mt-8">{renderForm()}</div>;

  function renderForm() {
    return (
      <form
        onSubmit={onSubmit}
        className="rounded-lg border border-border bg-surface p-6 space-y-4 text-left"
      >
        <div>
          <h2 className="text-base font-semibold">Request portal access</h2>
          <p className="text-xs text-muted-foreground mt-1">
            A UIG administrator will review your request.
          </p>
        </div>
        <div className="space-y-2">
          <Label htmlFor="ar-name">Full name</Label>
          <Input id="ar-name" required value={name} onChange={(e) => setName(e.target.value)} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="ar-email">Email</Label>
          <Input
            id="ar-email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="ar-role">Requested role</Label>
          <select
            id="ar-role"
            value={requestedRole}
            onChange={(e) => setRequestedRole(e.target.value as AppRole)}
            className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm"
          >
            <option value="client">Client</option>
            <option value="investor">Investor</option>
            <option value="farmer">Farmer / Cooperative</option>
            <option value="driver">Driver / Fleet partner</option>
            <option value="staff">Staff</option>
            <option value="admin">Admin</option>
          </select>
        </div>
        <div className="space-y-2">
          <Label htmlFor="ar-reason">Reason (optional)</Label>
          <Textarea
            id="ar-reason"
            rows={3}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Tell us why you need access…"
          />
        </div>
        <Button
          type="submit"
          disabled={loading}
          className="w-full bg-gold text-gold-foreground hover:bg-gold/90"
        >
          {loading ? "Submitting…" : "Submit access request"}
        </Button>
      </form>
    );
  }
}

function PortalNotFound() {
  return (
    <div className="min-h-screen flex items-center justify-center p-6 bg-background">
      <div className="max-w-md w-full text-center">
        <div className="mx-auto h-12 w-12 rounded-full bg-surface-elevated text-muted-foreground flex items-center justify-center">
          <AlertTriangle className="h-6 w-6" />
        </div>
        <h1 className="mt-6 text-2xl font-bold">Page not found</h1>
        <p className="mt-3 text-sm text-muted-foreground">
          The portal page you are looking for does not exist.
        </p>
        <div className="mt-6 flex items-center justify-center gap-3">
          <Button asChild className="bg-gold text-gold-foreground hover:bg-gold/90">
            <Link to="/portal/dashboard">Go to dashboard</Link>
          </Button>
          <Button asChild variant="outline">
            <Link to="/">Back to UIG</Link>
          </Button>
        </div>
      </div>
    </div>
  );
}

type NavItem = { to: string; label: string; icon: typeof LayoutDashboard; roles: AppRole[] };

const ALL_ROLES: AppRole[] = ["admin", "staff", "client", "investor", "farmer", "driver"];

const NAV_ITEMS: NavItem[] = [
  { to: "/portal/dashboard", label: "Dashboard", icon: LayoutDashboard, roles: ALL_ROLES },
  {
    to: "/portal/projects",
    label: "Projects",
    icon: FolderKanban,
    roles: ["admin", "staff", "client"],
  },
  { to: "/portal/documents", label: "Documents", icon: FileText, roles: ALL_ROLES },
  { to: "/portal/messages", label: "Messages", icon: MessageSquare, roles: ALL_ROLES },
  { to: "/portal/billing", label: "Billing", icon: CreditCard, roles: ALL_ROLES },
  {
    to: "/portal/driver-tasks",
    label: "Driver tasks",
    icon: Truck,
    roles: ["driver", "admin", "staff"],
  },
  // Self-service surfaces for the non-staff roles. Each page explains itself
  // when the signed-in account isn't linked to a tenancy / investor record,
  // so staff and admins can open them to see exactly what those users see.
  {
    to: "/portal/my-tenancy",
    label: "My tenancy",
    icon: Home,
    roles: ["client", "admin", "staff"],
  },
  {
    to: "/portal/my-investments",
    label: "My investments",
    icon: TrendingUp,
    roles: ["investor", "admin", "staff"],
  },
  { to: "/portal/my-farm", label: "My farm", icon: Sprout, roles: ["farmer", "admin", "staff"] },
  { to: "/portal/admin", label: "Admin", icon: ShieldCheck, roles: ["admin"] },
  {
    to: "/portal/admin/access-requests",
    label: "Access requests",
    icon: UserCheck,
    roles: ["admin"],
  },
  { to: "/portal/admin/users", label: "Users", icon: Users2, roles: ["admin"] },
  { to: "/portal/audit", label: "Audit log", icon: ScrollText, roles: ["admin"] },
  { to: "/portal/settings", label: "Settings", icon: Settings, roles: ALL_ROLES },
];

function PortalShell() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const access = useQuery({
    queryKey: ["product-access"],
    queryFn: async () => getProductAccess({ headers: await authHeaders() }),
    staleTime: 0,
    refetchInterval: 30000,
  });
  const divisionInPath = pathname.match(/^\/portal\/divisions\/([^/]+)/)?.[1];
  const requiredProduct =
    divisionInPath ??
    (pathname === "/portal/my-tenancy" || pathname === "/portal/my-investments"
      ? "real-estate"
      : pathname === "/portal/my-farm"
        ? "agritech"
        : pathname.startsWith("/portal/driver")
          ? "logistics"
          : null);
  const accountOnly = ["/portal/products", "/portal/billing", "/portal/settings"].includes(
    pathname,
  );
  const {
    roles,
    email: ctxEmail,
    userId,
  } = Route.useRouteContext() as { roles: AppRole[]; email?: string | null; userId?: string };
  const [email, setEmail] = useState<string>(ctxEmail ?? "");

  useEffect(() => {
    if (!email) supabase.auth.getUser().then(({ data }) => setEmail(data.user?.email ?? ""));
    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      if (!session) {
        if (event === "SIGNED_OUT") {
          // sign-out is logged by the button handler
        } else {
          logPortalEvent({
            data: {
              event_type: "session_expired",
              user_id: userId ?? null,
              email: ctxEmail ?? null,
            },
          }).catch(() => {});
        }
        navigate({ to: "/portal/login" });
      }
    });
    return () => sub.subscription.unsubscribe();
  }, [navigate, ctxEmail, userId, email]);

  const visibleNav = useMemo(
    () => NAV_ITEMS.filter((n) => n.roles.some((r) => roles.includes(r))),
    [roles],
  );
  const primaryRole = roles.includes("admin")
    ? "Admin"
    : roles.includes("staff")
      ? "Staff"
      : roles.includes("investor")
        ? "Investor"
        : roles.includes("farmer")
          ? "Farmer"
          : roles.includes("driver")
            ? "Driver"
            : "Client";

  const [divisionSlugs, setDivisionSlugs] = useState<string[]>([]);
  useEffect(() => {
    (async () => {
      try {
        const headers = await authHeaders();
        const ws = await getMyWorkspace({ headers });
        setDivisionSlugs(ws.divisionSlugs);
      } catch {
        setDivisionSlugs([]);
      }
    })();
  }, []);
  const myDivisions = useMemo(
    () => DIVISIONS.filter((d) => divisionSlugs.includes(d.slug)),
    [divisionSlugs],
  );

  async function handleSignOut() {
    await queryClient.cancelQueries();
    queryClient.clear();
    if (userId)
      await logPortalEvent({
        data: { event_type: "sign_out", user_id: userId, email: ctxEmail ?? null },
      }).catch(() => {});
    await supabase.auth.signOut();
    navigate({ to: "/portal/login", replace: true });
  }

  const routeLabel = useMemo(() => {
    if (divisionInPath) {
      const div = DIVISIONS.find((d) => d.slug === divisionInPath);
      return div ? div.name : "Division Workspace";
    }
    if (pathname === "/portal/products") return "Products & Subscriptions";
    if (pathname === "/portal/billing") return "Billing & Invoices";
    if (pathname === "/portal/settings") return "Profile & Preferences";
    const match = NAV_ITEMS.find((n) => pathname.startsWith(n.to));
    return match?.label ?? "UIG Nexus";
  }, [divisionInPath, pathname]);

  const activeProductCount = access.data?.allowedSlugs.length ?? 0;

  return (
    <div className="nexus-portal min-h-screen flex">
      <aside className="hidden lg:flex w-64 shrink-0 flex-col border-r border-border bg-surface/65 backdrop-blur-sm p-4">
        <div className="px-2 py-2 flex items-center justify-between">
          <Logo />
        </div>
        <div className="mt-1 px-2 text-[11px] font-medium uppercase tracking-[0.14em] text-muted-foreground">
          Nexus Workspace
        </div>
        <div className="mt-4 px-2">
          <GlobalSearch />
        </div>
        <nav className="mt-5 flex-1 space-y-1 overflow-y-auto pr-1">
          <Link
            to="/portal/products"
            className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-gold hover:bg-gold/10 transition"
            activeProps={{ className: "bg-gold/15 text-gold" }}
          >
            <CreditCard className="h-4 w-4 shrink-0" />
            <span className="truncate">Products &amp; plans</span>
            <ChevronRight className="ml-auto h-3.5 w-3.5 opacity-60 shrink-0" />
          </Link>
          <div className="pt-2 space-y-0.5">
            {visibleNav.map((n) => (
              <Link
                key={n.to}
                to={n.to}
                className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm text-muted-foreground hover:bg-surface-elevated hover:text-foreground transition"
                activeProps={{ className: "bg-surface-elevated text-foreground font-medium" }}
              >
                <n.icon className="h-4 w-4 shrink-0" />
                <span className="truncate">{n.label}</span>
                <ChevronRight className="ml-auto h-3.5 w-3.5 opacity-40 shrink-0" />
              </Link>
            ))}
          </div>
          {myDivisions.length > 0 && (
            <div className="pt-4">
              <div className="px-3 pb-1.5 text-[10px] font-medium uppercase tracking-[0.14em] text-muted-foreground">
                Divisions
              </div>
              <div className="space-y-0.5">
                {myDivisions.map((d) => (
                  <Link
                    key={d.slug}
                    to={divisionPath(d.slug)}
                    className={`${d.accentClass} flex items-center gap-3 rounded-lg px-3 py-2 text-sm text-muted-foreground hover:bg-surface-elevated hover:text-foreground transition`}
                    activeProps={{ className: "bg-surface-elevated text-foreground font-medium" }}
                  >
                    <d.icon className="h-4 w-4 acc-text shrink-0" />
                    <span className="truncate">{d.short}</span>
                    <ChevronRight className="ml-auto h-3.5 w-3.5 opacity-40 shrink-0" />
                  </Link>
                ))}
              </div>
            </div>
          )}
        </nav>

        <div className="border-t border-border pt-4 mt-4 space-y-2">
          <Link
            to="/portal/settings"
            className="flex items-center justify-between gap-2 rounded-lg px-2 py-1.5 hover:bg-surface-elevated transition"
          >
            <div className="min-w-0">
              <div className="text-xs font-medium text-foreground truncate">
                {email || "Account"}
              </div>
              <div className="mt-0.5 inline-flex items-center gap-1 text-[10px] uppercase tracking-wider text-gold">
                <ShieldCheck className="h-3 w-3" /> {primaryRole}
              </div>
            </div>
            <Settings className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
          </Link>
          <Button
            onClick={handleSignOut}
            variant="ghost"
            size="sm"
            className="w-full justify-start text-muted-foreground hover:text-foreground"
          >
            <LogOut className="h-4 w-4 mr-2" /> Sign out
          </Button>
        </div>
      </aside>

      <div className="flex-1 flex flex-col min-w-0">
        {/* Desktop contextual bar */}
        <header className="hidden lg:flex h-14 items-center justify-between gap-6 border-b border-border bg-background/75 backdrop-blur-md px-8">
          <div className="flex items-center gap-2 text-sm min-w-0">
            <Link
              to="/portal/dashboard"
              className="text-muted-foreground hover:text-foreground transition whitespace-nowrap shrink-0"
            >
              UIG Nexus
            </Link>
            <span className="text-muted-foreground/50" aria-hidden="true">
              /
            </span>
            <span className="font-medium text-foreground truncate">{routeLabel}</span>
          </div>
          <div className="flex items-center gap-4 shrink-0">
            <Link
              to="/portal/products"
              className="text-xs text-muted-foreground hover:text-gold transition whitespace-nowrap tabular-nums"
            >
              {activeProductCount} active {activeProductCount === 1 ? "workspace" : "workspaces"}
            </Link>
            <NotificationBell />
            <Link
              to="/portal/settings"
              className="text-xs text-muted-foreground hover:text-foreground transition whitespace-nowrap"
            >
              Profile
            </Link>
          </div>
        </header>

        {/* Mobile header */}
        <header className="lg:hidden border-b border-border bg-surface/85 backdrop-blur px-4 h-14 flex items-center justify-between gap-2">
          <Logo />
          <div className="flex-1 max-w-[180px]">
            <GlobalSearch />
          </div>
          <div className="flex items-center gap-1">
            <NotificationBell />
            <Button onClick={handleSignOut} variant="ghost" size="sm" aria-label="Sign out">
              <LogOut className="h-4 w-4" />
            </Button>
          </div>
        </header>

        <div className="lg:hidden border-b border-border bg-surface/40 px-4 py-2 flex gap-1 overflow-x-auto">
          <Link
            to="/portal/products"
            className="px-3 py-1.5 rounded-md text-sm font-medium text-gold whitespace-nowrap shrink-0"
          >
            Products
          </Link>
          {visibleNav.map((n) => (
            <Link
              key={n.to}
              to={n.to}
              className="px-3 py-1.5 rounded-md text-sm text-muted-foreground hover:text-foreground whitespace-nowrap shrink-0"
              activeProps={{ className: "bg-surface-elevated text-foreground" }}
            >
              {n.label}
            </Link>
          ))}
          {myDivisions.map((d) => (
            <Link
              key={d.slug}
              to={divisionPath(d.slug)}
              className="px-3 py-1.5 rounded-md text-sm text-muted-foreground hover:text-foreground whitespace-nowrap shrink-0"
              activeProps={{ className: "bg-surface-elevated text-foreground" }}
            >
              {d.short}
            </Link>
          ))}
        </div>

        <main className="nexus-workspace flex-1 p-5 sm:p-8 overflow-x-hidden">
          {accountOnly ? (
            <Outlet />
          ) : access.isLoading ? (
            <div className="max-w-4xl space-y-4" role="status" aria-live="polite">
              <div className="h-8 w-56 animate-pulse rounded-lg bg-surface-elevated" />
              <div className="grid gap-4 sm:grid-cols-3">
                <div className="h-24 animate-pulse rounded-xl bg-surface" />
                <div className="h-24 animate-pulse rounded-xl bg-surface" />
                <div className="h-24 animate-pulse rounded-xl bg-surface" />
              </div>
              <p className="text-xs text-muted-foreground">Verifying workspace access…</p>
            </div>
          ) : access.error ? (
            <div
              role="alert"
              className="max-w-lg rounded-xl border border-destructive/35 bg-destructive/5 p-6 space-y-3"
            >
              <p className="font-semibold text-foreground">
                Could not verify your workspace access.
              </p>
              <p className="text-sm text-muted-foreground">
                This may be a temporary network issue. Your subscriptions and account settings
                remain intact.
              </p>
              <div className="flex flex-wrap gap-2 pt-1">
                <Button onClick={() => access.refetch()} variant="outline" size="sm">
                  Retry verification
                </Button>
                <Button asChild variant="ghost" size="sm">
                  <Link to="/portal/products">Open products &amp; plans</Link>
                </Button>
              </div>
            </div>
          ) : requiredProduct ? (
            access.data?.allowedSlugs.some((slug) => slug === requiredProduct) ? (
              <Outlet />
            ) : (
              <ProductSelection />
            )
          ) : access.data?.allowedSlugs.length ? (
            <Outlet />
          ) : (
            <ProductSelection />
          )}
        </main>
      </div>
    </div>
  );
}
