import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  CreditCard,
  LockKeyhole,
  RefreshCw,
  ShieldCheck,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { PRODUCT_CATALOG, type BillingInterval, type ProductSlug } from "@/lib/product-catalog";
import {
  getProductAccess,
  getMySubscriptions,
  startProductCheckout,
  manageSubscription,
} from "@/lib/product-access.functions";
import { DIVISIONS } from "@/lib/divisions";
import { divisionPath } from "@/lib/division-paths";
import { authHeaders } from "@/lib/auth-headers";

export function ProductSelection({ compact = false }: { compact?: boolean }) {
  const [interval, setInterval] = useState<BillingInterval>("month");
  const [busy, setBusy] = useState<string | null>(null);
  const [confirmation, setConfirmation] = useState("");
  const client = useQueryClient();

  useEffect(() => {
    setConfirmation(new URLSearchParams(window.location.search).get("confirmation") ?? "");
  }, []);

  const access = useQuery({
    queryKey: ["product-access"],
    queryFn: async () => getProductAccess({ headers: await authHeaders() }),
    refetchInterval: confirmation === "pending" ? 5000 : 30000,
  });

  const billing = useQuery({
    queryKey: ["product-subscriptions"],
    queryFn: async () => getMySubscriptions({ headers: await authHeaders() }),
    refetchInterval: confirmation === "pending" ? 5000 : false,
  });

  async function checkout(slug: ProductSlug) {
    setBusy(slug);
    try {
      const result = await startProductCheckout({
        data: { slug, interval, origin: window.location.origin },
        headers: await authHeaders(),
      });
      window.location.assign(result.url);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not start checkout.");
      setBusy(null);
    }
  }

  async function manage(id: string) {
    setBusy(id);
    try {
      const result = await manageSubscription({
        data: { id, origin: window.location.origin },
        headers: await authHeaders(),
      });
      window.location.assign(result.url);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not open billing.");
      setBusy(null);
    }
  }

  function dismissConfirmation() {
    setConfirmation("");
    const url = new URL(window.location.href);
    url.searchParams.delete("confirmation");
    window.history.replaceState({}, "", url.pathname + url.search);
  }

  const allowedSlugs = access.data?.allowedSlugs ?? [];
  const activeDivisions = DIVISIONS.filter((d) => allowedSlugs.includes(d.slug));

  return (
    <section className="space-y-8 max-w-6xl">
      {!compact && (
        <header className="nexus-page-heading">
          <p className="nexus-eyebrow">Your Nexus</p>
          <h1 className="mt-3 text-3xl sm:text-4xl font-display font-semibold tracking-tight text-balance">
            Choose your next advantage.
          </h1>
          <p className="mt-3 max-w-2xl text-sm sm:text-base text-muted-foreground leading-relaxed">
            Subscribe only to the divisions your teams operate. Workspace access activates
            automatically once Stripe confirms payment.
          </p>
        </header>
      )}

      {confirmation === "pending" && (
        <div
          role="status"
          className="rounded-xl border border-gold/35 bg-surface p-5 flex flex-wrap items-center justify-between gap-4"
        >
          <div className="flex items-start gap-3">
            <RefreshCw className="h-4 w-4 text-gold mt-0.5 animate-spin shrink-0" />
            <div>
              <p className="text-sm font-medium text-foreground">Confirming your payment</p>
              <p className="mt-1 text-xs text-muted-foreground">
                We&rsquo;re verifying your Stripe checkout confirmation. Your workspace opens
                automatically as soon as verification completes.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                client.invalidateQueries({ queryKey: ["product-access"] });
                client.invalidateQueries({ queryKey: ["product-subscriptions"] });
              }}
            >
              Check again
            </Button>
            <Button variant="ghost" size="sm" onClick={dismissConfirmation}>
              Dismiss
            </Button>
          </div>
        </div>
      )}

      {confirmation === "cancelled" && (
        <div
          role="status"
          className="rounded-xl border border-border bg-surface p-4 flex flex-wrap items-center justify-between gap-3 text-sm text-muted-foreground"
        >
          <span>Checkout was cancelled — no charge was made. Select any workspace when ready.</span>
          <Button variant="ghost" size="sm" onClick={dismissConfirmation}>
            Dismiss
          </Button>
        </div>
      )}

      {billing.data && !billing.data.confirmationConfigured && (
        <div className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-4 flex items-start gap-3 text-sm text-amber-400">
          <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" />
          <p>
            Stripe webhook confirmation is not configured in this environment yet. New checkout
            sessions are paused until <span className="font-mono">STRIPE_SECRET_KEY</span> and{" "}
            <span className="font-mono">STRIPE_WEBHOOK_SECRET</span> are set.
          </p>
        </div>
      )}

      {(access.error || billing.error) && (
        <div
          role="alert"
          className="rounded-xl border border-destructive/35 bg-destructive/5 p-4 flex flex-wrap items-center justify-between gap-3 text-sm text-destructive"
        >
          <span>Could not verify your workspace access right now.</span>
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              access.refetch();
              billing.refetch();
            }}
          >
            Retry
          </Button>
        </div>
      )}

      {activeDivisions.length > 0 && (
        <div className="rounded-xl border border-border bg-surface p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-medium text-foreground">
              <CheckCircle2 className="h-4 w-4 text-gold" />
              Active workspace access ({activeDivisions.length} of {PRODUCT_CATALOG.length})
            </div>
            <Link to="/portal/billing" className="text-xs text-gold hover:underline">
              Billing &amp; invoices
            </Link>
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            {activeDivisions.map((d) => (
              <Link
                key={d.slug}
                to={divisionPath(d.slug)}
                className={`${d.accentClass} inline-flex items-center gap-2 rounded-lg border border-border bg-background px-3 py-1.5 text-xs font-medium text-foreground hover:acc-border-soft transition`}
              >
                <d.icon className="h-3.5 w-3.5 acc-text" />
                {d.short}
                <ArrowRight className="h-3 w-3 text-muted-foreground" />
              </Link>
            ))}
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-4">
        <div
          role="group"
          aria-label="Billing interval"
          className="inline-flex rounded-lg border border-border bg-surface p-1"
        >
          <button
            type="button"
            aria-pressed={interval === "month"}
            onClick={() => setInterval("month")}
            className={`px-3.5 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              interval === "month"
                ? "bg-surface-elevated text-foreground"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            Monthly
          </button>
          <button
            type="button"
            aria-pressed={interval === "year"}
            onClick={() => setInterval("year")}
            className={`px-3.5 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              interval === "year"
                ? "bg-surface-elevated text-foreground"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            Annual · 2 months saved
          </button>
        </div>
        <span className="text-xs text-muted-foreground inline-flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-gold shrink-0" />
          USD base pricing · Cancel anytime at period end · No free trial
        </span>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {PRODUCT_CATALOG.map((product) => {
          const division = DIVISIONS.find((d) => d.slug === product.slug);
          if (!division) return null;
          const allowed = allowedSlugs.includes(product.slug);
          const subscription = billing.data?.subscriptions.find(
            (s) => s.product_slug === product.slug,
          );
          const statusLabel = allowed
            ? "Access active"
            : subscription
              ? subscription.status.replaceAll("_", " ")
              : "Subscription";

          return (
            <article key={product.slug} className={`nexus-product ${division.accentClass}`}>
              <div className="flex items-center justify-between gap-2">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg acc-bg-soft acc-text">
                  <division.icon className="h-4.5 w-4.5" />
                </div>
                <span
                  className={`text-xs capitalize ${allowed ? "text-emerald-400 font-medium" : "text-muted-foreground"}`}
                >
                  {statusLabel}
                </span>
              </div>

              <h2 className="mt-5 text-xl font-display font-semibold">{product.name}</h2>
              <p className="mt-1.5 text-sm min-h-10 text-muted-foreground leading-relaxed">
                {division.tagline}
              </p>

              <p className="mt-5 text-3xl font-display font-semibold tabular-nums">
                ${interval === "year" ? product.annual : product.monthly}
                <span className="ml-1 text-sm font-sans font-normal text-muted-foreground">
                  /{interval === "year" ? "year" : "month"}
                </span>
              </p>
              <p className="mt-1.5 text-xs text-muted-foreground">
                {interval === "year"
                  ? "Annual billing, renews yearly."
                  : "Monthly billing, renews automatically."}{" "}
                Taxes may apply.
              </p>

              <ul className="my-5 flex-1 space-y-2 text-sm text-muted-foreground">
                {division.modules.map((m) => (
                  <li key={m.label} className="flex gap-2">
                    <span className="acc-text" aria-hidden="true">
                      ↗
                    </span>
                    <span>{m.label}</span>
                  </li>
                ))}
              </ul>

              {allowed ? (
                <Button
                  asChild
                  className="w-full bg-gold text-gold-foreground hover:bg-gold/90 whitespace-nowrap"
                >
                  <Link to={divisionPath(product.slug)}>
                    Open workspace <ArrowRight className="ml-2 h-4 w-4" />
                  </Link>
                </Button>
              ) : (
                <Button
                  className="w-full whitespace-nowrap"
                  variant="outline"
                  disabled={Boolean(busy) || billing.isLoading || access.isLoading}
                  onClick={() => checkout(product.slug)}
                >
                  <CreditCard className="mr-2 h-4 w-4" />
                  {busy === product.slug ? "Opening checkout…" : `Subscribe to ${product.name}`}
                </Button>
              )}

              {subscription && (
                <div className="mt-4 border-t border-border pt-3 text-xs text-muted-foreground space-y-1">
                  <p className="tabular-nums">
                    {subscription.environment === "sandbox" ? "Test · " : ""}
                    {subscription.status.replaceAll("_", " ")}
                    {subscription.paid_through
                      ? ` · ${subscription.cancel_at_period_end ? "Ends" : "Paid through"} ${new Date(subscription.paid_through).toLocaleDateString()}`
                      : ""}
                  </p>
                  <Button
                    variant="link"
                    size="sm"
                    className="h-auto p-0 text-gold"
                    onClick={() => manage(subscription.id)}
                    disabled={busy === subscription.id}
                  >
                    Manage billing &amp; cancellation
                  </Button>
                </div>
              )}
            </article>
          );
        })}
      </div>

      <div className="flex items-start gap-3 border-t border-border pt-6 text-xs text-muted-foreground leading-relaxed">
        <LockKeyhole className="mt-0.5 h-4 w-4 shrink-0 text-gold" />
        <p>
          Only purchased products unlock for customer accounts. Verified UIG team assignments retain
          access within their assigned divisions. Rent, property deposits, and professional services
          are billed separately.
        </p>
      </div>
    </section>
  );
}
