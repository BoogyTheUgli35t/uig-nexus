import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { getStripe, isStripeConfigured } from "@/integrations/stripe/client.server";
import { validateAppOrigin } from "@/lib/payment-origin";

export const paymentsConfigured = createServerFn({ method: "GET" }).handler(async () => ({
  configured: isStripeConfigured(),
}));

export const listMyBilling = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase
      .from("billing_transactions")
      .select(
        "id, description, amount_kobo, currency, division, status, related_table, related_id, created_at, paid_at",
      )
      .order("created_at", { ascending: false })
      .limit(100);
    if (error) throw new Error(error.message);
    return data ?? [];
  });

const CreateCheckoutSchema = z.object({
  description: z.string().trim().min(1).max(200),
  amount_kobo: z.number().int().positive(),
  currency: z.string().trim().length(3).default("ngn"),
  division: z.string().nullable().optional(),
  related_table: z.string().optional(),
  related_id: z.string().uuid().optional(),
  origin: z.string().url(),
});

export const createCheckoutSession = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => CreateCheckoutSchema.parse(i))
  .handler(async ({ context, data }) => {
    validateAppOrigin(data.origin);
    const { data: roles } = await context.supabase.from("user_roles").select("role").eq("user_id", context.userId);
    if (!roles?.some((r) => r.role === "admin" || r.role === "staff")) throw new Error("Only verified UIG staff can create manual payment requests. Use your product, rent or asset checkout.");
    if (data.related_table === "tenants" || data.related_table === "product_subscriptions") throw new Error("Use the dedicated payment flow for this record.");
    if (!process.env["STRIPE_WEBHOOK_SECRET"]) throw new Error("Payment confirmation is not configured yet.");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const stripe = getStripe(); // throws a clear "not configured" error if no key

    const { data: row, error } = await supabaseAdmin
      .from("billing_transactions")
      .insert({
        description: data.description,
        amount_kobo: data.amount_kobo,
        currency: data.currency,
        division: data.division ?? null,
        related_table: data.related_table ?? null,
        related_id: data.related_id ?? null,
        created_by: context.userId,
      })
      .select("id")
      .single();
    if (error) throw new Error(error.message);

    const session = await stripe.checkout.sessions.create({
      mode: "payment",
      line_items: [
        {
          price_data: {
            currency: data.currency,
            unit_amount: data.amount_kobo,
            product_data: { name: data.description },
          },
          quantity: 1,
        },
      ],
      success_url: `${data.origin}/portal/billing?paid=1`,
      cancel_url: `${data.origin}/portal/billing?canceled=1`,
      metadata: { transaction_id: row.id },
    });

    const { error: updErr } = await supabaseAdmin
      .from("billing_transactions")
      .update({ stripe_session_id: session.id })
      .eq("id", row.id);
    if (updErr) throw new Error(updErr.message);

    if (!session.url) throw new Error("Stripe didn't return a checkout URL.");
    return { url: session.url };
  });
