import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { PRODUCT_CATALOG, type ProductSlug } from "./product-catalog";

export const getProductAccess = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const results = await Promise.all(
      PRODUCT_CATALOG.map(async (p) => {
        const { data, error } = await context.supabase.rpc("can_use_product", { _slug: p.slug });
        if (error) throw new Error("Could not verify product access. Please retry.");
        return { slug: p.slug, allowed: data === true };
      }),
    );
    return { products: results, allowedSlugs: results.filter((p) => p.allowed).map((p) => p.slug) };
  });

const CheckoutInput = z.object({
  slug: z.enum([
    "technology",
    "agritech",
    "real-estate",
    "logistics",
    "intelligence",
    "innovation-lab",
  ]),
  interval: z.enum(["month", "year"]),
  origin: z.string().url(),
});

export function validateAppOrigin(origin: string) {
  const parsed = new URL(origin);
  const allowed = new Set([
    "https://nexus.unifiedinnovationsgroup.online",
    "https://uig-nexus-forge.lovable.app",
    "https://id-preview--e7f2d28c-3f58-49f2-8e1b-4904ccaa481a.lovable.app",
    "http://localhost:8080",
    "http://localhost:3000",
  ]);
  const appUrl = process.env["APP_URL"];
  if (appUrl) {
    try {
      allowed.add(new URL(appUrl).origin);
    } catch {
      /* ignore malformed APP_URL */
    }
  }
  const isPreviewHost =
    parsed.protocol === "https:" &&
    (parsed.hostname.endsWith(".run.app") || parsed.hostname.endsWith(".lovable.app"));
  if ((!allowed.has(parsed.origin) && !isPreviewHost) || parsed.origin !== origin) {
    throw new Error("Invalid checkout origin.");
  }
  return parsed.origin;
}

export const getMySubscriptions = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const [{ data: subscriptions, error }, { data: testAccount }, { data: catalog }] =
      await Promise.all([
        context.supabase
          .from("product_subscriptions")
          .select(
            "id,product_slug,status,paid_through,cancel_at_period_end,billing_interval,environment,workspace_id",
          )
          .order("created_at", { ascending: false })
          .limit(30),
        context.supabase
          .from("billing_test_accounts")
          .select("user_id")
          .eq("user_id", context.userId)
          .maybeSingle(),
        context.supabase.from("product_catalog").select("slug,sales_enabled").limit(6),
      ]);
    if (error) throw new Error(error.message);
    return {
      subscriptions: subscriptions ?? [],
      testAccount: Boolean(testAccount),
      catalog: catalog ?? [],
      confirmationConfigured: Boolean(process.env["STRIPE_WEBHOOK_SECRET"]),
    };
  });

export const startProductCheckout = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => CheckoutInput.parse(input))
  .handler(async ({ context, data }) => {
    const origin = validateAppOrigin(data.origin);
    const key = process.env["STRIPE_SECRET_KEY"];
    if (!key || !process.env["STRIPE_WEBHOOK_SECRET"])
      throw new Error("Payment confirmation is not configured yet. No charge has been made.");
    const environment =
      key.startsWith("sk_test_") || key.startsWith("rk_test_") ? "sandbox" : "live";
    const { data: product } = await context.supabase
      .from("product_catalog")
      .select("*")
      .eq("slug", data.slug)
      .single();
    if (!product) throw new Error("Product not available.");
    if (environment === "live" && !product.sales_enabled)
      throw new Error("This product is not accepting live purchases yet.");
    if (environment === "sandbox") {
      const { data: tester } = await context.supabase
        .from("billing_test_accounts")
        .select("user_id")
        .eq("user_id", context.userId)
        .maybeSingle();
      if (!tester)
        throw new Error(
          "Test checkout is restricted to verified test accounts. Test payments cannot buy live access.",
        );
    }
    const { data: current } = await context.supabase
      .from("product_subscriptions")
      .select("status")
      .eq("product_slug", data.slug)
      .eq("environment", environment)
      .in("status", ["active", "past_due", "incomplete"])
      .limit(1);
    if (current?.length)
      throw new Error("You already have a subscription for this product. Manage it from billing.");
    const { data: workspace, error: workspaceError } = await context.supabase
      .from("product_workspaces")
      .upsert({ owner_id: context.userId }, { onConflict: "owner_id" })
      .select("id")
      .single();
    if (workspaceError || !workspace) throw new Error("Could not prepare your workspace.");
    const { getStripe } = await import("@/integrations/stripe/client.server");
    const stripe = getStripe();
    const stripeProduct = await stripe.products.create(
      { name: `UIG Nexus — ${product.name}`, metadata: { uig_product: data.slug } },
      { idempotencyKey: `uig-product-${environment}-${data.slug}-v1` },
    );
    const amount = (data.interval === "year" ? product.annual_usd : product.monthly_usd) * 100;
    const price = await stripe.prices.create(
      {
        product: stripeProduct.id,
        currency: "usd",
        unit_amount: amount,
        recurring: { interval: data.interval },
      },
      { idempotencyKey: `uig-price-${environment}-${data.slug}-${data.interval}-${amount}-v1` },
    );
    const metadata = {
      workspace_id: workspace.id,
      product_slug: data.slug,
      user_id: context.userId,
      billing_interval: data.interval,
    };
    const session = await stripe.checkout.sessions.create({
      mode: "subscription",
      line_items: [{ price: price.id, quantity: 1 }],
      client_reference_id: context.userId,
      metadata,
      subscription_data: { metadata },
      success_url: `${origin}/portal/products?confirmation=pending`,
      cancel_url: `${origin}/portal/products?confirmation=cancelled`,
      ...(context.claims.email ? { customer_email: String(context.claims.email) } : {}),
    });
    if (!session.url) throw new Error("Checkout did not return a payment page.");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error: saveError } = await supabaseAdmin.from("stripe_checkout_links").insert({
      session_id: session.id,
      workspace_id: workspace.id,
      user_id: context.userId,
      product_slug: data.slug,
      environment,
      billing_interval: data.interval,
    });
    if (saveError) {
      await stripe.checkout.sessions.expire(session.id);
      throw new Error("Could not save checkout. Please retry.");
    }
    return { url: session.url };
  });

export const manageSubscription = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z.object({ id: z.string().uuid(), origin: z.string().url() }).parse(input),
  )
  .handler(async ({ context, data }) => {
    const origin = validateAppOrigin(data.origin);
    const { data: subscription } = await context.supabase
      .from("product_subscriptions")
      .select("workspace_id,stripe_customer_id,environment")
      .eq("id", data.id)
      .single();
    if (!subscription) throw new Error("Subscription not found.");
    const { data: workspace } = await context.supabase
      .from("product_workspaces")
      .select("id")
      .eq("id", subscription.workspace_id)
      .eq("owner_id", context.userId)
      .maybeSingle();
    if (!workspace) throw new Error("Only the workspace owner can manage billing.");
    const key = process.env["STRIPE_SECRET_KEY"] ?? "";
    const environment =
      key.startsWith("sk_test_") || key.startsWith("rk_test_") ? "sandbox" : "live";
    if (environment !== subscription.environment)
      throw new Error("This subscription belongs to a different payment environment.");
    const { getStripe } = await import("@/integrations/stripe/client.server");
    const session = await getStripe().billingPortal.sessions.create({
      customer: subscription.stripe_customer_id,
      return_url: `${origin}/portal/billing`,
    });
    return { url: session.url };
  });

export const saveExperiencePreferences = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z.object({ reduced_motion: z.boolean(), sound_enabled: z.boolean() }).parse(input),
  )
  .handler(async ({ context, data }) => {
    const { error } = await context.supabase
      .from("user_preferences")
      .upsert({ user_id: context.userId, ...data }, { onConflict: "user_id" });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const getExperiencePreferences = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase
      .from("user_preferences")
      .select("reduced_motion,sound_enabled")
      .eq("user_id", context.userId)
      .maybeSingle();
    if (error) throw new Error(error.message);
    return data ?? { reduced_motion: false, sound_enabled: false };
  });
