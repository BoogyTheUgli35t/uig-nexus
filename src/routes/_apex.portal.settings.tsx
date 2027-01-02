import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowRight,
  CreditCard,
  KeyRound,
  LogOut,
  Shield,
  Sliders,
  Sparkles,
  User,
  Volume2,
} from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { useExperience } from "@/components/site/ExperienceProvider";
import {
  getMySubscriptions,
  getProductAccess,
  manageSubscription,
  saveExperiencePreferences,
  saveMyProfile,
} from "@/lib/product-access.functions";
import { PRODUCT_CATALOG } from "@/lib/product-catalog";
import { authHeaders } from "@/lib/auth-headers";
import { SkeletonRows, StatusBadge } from "@/components/portal/blocks";

export const Route = createFileRoute("/_apex/portal/settings")({
  head: () => ({
    meta: [{ title: "Profile & Settings — UIG Nexus" }, { name: "robots", content: "noindex" }],
  }),
  component: SettingsPage,
});

function initialsFor(name: string, email: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (email.slice(0, 2) || "UI").toUpperCase();
}

function playPreviewTone() {
  try {
    const audio = new AudioContext();
    const oscillator = audio.createOscillator();
    const gain = audio.createGain();
    oscillator.frequency.value = 660;
    gain.gain.setValueAtTime(0.02, audio.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + 0.09);
    oscillator.connect(gain);
    gain.connect(audio.destination);
    oscillator.start();
    oscillator.stop(audio.currentTime + 0.1);
    oscillator.onended = () => {
      audio.close().catch(() => {});
    };
  } catch {
    /* Web Audio unavailable */
  }
}

function SettingsPage() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { reduced_motion, sound_enabled, setPreferences } = useExperience();

  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [roles, setRoles] = useState<string[]>([]);
  const [profileLoading, setProfileLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [profileSaved, setProfileSaved] = useState(false);
  const [profileError, setProfileError] = useState("");
  const [preferencesSaved, setPreferencesSaved] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [managingId, setManagingId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const { data } = await supabase.auth.getUser();
        const u = data.user;
        if (!u || !active) {
          if (active) setProfileLoading(false);
          return;
        }
        setEmail(u.email ?? "");
        const [{ data: prof }, { data: roleRows }] = await Promise.all([
          supabase.from("profiles").select("full_name").eq("id", u.id).maybeSingle(),
          supabase.from("user_roles").select("role").eq("user_id", u.id),
        ]);
        if (!active) return;
        setName(prof?.full_name ?? "");
        setRoles((roleRows ?? []).map((r) => String(r.role)));
      } catch {
        /* ignore profile fetch error when unconfigured */
      } finally {
        if (active) setProfileLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const { data: accessData, isLoading: accessLoading } = useQuery({
    queryKey: ["product-access"],
    queryFn: async () => getProductAccess({ headers: await authHeaders() }),
  });

  const { data: subData, isLoading: subsLoading } = useQuery({
    queryKey: ["my-subscriptions"],
    queryFn: async () => getMySubscriptions({ headers: await authHeaders() }),
  });

  const prefMutation = useMutation({
    mutationFn: async (next: { reduced_motion: boolean; sound_enabled: boolean }) =>
      saveExperiencePreferences({ data: next, headers: await authHeaders() }),
    onError: (
      err: Error,
      _vars,
      ctx?: { prev: { reduced_motion: boolean; sound_enabled: boolean } },
    ) => {
      if (ctx?.prev) setPreferences(ctx.prev);
      toast.error(err.message || "Could not save experience preferences.");
    },
    onMutate: (next) => {
      const prev = { reduced_motion, sound_enabled };
      setPreferences(next);
      return { prev };
    },
    onSuccess: () => {
      setPreferencesSaved(true);
      toast.success("Experience preferences saved");
    },
  });

  function updatePreference(patch: Partial<{ reduced_motion: boolean; sound_enabled: boolean }>) {
    const next = {
      reduced_motion: patch.reduced_motion ?? reduced_motion,
      sound_enabled: patch.sound_enabled ?? sound_enabled,
    };
    prefMutation.mutate(next);
  }

  async function onSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setProfileSaved(false);
    setProfileError("");
    try {
      await saveMyProfile({ data: { full_name: name }, headers: await authHeaders() });
      setProfileSaved(true);
      toast.success("Profile updated");
    } catch (err) {
      setProfileError(err instanceof Error ? err.message : "Could not update profile");
      toast.error(err instanceof Error ? err.message : "Could not update profile");
    } finally {
      setSaving(false);
    }
  }

  async function onManageBilling(id: string) {
    setManagingId(id);
    try {
      const { url } = await manageSubscription({
        data: { id, origin: window.location.origin },
        headers: await authHeaders(),
      });
      window.location.href = url;
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not open billing portal");
      setManagingId(null);
    }
  }

  async function onSignOut() {
    setSigningOut(true);
    try {
      await qc.cancelQueries();
      qc.clear();
      await supabase.auth.signOut();
      navigate({ to: "/portal/login", replace: true });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not sign out");
      setSigningOut(false);
    }
  }

  const allowedSlugs = accessData?.allowedSlugs ?? [];
  const allowedProducts = PRODUCT_CATALOG.filter((p) => allowedSlugs.includes(p.slug));
  const subscriptions = subData?.subscriptions ?? [];
  const productNameBySlug = new Map<string, string>(PRODUCT_CATALOG.map((p) => [p.slug, p.name]));

  return (
    <div className="mx-auto max-w-4xl space-y-8">
      <div className="border-b border-border pb-6">
        <p className="text-xs font-medium uppercase tracking-[0.18em] text-gold">
          Account &amp; preferences
        </p>
        <h1 className="mt-2 text-3xl font-display font-semibold tracking-tight">
          Profile &amp; experience
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-muted-foreground leading-relaxed">
          Manage your identity, motion and audio preferences, active Nexus subscriptions, and
          session security.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.2fr_1fr]">
        {/* Identity & editable profile */}
        <section className="rounded-xl border border-border bg-surface p-6">
          <div className="flex items-center gap-3.5">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-gold/40 bg-gold/10 font-display text-sm font-semibold text-gold">
              {initialsFor(name, email)}
            </div>
            <div className="min-w-0">
              <h2 className="truncate font-display text-base font-semibold">
                {name.trim() || "UIG Nexus Member"}
              </h2>
              <p className="truncate text-xs text-muted-foreground">
                {email || "Loading account…"}
              </p>
            </div>
          </div>

          <form onSubmit={onSaveProfile} className="mt-6 space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="settings-email">Account email</Label>
              <Input id="settings-email" value={email} disabled />
              <p className="text-xs text-muted-foreground">
                Verified login identity. Contact an administrator to change your primary email.
              </p>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="settings-name">Full name</Label>
              <Input
                id="settings-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Your full name"
                maxLength={100}
                disabled={profileLoading}
              />
            </div>
            <div className="pt-1">
              <Button
                type="submit"
                disabled={saving || profileLoading}
                className="bg-gold text-gold-foreground hover:bg-gold/90 whitespace-nowrap shrink-0"
              >
                <User className="mr-2 h-4 w-4" />
                {saving ? "Saving…" : "Save profile"}
              </Button>
            </div>
          </form>
          {profileSaved && <p role="status" className="mt-3 text-sm text-gold">Profile updated</p>}
          {profileError && <p role="alert" className="mt-3 text-sm text-destructive">{profileError}</p>}
        </section>

        {/* Read-only access & role posture */}
        <section className="flex flex-col justify-between rounded-xl border border-border bg-surface p-6">
          <div className="space-y-4">
            <div className="flex items-center gap-2">
              <Shield className="h-4 w-4 text-gold shrink-0" />
              <h2 className="font-display text-base font-semibold">Access &amp; roles</h2>
            </div>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Workspace access is enforced server-side from verified subscriptions and internal
              assignments.
            </p>

            <div className="space-y-3 border-t border-border pt-4 text-sm">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs text-muted-foreground">Assigned roles</span>
                <span className="text-xs font-medium capitalize text-right">
                  {roles.length > 0
                    ? roles.map((r) => r.replace(/_/g, " ")).join(" · ")
                    : "Customer workspace"}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs text-muted-foreground">Active divisions</span>
                <span className="text-xs font-medium text-gold tabular-nums">
                  {accessLoading ? "—" : `${allowedProducts.length} of ${PRODUCT_CATALOG.length}`}
                </span>
              </div>
              {!accessLoading && allowedProducts.length > 0 && (
                <p className="text-xs text-muted-foreground leading-relaxed">
                  {allowedProducts.map((p) => p.name).join(" · ")}
                </p>
              )}
            </div>
          </div>

          <div className="mt-6 border-t border-border pt-4">
            <Link
              to="/portal/products"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-gold hover:underline"
            >
              Browse &amp; manage workspaces <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </section>
      </div>

      {/* Motion & audio preferences */}
      <section className="rounded-xl border border-border bg-surface p-6 space-y-5">
        {preferencesSaved && <p role="status" className="text-sm text-gold">Experience preferences saved</p>}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Sliders className="h-4 w-4 text-gold shrink-0" />
            <h2 className="font-display text-base font-semibold">Experience preferences</h2>
          </div>
          <span className="text-xs text-muted-foreground">
            Synced across public and portal sessions
          </span>
        </div>

        <div className="divide-y divide-border">
          <div className="flex items-start justify-between gap-6 py-4 first:pt-0">
            <div className="space-y-1">
              <Label htmlFor="pref-reduced-motion" className="text-sm font-medium cursor-pointer">
                Reduced motion
              </Label>
              <p className="text-xs text-muted-foreground leading-relaxed max-w-xl">
                Pauses page reveal transitions and switches the 3D Nexus convergence visual to a
                still architectural view. Works alongside your operating system accessibility
                setting.
              </p>
            </div>
            <Switch
              id="pref-reduced-motion"
              checked={reduced_motion}
              disabled={prefMutation.isPending}
              onCheckedChange={(checked) => updatePreference({ reduced_motion: checked })}
            />
          </div>

          <div className="flex items-start justify-between gap-6 py-4 last:pb-0">
            <div className="space-y-1">
              <Label htmlFor="pref-sound" className="text-sm font-medium cursor-pointer">
                Subtle interaction sound
              </Label>
              <p className="text-xs text-muted-foreground leading-relaxed max-w-xl">
                Off by default. Plays a quiet acoustic confirmation tone on button interactions.
              </p>
              <div className="pt-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={playPreviewTone}
                  className="h-7 text-xs whitespace-nowrap shrink-0"
                >
                  <Volume2 className="mr-1.5 h-3.5 w-3.5" /> Preview tone
                </Button>
              </div>
            </div>
            <Switch
              id="pref-sound"
              checked={sound_enabled}
              disabled={prefMutation.isPending}
              onCheckedChange={(checked) => updatePreference({ sound_enabled: checked })}
            />
          </div>
        </div>
      </section>

      {/* Subscriptions & Billing */}
      <section className="rounded-xl border border-border bg-surface p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <CreditCard className="h-4 w-4 text-gold shrink-0" />
            <h2 className="font-display text-base font-semibold">Subscriptions &amp; billing</h2>
          </div>
          <div className="flex items-center gap-4">
            <Link
              to="/portal/products"
              className="text-xs font-medium text-gold hover:underline whitespace-nowrap shrink-0"
            >
              Add workspace
            </Link>
            <Link
              to="/portal/billing"
              className="text-xs font-medium text-muted-foreground hover:text-foreground whitespace-nowrap shrink-0"
            >
              Invoices &amp; history
            </Link>
          </div>
        </div>

        {subsLoading ? (
          <SkeletonRows rows={2} />
        ) : subscriptions.length === 0 ? (
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-dashed border-border p-4">
            <div className="space-y-1">
              <p className="text-sm font-medium">No active workspace subscriptions yet</p>
              <p className="text-xs text-muted-foreground">
                Subscribe to individual UIG Nexus divisions with monthly or annual billing.
              </p>
            </div>
            <Button
              asChild
              size="sm"
              className="bg-gold text-gold-foreground hover:bg-gold/90 whitespace-nowrap shrink-0"
            >
              <Link to="/portal/products">
                <Sparkles className="mr-1.5 h-3.5 w-3.5" /> Explore workspaces
              </Link>
            </Button>
          </div>
        ) : (
          <div className="divide-y divide-border">
            {subscriptions.map((sub) => (
              <div
                key={sub.id}
                className="flex flex-wrap items-center justify-between gap-4 py-3.5 first:pt-0 last:pb-0"
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="flex items-center gap-2.5">
                    <span className="text-sm font-medium">
                      {productNameBySlug.get(sub.product_slug) ?? sub.product_slug}
                    </span>
                    <StatusBadge status={sub.status} />
                  </div>
                  <div className="text-xs text-muted-foreground tabular-nums">
                    {sub.billing_interval === "year" ? "Annual" : "Monthly"}
                    {sub.paid_through
                      ? ` · Paid through ${new Date(sub.paid_through).toLocaleDateString()}`
                      : ""}
                    {sub.cancel_at_period_end ? " · Cancels at period end" : ""}
                  </div>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={managingId === sub.id}
                  onClick={() => onManageBilling(sub.id)}
                  className="h-8 text-xs whitespace-nowrap shrink-0"
                >
                  {managingId === sub.id ? "Opening…" : "Manage billing"}
                </Button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Session & security */}
      <section className="rounded-xl border border-border bg-surface p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <KeyRound className="h-4 w-4 text-gold shrink-0" />
              <h2 className="font-display text-base font-semibold">Security &amp; session</h2>
            </div>
            <p className="text-xs text-muted-foreground">
              Reset your password or sign out of this browser session.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <Button asChild size="sm" variant="outline" className="whitespace-nowrap shrink-0">
              <Link to="/portal/forgot-password">Reset password</Link>
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={onSignOut}
              disabled={signingOut}
              className="border-destructive/40 text-destructive hover:bg-destructive/10 hover:text-destructive whitespace-nowrap shrink-0"
            >
              <LogOut className="mr-1.5 h-3.5 w-3.5" />
              {signingOut ? "Signing out…" : "Sign out"}
            </Button>
          </div>
        </div>
      </section>
    </div>
  );
}
