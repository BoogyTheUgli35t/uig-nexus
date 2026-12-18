import { createFileRoute, Link, redirect, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ArrowRight, Check } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { chooseDivisions } from "@/lib/onboarding.functions";
import { submitAccessRequest } from "@/lib/portal.functions";
import { authHeaders } from "@/lib/auth-headers";
import { DIVISIONS } from "@/lib/divisions";
import { NEXUS_MEDIA } from "@/lib/nexus-media";
import { PRODUCT_CATALOG } from "@/lib/product-catalog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Logo } from "@/components/site/Logo";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

type Intent = "client" | "investor" | "farmer" | "driver" | "staff";

const INTENT_OPTIONS: { value: Intent; label: string; hint: string }[] = [
  {
    value: "client",
    label: "Company / Client",
    hint: "Subscribe to division workspaces and manage your operations.",
  },
  {
    value: "investor",
    label: "Investor",
    hint: "Track holdings and returns across UIG Real Estate & ventures.",
  },
  {
    value: "farmer",
    label: "Farmer / Cooperative",
    hint: "Manage produce, land, and AgriTech program participation.",
  },
  {
    value: "driver",
    label: "Driver / Fleet partner",
    hint: "Accept and manage UIG Logistics delivery jobs.",
  },
  {
    value: "staff",
    label: "UIG team member",
    hint: "Internal staff needing division tooling access.",
  },
];

export const Route = createFileRoute("/portal/choose-division")({
  head: () => ({
    meta: [
      { title: "Choose your workspace — UIG Nexus" },
      {
        name: "description",
        content: "Select which UIG Nexus division workspaces fit your goals.",
      },
      { name: "robots", content: "noindex" },
    ],
  }),
  beforeLoad: async () => {
    if (typeof window === "undefined") return;
    const { data: sessionData } = await supabase.auth.getSession();
    if (!sessionData.session) throw redirect({ to: "/portal/signup" });
  },
  component: ChooseDivisionPage,
});

function ChooseDivisionPage() {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [intent, setIntent] = useState<Intent>("client");
  const [selectedDivisions, setSelectedDivisions] = useState<string[]>([]);
  const [primaryDivision, setPrimaryDivision] = useState<string>("");
  const [reason, setReason] = useState("");
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);
  const [requestSubmitted, setRequestSubmitted] = useState(false);

  const priceBySlug = new Map<string, number>(PRODUCT_CATALOG.map((p) => [p.slug, p.monthly]));

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      if (data.user?.email) setEmail(data.user.email);
      const meta = data.user?.user_metadata as { full_name?: string; name?: string } | undefined;
      if (meta?.full_name) setName(meta.full_name);
      else if (meta?.name) setName(meta.name);
    });
  }, []);

  const handleDivisionToggle = (slug: string) => {
    setSelectedDivisions((prev) =>
      prev.includes(slug) ? prev.filter((s) => s !== slug) : [...prev, slug],
    );
  };

  const onSubmit = async () => {
    if (selectedDivisions.length === 0) {
      toast.error("Please select at least one division");
      return;
    }
    setLoading(true);
    try {
      const headers = await authHeaders();
      await chooseDivisions({
        data: {
          divisions: selectedDivisions as never,
          primary: (primaryDivision || undefined) as never,
        },
        headers,
      });
      setDone(true);
      toast.success("Your interests are saved. Choose a subscription to open your workspace.");
      navigate({ to: "/portal/products" });
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "We couldn't save your selection. Please retry.",
      );
    } finally {
      setLoading(false);
    }
  };

  const onSubmitAccessRequest = async () => {
    setLoading(true);
    try {
      const { data: u } = await supabase.auth.getUser();
      await submitAccessRequest({
        data: {
          name,
          email,
          requested_role: intent,
          reason,
          user_id: u.user?.id ?? null,
        },
      });
      setRequestSubmitted(true);
      toast.success("Request sent to UIG administrators.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not submit request");
    } finally {
      setLoading(false);
    }
  };

  if (done) {
    return (
      <div className="min-h-dvh flex items-center justify-center p-6 bg-background">
        <main className="w-full max-w-md rounded-2xl border border-border bg-surface p-8 text-center">
          <div className="mx-auto h-12 w-12 rounded-full bg-gold/10 text-gold flex items-center justify-center">
            <Check className="h-6 w-6" aria-hidden="true" />
          </div>
          <h1 className="mt-6 font-display text-2xl font-semibold">Interests saved</h1>
          <p className="mt-3 text-sm text-muted-foreground">
            Continue to UIG Nexus products to activate your division subscriptions.
          </p>
          <div className="mt-6 flex items-center justify-center gap-3">
            <Button
              onClick={() => navigate({ to: "/portal/products" })}
              className="bg-gold text-gold-foreground hover:bg-gold/90"
            >
              Choose subscriptions <ArrowRight className="ml-2 h-4 w-4" />
            </Button>
          </div>
        </main>
      </div>
    );
  }

  if (requestSubmitted) {
    return (
      <div className="min-h-dvh flex items-center justify-center p-6 bg-background">
        <main className="w-full max-w-md rounded-2xl border border-border bg-surface p-8 text-center">
          <div className="mx-auto h-12 w-12 rounded-full bg-gold/10 text-gold flex items-center justify-center">
            <Check className="h-6 w-6" aria-hidden="true" />
          </div>
          <h1 className="mt-6 font-display text-2xl font-semibold">Request submitted</h1>
          <p className="mt-3 text-sm text-muted-foreground leading-relaxed">
            Your request for {INTENT_OPTIONS.find((o) => o.value === intent)?.label} access has been
            sent to a UIG administrator for review.
          </p>
          <div className="mt-6 flex items-center justify-center gap-3">
            <Button
              onClick={() => navigate({ to: "/portal/dashboard" })}
              className="bg-gold text-gold-foreground hover:bg-gold/90"
            >
              Go to Nexus
            </Button>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-dvh flex items-center justify-center px-5 py-12 bg-background">
      <main className="w-full max-w-4xl">
        <Logo />
        <p className="mt-8 text-xs font-medium uppercase tracking-[0.18em] text-gold">
          Workspace onboarding
        </p>
        <h1 className="mt-2 font-display text-3xl sm:text-4xl font-semibold tracking-tight">
          Configure your UIG Nexus
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Signed in as <span className="text-foreground">{email || "member"}</span>. Tell us how
          you&rsquo;ll operate so we can tailor your workspace setup.
        </p>

        <div className="mt-8 space-y-2.5">
          <Label className="text-xs uppercase tracking-[0.14em] text-muted-foreground">
            Account type
          </Label>
          <RadioGroup
            value={intent}
            onValueChange={(v) => setIntent(v as Intent)}
            className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3"
          >
            {INTENT_OPTIONS.map((opt) => (
              <label
                key={opt.value}
                className={cn(
                  "flex items-start gap-3 rounded-xl border bg-surface p-4 cursor-pointer transition-colors hover:bg-surface-elevated",
                  intent === opt.value ? "border-gold/60 bg-gold/5" : "border-border",
                )}
              >
                <RadioGroupItem value={opt.value} id={`intent-${opt.value}`} className="mt-0.5" />
                <div>
                  <div className="text-sm font-medium">{opt.label}</div>
                  <p className="mt-1 text-xs text-muted-foreground leading-relaxed">{opt.hint}</p>
                </div>
              </label>
            ))}
          </RadioGroup>
        </div>

        {intent === "client" ? (
          <>
            <div className="mt-9 flex flex-wrap items-end justify-between gap-2">
              <div>
                <h2 className="font-display text-lg font-semibold">Select your target divisions</h2>
                <p className="mt-1 text-xs text-muted-foreground">
                  Choose one or more divisions. Next, you&rsquo;ll activate subscriptions for the
                  workspaces you want to open.
                </p>
              </div>
              <span className="text-xs text-gold tabular-nums">
                {selectedDivisions.length} of {DIVISIONS.length} selected
              </span>
            </div>

            <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {DIVISIONS.map((division) => {
                const selected = selectedDivisions.includes(division.slug);
                const monthly = priceBySlug.get(division.slug);
                return (
                  <label
                    key={division.slug}
                    className={cn(
                      division.accentClass,
                      "group relative overflow-hidden rounded-xl border bg-surface cursor-pointer transition focus-within:ring-2 focus-within:ring-gold",
                      selected
                        ? "border-gold/70 bg-surface-elevated"
                        : "border-border hover:border-border/80 hover:bg-surface-elevated/60",
                    )}
                  >
                    <input
                      type="checkbox"
                      className="sr-only"
                      checked={selected}
                      onChange={() => handleDivisionToggle(division.slug)}
                    />
                    <div className="relative h-28 overflow-hidden bg-background">
                      <img
                        src={NEXUS_MEDIA[division.slug]}
                        alt={division.name}
                        loading="lazy"
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover opacity-75 transition duration-300 group-hover:scale-105"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-surface via-surface/35 to-transparent" />
                      <div
                        className={cn(
                          "absolute top-3 right-3 flex h-6 w-6 items-center justify-center rounded-full border transition",
                          selected
                            ? "border-gold bg-gold text-gold-foreground"
                            : "border-border/80 bg-background/70 text-transparent",
                        )}
                      >
                        <Check className="h-3.5 w-3.5" />
                      </div>
                    </div>
                    <div className="p-4">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <division.icon className="h-4 w-4 acc-text shrink-0" />
                          <span className="truncate font-display text-sm font-semibold">
                            {division.short}
                          </span>
                        </div>
                        {monthly !== undefined && (
                          <span className="text-xs font-medium text-gold tabular-nums shrink-0">
                            ${monthly}/mo
                          </span>
                        )}
                      </div>
                      <p className="mt-1.5 text-xs text-muted-foreground line-clamp-2 leading-relaxed">
                        {division.tagline}
                      </p>
                    </div>
                  </label>
                );
              })}
            </div>

            {selectedDivisions.length > 1 && (
              <div className="mt-6 max-w-sm space-y-2">
                <Label htmlFor="primary-workspace">Primary workspace</Label>
                <Select value={primaryDivision} onValueChange={setPrimaryDivision}>
                  <SelectTrigger id="primary-workspace">
                    <SelectValue placeholder="Select your primary workspace" />
                  </SelectTrigger>
                  <SelectContent>
                    {selectedDivisions.map((slug) => {
                      const division = DIVISIONS.find((d) => d.slug === slug);
                      return (
                        <SelectItem key={slug} value={slug}>
                          {division?.name}
                        </SelectItem>
                      );
                    })}
                  </SelectContent>
                </Select>
              </div>
            )}

            <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-6">
              <Button
                variant="outline"
                onClick={() => navigate({ to: "/portal/products" })}
                disabled={loading}
              >
                Skip to subscriptions
              </Button>
              <Button
                onClick={onSubmit}
                disabled={loading || selectedDivisions.length === 0}
                className="bg-gold text-gold-foreground hover:bg-gold/90 whitespace-nowrap"
              >
                {loading ? "Saving…" : "Continue to subscriptions"}
                {!loading && <ArrowRight className="ml-2 h-4 w-4" />}
              </Button>
            </div>
          </>
        ) : (
          <div className="mt-8 rounded-xl border border-border bg-surface p-6 space-y-4 text-left">
            <div>
              <h2 className="font-display text-base font-semibold">
                Request {INTENT_OPTIONS.find((o) => o.value === intent)?.label} access
              </h2>
              <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
                A UIG administrator will review and approve your role assignment. You can browse
                workspaces in the meantime.
              </p>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="req-name">Full name</Label>
                <input
                  id="req-name"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="req-email">Email</Label>
                <input
                  id="req-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm"
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="req-reason">Context (optional)</Label>
              <Textarea
                id="req-reason"
                rows={3}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="e.g. properties you've invested in, cooperative name, fleet size…"
              />
            </div>
            <div className="flex justify-between pt-2">
              <Button variant="outline" onClick={() => setIntent("client")} disabled={loading}>
                Back
              </Button>
              <Button
                onClick={onSubmitAccessRequest}
                disabled={loading || !name || !email}
                className="bg-gold text-gold-foreground hover:bg-gold/90"
              >
                {loading ? "Submitting…" : "Submit request"}
              </Button>
            </div>
          </div>
        )}

        <p className="mt-8 text-center text-xs text-muted-foreground">
          <Link to="/" className="hover:text-foreground">
            ← Back to UIG Nexus
          </Link>
        </p>
      </main>
    </div>
  );
}
