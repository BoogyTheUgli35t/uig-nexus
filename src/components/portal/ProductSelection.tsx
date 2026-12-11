import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowRight, CreditCard, LockKeyhole, RefreshCw, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { PRODUCT_CATALOG, type BillingInterval, type ProductSlug } from "@/lib/product-catalog";
import { getProductAccess, getMySubscriptions, startProductCheckout, manageSubscription } from "@/lib/product-access.functions";
import { DIVISIONS } from "@/lib/divisions";
import { divisionPath } from "@/lib/division-paths";
import { authHeaders } from "@/lib/auth-headers";

export function ProductSelection({ compact = false }: { compact?: boolean }) {
  const [interval, setInterval] = useState<BillingInterval>("month");
  const [busy, setBusy] = useState<string | null>(null);
  const [confirmation, setConfirmation] = useState("");
  const client = useQueryClient();
  useEffect(() => { setConfirmation(new URLSearchParams(window.location.search).get("confirmation") ?? ""); }, []);
  const access = useQuery({ queryKey: ["product-access"], queryFn: async () => getProductAccess({ headers: await authHeaders() }), refetchInterval: confirmation === "pending" ? 5000 : 30000 });
  const billing = useQuery({ queryKey: ["product-subscriptions"], queryFn: async () => getMySubscriptions({ headers: await authHeaders() }), refetchInterval: confirmation === "pending" ? 5000 : false });
  async function checkout(slug: ProductSlug) {
    setBusy(slug);
    try {
      const result = await startProductCheckout({ data: { slug, interval, origin: window.location.origin }, headers: await authHeaders() });
      window.location.assign(result.url);
    } catch (error) { toast.error(error instanceof Error ? error.message : "Could not start checkout."); setBusy(null); }
  }
  async function manage(id: string) {
    setBusy(id);
    try { const result = await manageSubscription({ data: { id, origin: window.location.origin }, headers: await authHeaders() }); window.location.assign(result.url); }
    catch (error) { toast.error(error instanceof Error ? error.message : "Could not open billing."); setBusy(null); }
  }
  return <section className="space-y-6">
    {!compact && <header className="nexus-page-heading"><p className="text-xs uppercase text-gold">Your Nexus</p><h1 className="mt-2 text-3xl font-display font-semibold">Choose your next advantage.</h1><p className="mt-3 max-w-2xl text-muted-foreground">One workspace. The products your business needs. Paid access begins after payment is confirmed.</p></header>}
    {confirmation === "pending" && <div role="status" className="flex flex-wrap items-center gap-3 border-l-2 border-gold bg-surface p-4"><RefreshCw className="h-4 w-4 text-gold" /><span>Checking payment confirmation. Your workspace opens only after verification.</span><Button variant="outline" size="sm" onClick={() => { client.invalidateQueries({ queryKey: ["product-access"] }); client.invalidateQueries({ queryKey: ["product-subscriptions"] }); }}>Check again</Button></div>}
    {confirmation === "cancelled" && <p role="status" className="text-muted-foreground">Checkout was cancelled. You can choose a product when you’re ready.</p>}
    {(access.error || billing.error) && <div role="alert" className="text-destructive">Could not verify billing access. <Button variant="outline" size="sm" onClick={() => { access.refetch(); billing.refetch(); }}>Retry</Button></div>}
    <div className="flex flex-wrap items-center justify-between gap-4"><div role="group" aria-label="Billing interval" className="flex border border-border rounded-md p-1 bg-surface"><Button variant={interval === "month" ? "secondary" : "ghost"} onClick={() => setInterval("month")} aria-pressed={interval === "month"}>Monthly</Button><Button variant={interval === "year" ? "secondary" : "ghost"} onClick={() => setInterval("year")} aria-pressed={interval === "year"}>Annual · 2 months saved</Button></div><span className="text-sm text-muted-foreground inline-flex items-center gap-2"><ShieldCheck className="h-4 w-4 text-gold" /> USD base pricing · No free trial</span></div>
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{PRODUCT_CATALOG.map((product) => {
      const division = DIVISIONS.find((d) => d.slug === product.slug);
      if (!division) return null;
      const allowed = access.data?.allowedSlugs.includes(product.slug) ?? false;
      const subscription = billing.data?.subscriptions.find((s) => s.product_slug === product.slug);
      return <article key={product.slug} className={`nexus-product ${division.accentClass}`}><div className="flex items-center justify-between"><division.icon className="h-6 w-6 acc-text" /><span className="text-xs text-muted-foreground">{allowed ? "Access active" : "Subscription"}</span></div><h2 className="mt-5 text-xl font-semibold">{product.name}</h2><p className="mt-2 text-sm min-h-10 text-muted-foreground">{division.tagline}</p><p className="mt-6 text-3xl font-display font-semibold">${interval === "year" ? product.annual : product.monthly}<span className="ml-1 text-sm font-sans font-normal text-muted-foreground">/{interval === "year" ? "year" : "month"}</span></p><p className="mt-2 text-xs text-muted-foreground">{interval === "year" ? "Annual payment, renews yearly." : "Billed monthly, renews automatically."} Taxes may apply.</p><ul className="my-5 space-y-2 text-sm text-muted-foreground">{division.modules.map((m) => <li key={m.label} className="flex gap-2"><span className="acc-text">↗</span>{m.label}</li>)}</ul>
        {allowed ? <Button asChild className="w-full"><Link to={divisionPath(product.slug)}>Open workspace <ArrowRight className="ml-2 h-4 w-4" /></Link></Button> : <Button className="w-full" disabled={Boolean(busy) || billing.isLoading || access.isLoading} onClick={() => checkout(product.slug)}><CreditCard className="mr-2 h-4 w-4" />{busy === product.slug ? "Opening checkout…" : "Subscribe"}</Button>}
        {subscription && <div className="mt-4 border-t border-border pt-3 text-xs text-muted-foreground"><p>{subscription.environment === "sandbox" ? "Test · " : ""}{subscription.status.replaceAll("_", " ")}{subscription.paid_through ? ` · ${subscription.cancel_at_period_end ? "Ends" : "Paid through"} ${new Date(subscription.paid_through).toLocaleDateString()}` : ""}</p><Button variant="link" size="sm" className="px-0" onClick={() => manage(subscription.id)} disabled={busy === subscription.id}>Manage billing & cancellation</Button></div>}
      </article>;
    })}</div>
    <div className="flex gap-3 text-sm text-muted-foreground"><LockKeyhole className="mt-0.5 h-4 w-4 shrink-0" /><p>Only purchased products open. Verified UIG team assignments remain exempt within their assigned divisions. Rent, property deposits and professional services are billed separately.</p></div>
  </section>;
}