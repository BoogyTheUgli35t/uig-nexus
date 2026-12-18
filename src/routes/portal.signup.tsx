import { createFileRoute, Link, redirect } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ArrowRight, Check } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Logo } from "@/components/site/Logo";
import { toast } from "sonner";
import { logPortalEvent } from "@/lib/portal.functions";
import { FLAGS } from "@/lib/flags";
import { NEXUS_MEDIA } from "@/lib/nexus-media";

export const Route = createFileRoute("/portal/signup")({
  head: () => ({
    meta: [
      { title: "Create account — UIG Nexus" },
      { name: "description", content: "Create your UIG Nexus account and choose your workspaces." },
      { name: "robots", content: "noindex" },
    ],
  }),
  beforeLoad: async () => {
    if (!FLAGS.selfServeSignup) throw redirect({ to: "/portal/login" });
    if (typeof window === "undefined") return;
    const { data } = await supabase.auth.getSession();
    if (data.session) {
      const { data: divisions } = await supabase
        .from("user_divisions")
        .select("division_slug")
        .eq("user_id", data.session.user.id)
        .limit(1);
      throw redirect({
        to: (divisions?.length ?? 0) > 0 ? "/portal/dashboard" : "/portal/choose-division",
      });
    }
  },
  component: SignupPage,
});

const SIGNUP_BENEFITS = [
  "Choose any combination of the six UIG Nexus division workspaces",
  "Modular monthly or annual Stripe billing with instant portal activation",
  "Synced motion, audio, and profile preferences across devices",
] as const;

function SignupPage() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [emailSent, setEmailSent] = useState(false);

  useEffect(() => {
    // Redirects are handled in beforeLoad to prevent navigation loops.
  }, []);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: window.location.origin + "/portal/choose-division",
        data: { full_name: name },
      },
    });
    setLoading(false);
    if (error) {
      const refId = "UIG-" + Math.random().toString(36).slice(2, 8).toUpperCase();
      logPortalEvent({
        data: {
          event_type: "access_denied",
          email,
          metadata: { reason: error.message, stage: "sign_up", ref_id: refId },
        },
      }).catch(() => {});
      const friendly = /already registered|already exists/i.test(error.message)
        ? "An account with this email already exists. Try signing in."
        : /password/i.test(error.message)
          ? "Password doesn't meet requirements (min 8 characters)."
          : "We couldn't create your account. Please try again.";
      return toast.error(`${friendly} Reference: ${refId}`);
    }
    if (data.session) {
      toast.success("Account created. Welcome to UIG Nexus.");
      setTimeout(() => {
        window.location.href = "/portal/choose-division";
      }, 600);
    } else {
      setEmailSent(true);
      toast.success("Check your email to confirm your account.");
    }
  }

  async function onGoogle() {
    setLoading(true);
    const result = await lovable.auth.signInWithOAuth("google", {
      redirect_uri: window.location.origin + "/portal/signup",
    });
    if (result.error) {
      setLoading(false);
      toast.error(result.error.message ?? "Google sign-in failed");
    }
  }

  if (emailSent) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6 bg-background">
        <div className="w-full max-w-sm rounded-2xl border border-border bg-surface p-8 text-center">
          <div className="flex justify-center">
            <Logo />
          </div>
          <h1 className="mt-8 font-display text-2xl font-semibold tracking-tight">
            Check your email
          </h1>
          <p className="mt-4 text-sm text-muted-foreground leading-relaxed">
            We&rsquo;ve sent a confirmation link to{" "}
            <strong className="text-foreground">{email}</strong>.
            <br />
            Confirm your email to select your UIG Nexus workspaces.
          </p>
          <div className="mt-8">
            <Link to="/portal/login" className="text-sm text-gold hover:underline">
              Already verified? Sign in
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen grid lg:grid-cols-2 bg-background">
      <div className="hidden lg:flex relative overflow-hidden bg-surface flex-col justify-between p-12 border-r border-border">
        <img
          src={NEXUS_MEDIA["innovation-lab"]}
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
            Start with UIG Nexus
          </p>
          <h2 className="font-display text-4xl font-semibold leading-tight tracking-tight text-balance">
            Build across every sector <span className="text-gold">from one account.</span>
          </h2>
          <ul className="space-y-3 text-sm text-muted-foreground">
            {SIGNUP_BENEFITS.map((benefit) => (
              <li key={benefit} className="flex items-start gap-2.5">
                <Check className="mt-0.5 h-4 w-4 text-gold shrink-0" />
                <span>{benefit}</span>
              </li>
            ))}
          </ul>
          <p className="border-t border-border pt-5 text-xs text-muted-foreground tabular-nums">
            Workspaces from $29/month · Save with annual plans
          </p>
        </div>
      </div>

      <div className="flex items-center justify-center p-6 sm:p-12">
        <div className="w-full max-w-sm">
          <div className="lg:hidden mb-8">
            <Logo />
          </div>
          <p className="text-xs font-medium uppercase tracking-[0.18em] text-gold">New workspace</p>
          <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight">
            Create account
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Get started with UIG Nexus in under two minutes.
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
              <Label htmlFor="name">Full name</Label>
              <Input
                id="name"
                autoComplete="name"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>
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
              <Label htmlFor="password">Password</Label>
              <Input
                id="password"
                type="password"
                autoComplete="new-password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>
            <Button
              type="submit"
              disabled={loading}
              className="w-full bg-gold text-gold-foreground hover:bg-gold/90 whitespace-nowrap"
            >
              {loading ? "Creating…" : "Create Nexus account"}
              {!loading && <ArrowRight className="ml-2 h-4 w-4" />}
            </Button>
          </form>
          <p className="mt-6 text-sm text-muted-foreground text-center">
            Have an account?{" "}
            <Link to="/portal/login" className="text-gold hover:underline">
              Sign in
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
