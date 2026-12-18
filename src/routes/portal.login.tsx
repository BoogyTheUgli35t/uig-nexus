import { createFileRoute, Link, redirect, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ArrowRight, ShieldCheck } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Logo } from "@/components/site/Logo";
import { toast } from "sonner";
import { logPortalEvent } from "@/lib/portal.functions";
import { getOnboardingState } from "@/lib/onboarding.functions";
import { authHeaders } from "@/lib/auth-headers";
import { DIVISIONS } from "@/lib/divisions";
import { NEXUS_CITY } from "@/lib/nexus-media";

export const Route = createFileRoute("/portal/login")({
  head: () => ({
    meta: [
      { title: "Sign in — UIG Nexus" },
      { name: "description", content: "Sign in to your UIG Nexus workspace." },
      { name: "robots", content: "noindex" },
    ],
  }),
  validateSearch: (s: Record<string, unknown>): { next?: string } =>
    typeof s["next"] === "string" ? { next: s["next"] } : {},

  beforeLoad: async ({ search }) => {
    if (typeof window === "undefined") return;
    const { data } = await supabase.auth.getSession();
    if (data.session) {
      const target = safeNext(search.next);
      if (target) throw redirect({ href: target });
      throw redirect({ to: await landingRoute() });
    }
  },
  component: LoginPage,
});

/** Only allow same-origin relative paths as a post-login return target. */
function safeNext(next?: string) {
  if (!next || !next.startsWith("/") || next.startsWith("//")) return null;
  return next;
}

async function landingRoute(): Promise<"/portal/dashboard" | "/portal/choose-division"> {
  try {
    const state = await getOnboardingState({ headers: await authHeaders() });
    return state.completed ? "/portal/dashboard" : "/portal/choose-division";
  } catch {
    return "/portal/dashboard";
  }
}

function LoginPage() {
  const navigate = useNavigate();
  const { next } = Route.useSearch();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    // Redirects are handled in beforeLoad to prevent navigation loops.
  }, []);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    setLoading(false);
    if (error) {
      const refId = "UIG-" + Math.random().toString(36).slice(2, 8).toUpperCase();
      logPortalEvent({
        data: {
          event_type: "access_denied",
          email,
          metadata: { reason: error.message, stage: "password_sign_in", ref_id: refId },
        },
      }).catch(() => {});
      const friendly = /invalid login credentials/i.test(error.message)
        ? "Email or password is incorrect."
        : /email not confirmed/i.test(error.message)
          ? "Please confirm your email before signing in."
          : "We couldn't sign you in. Please try again.";
      return toast.error(`${friendly} Reference: ${refId}`);
    }
    if (data.session) {
      toast.success("Welcome back to UIG Nexus.");
      const target = safeNext(next) ?? (await landingRoute());
      navigate({ to: target, replace: true });
    }
  }

  async function onGoogle() {
    setLoading(true);
    const target = safeNext(next);
    const result = await lovable.auth.signInWithOAuth("google", {
      redirect_uri: window.location.origin + (target ?? "/portal/signup"),
    });
    if (result.error) {
      setLoading(false);
      toast.error(result.error.message ?? "Google sign-in failed");
    }
  }

  return (
    <div className="min-h-screen grid lg:grid-cols-2 bg-background">
      <div className="hidden lg:flex relative overflow-hidden bg-surface flex-col justify-between p-12 border-r border-border">
        <img
          src={NEXUS_CITY}
          alt=""
          aria-hidden="true"
          referrerPolicy="no-referrer"
          className="absolute inset-0 h-full w-full object-cover opacity-35"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-background via-background/80 to-background/60" />

        <div className="relative">
          <Logo />
        </div>

        <div className="relative max-w-md space-y-6">
          <p className="nexus-eyebrow text-gold">
            <span className="nexus-line" aria-hidden="true" />
            UIG Nexus Portal
          </p>
          <h2 className="font-display text-4xl font-semibold leading-tight tracking-tight text-balance">
            Six operating worlds.
            <br />
            <span className="text-gold">One unified command.</span>
          </h2>
          <p className="text-sm text-muted-foreground leading-relaxed">
            Sign in to manage active division workspaces, subscriptions, team workflows, and live
            operational telemetry.
          </p>
          <div className="border-t border-border pt-5 text-xs text-muted-foreground leading-relaxed">
            {DIVISIONS.map((d) => d.short).join(" · ")}
          </div>
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <ShieldCheck className="h-4 w-4 text-gold shrink-0" />
            <span>Account-scoped access and encrypted session security</span>
          </div>
        </div>
      </div>

      <div className="flex items-center justify-center p-6 sm:p-12">
        <div className="w-full max-w-sm">
          <div className="lg:hidden mb-8">
            <Logo />
          </div>
          <p className="text-xs font-medium uppercase tracking-[0.18em] text-gold">Member access</p>
          <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight">Sign in</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Enter your credentials to open UIG Nexus.
          </p>

          <Button
            onClick={onGoogle}
            disabled={loading}
            variant="outline"
            className="mt-8 w-full whitespace-nowrap"
          >
            Continue with Google
          </Button>

          <div className="my-6 flex items-center gap-3 text-xs text-muted-foreground">
            <div className="h-px flex-1 bg-border" /> OR <div className="h-px flex-1 bg-border" />
          </div>

          <form onSubmit={onSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label htmlFor="password">Password</Label>
                <Link to="/portal/forgot-password" className="text-xs text-gold hover:underline">
                  Forgot password?
                </Link>
              </div>
              <Input
                id="password"
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>
            <Button
              type="submit"
              disabled={loading}
              className="w-full bg-gold text-gold-foreground hover:bg-gold/90 whitespace-nowrap"
            >
              {loading ? "Signing in…" : "Sign in to Nexus"}
              {!loading && <ArrowRight className="ml-2 h-4 w-4" />}
            </Button>
          </form>

          <p className="mt-6 text-sm text-muted-foreground text-center">
            New to UIG Nexus?{" "}
            <Link to="/portal/signup" className="text-gold hover:underline">
              Create an account
            </Link>
          </p>
          <p className="mt-2 text-xs text-muted-foreground text-center">
            <Link to="/" className="hover:text-foreground">
              ← Back to UIG Nexus
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
