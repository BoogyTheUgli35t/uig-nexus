import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { CreditCard, AlertCircle, ArrowUpRight, ExternalLink, Layers } from "lucide-react";
import { listMyBilling, createCheckoutSession, paymentsConfigured } from "@/lib/billing.functions";
import { getMySubscriptions, manageSubscription } from "@/lib/product-access.functions";
import { DIVISIONS } from "@/lib/divisions";
import { divisionPath } from "@/lib/division-paths";
import { authHeaders } from "@/lib/auth-headers";
import {
  DataPanel,
  EmptyState,
  QueryError,
  SkeletonRows,
  StatusBadge,
} from "@/components/portal/blocks";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export const Route = createFileRoute("/_apex/portal/billing")({
  head: () => ({
    meta: [
      { title: "Billing & Subscriptions — UIG Nexus" },
      { name: "robots", content: "noindex" },
    ],
  }),
  validateSearch: (search: Record<string, unknown>): { paid?: boolean; canceled?: boolean } => ({
    paid: search.paid === "1" ? true : undefined,
    canceled: search.canceled === "1" ? true : undefined,
  }),
  component: BillingPage,
});

const naira = (kobo: number) => `₦${(kobo / 100).toLocaleString()}`;

function BillingPage() {
  const { paid, canceled } = Route.useSearch();
  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState("");
  const [creating, setCreating] = useState(false);
  const [managingId, setManagingId] = useState<string | null>(null);

  const { data: config } = useQuery({
    queryKey: ["payments-configured"],
    queryFn: async () => paymentsConfigured(),
  });

  const {
    data: subData,
    isLoading: subsLoading,
    error: subsError,
    refetch: refetchSubs,
  } = useQuery({
    queryKey: ["product-subscriptions"],
    queryFn: async () => getMySubscriptions({ headers: await authHeaders() }),
  });

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["my-billing"],
    queryFn: async () => listMyBilling({ headers: await authHeaders() }),
  });

  useEffect(() => {
    if (paid) toast.success("Payment received — thank you.");
    if (canceled) toast("Checkout canceled.");
  }, [paid, canceled]);

  async function onCreate(e: React.FormEvent) {
    e.preventDefault();
    const amountNaira = Number(amount);
    if (!description.trim() || !amountNaira || amountNaira <= 0) return;
    setCreating(true);
    try {
      const res = await createCheckoutSession({
        data: {
          description: description.trim(),
          amount_kobo: Math.round(amountNaira * 100),
          currency: "ngn",
          origin: window.location.origin,
        },
        headers: await authHeaders(),
      });
      window.location.href = res.url;
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Couldn't start checkout");
      setCreating(false);
    }
  }

  async function onManageSub(id: string) {
    setManagingId(id);
    try {
      const res = await manageSubscription({
        data: { id, origin: window.location.origin },
        headers: await authHeaders(),
      });
      window.location.assign(res.url);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not open Stripe billing portal");
      setManagingId(null);
    }
  }

  const subscriptions = subData?.subscriptions ?? [];

  return (
    <div className="max-w-4xl space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="nexus-eyebrow">Billing &amp; subscriptions</p>
          <h1 className="mt-3 text-3xl font-display font-semibold tracking-tight">
            Workspace plans &amp; invoices
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
            Manage recurring UIG Nexus product subscriptions separately from one-off project
            milestones, rent, and service invoices.
          </p>
        </div>
        <Button
          asChild
          size="sm"
          className="bg-gold text-gold-foreground hover:bg-gold/90 whitespace-nowrap shrink-0"
        >
          <Link to="/portal/products">
            Browse products <ArrowUpRight className="ml-1.5 h-4 w-4" />
          </Link>
        </Button>
      </div>

      {config && !config.configured && (
        <div className="flex items-start gap-3 rounded-xl border border-amber-500/30 bg-amber-500/5 p-4 text-sm text-amber-400">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <div>
            Stripe is not connected in this environment yet. Set{" "}
            <code className="font-mono">STRIPE_SECRET_KEY</code> and{" "}
            <code className="font-mono">STRIPE_WEBHOOK_SECRET</code> to enable live or test
            checkout.
          </div>
        </div>
      )}

      <DataPanel
        title="Product subscriptions"
        action={{ to: "/portal/products", label: "Add workspace" }}
      >
        {subsError ? (
          <QueryError error={subsError} onRetry={() => refetchSubs()} label="your subscriptions" />
        ) : subsLoading ? (
          <SkeletonRows rows={2} />
        ) : subscriptions.length === 0 ? (
          <EmptyState
            icon={Layers}
            title="No active product subscriptions"
            description="Choose any UIG Nexus division workspace to subscribe on a monthly or annual plan."
            action={
              <Button asChild size="sm" variant="outline">
                <Link to="/portal/products">Explore products</Link>
              </Button>
            }
          />
        ) : (
          <div className="divide-y divide-border">
            {subscriptions.map((sub) => {
              const div = DIVISIONS.find((d) => d.slug === sub.product_slug);
              return (
                <div
                  key={sub.id}
                  className="flex flex-wrap items-center justify-between gap-3 py-3.5 first:pt-0 last:pb-0"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      {div && <div.icon className={`h-4 w-4 ${div.accentClass} acc-text`} />}
                      <Link
                        to={div ? divisionPath(div.slug) : "/portal/products"}
                        className="text-sm font-medium hover:text-gold transition"
                      >
                        {div?.name ?? sub.product_slug}
                      </Link>
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground tabular-nums">
                      {sub.environment === "sandbox" ? "Test · " : ""}
                      {sub.billing_interval === "year" ? "Annual" : "Monthly"}
                      {sub.paid_through
                        ? ` · ${sub.cancel_at_period_end ? "Ends" : "Renews"} ${new Date(sub.paid_through).toLocaleDateString()}`
                        : ""}
                    </p>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <StatusBadge status={sub.status} />
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={managingId === sub.id}
                      onClick={() => onManageSub(sub.id)}
                    >
                      <ExternalLink className="mr-1.5 h-3.5 w-3.5" />
                      {managingId === sub.id ? "Opening…" : "Manage"}
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </DataPanel>

      <DataPanel title="Pay a service or milestone invoice">
        <form onSubmit={onCreate} className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="bill-desc">Payment reference</Label>
            <Input
              id="bill-desc"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="e.g. Consulting retainer — July"
              required
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="bill-amount">Amount (₦)</Label>
            <Input
              id="bill-amount"
              type="number"
              min={1}
              className="font-mono tabular-nums"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              required
            />
          </div>
          <Button
            type="submit"
            disabled={creating || !description.trim() || !amount}
            className="self-end bg-gold text-gold-foreground hover:bg-gold/90 whitespace-nowrap"
          >
            <CreditCard className="mr-2 h-4 w-4" />
            {creating ? "Redirecting…" : "Checkout with Stripe"}
          </Button>
        </form>
      </DataPanel>

      <DataPanel title="Transaction history">
        {error ? (
          <QueryError error={error} onRetry={() => refetch()} label="your transaction history" />
        ) : isLoading ? (
          <SkeletonRows rows={3} />
        ) : !data || data.length === 0 ? (
          <EmptyState icon={CreditCard} title="No transactions yet" />
        ) : (
          <div className="divide-y divide-border">
            {data.map((t) => (
              <div
                key={t.id}
                className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
              >
                <div className="min-w-0">
                  <div className="truncate text-sm font-medium">{t.description}</div>
                  <div className="mt-0.5 text-xs text-muted-foreground tabular-nums">
                    {new Date(t.created_at).toLocaleString()}
                    {t.division ? ` · ${t.division}` : ""}
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-3">
                  <span className="text-sm font-mono font-medium tabular-nums">
                    {naira(t.amount_kobo)}
                  </span>
                  <StatusBadge status={t.status} />
                </div>
              </div>
            ))}
          </div>
        )}
      </DataPanel>
    </div>
  );
}
