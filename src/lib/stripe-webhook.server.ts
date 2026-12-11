import type Stripe from "stripe";

type SubscriptionState = {
  id: string; customer: string | { id: string }; status: string;
  metadata: Record<string, string>; cancel_at_period_end: boolean;
  current_period_end?: number;
  items: { data: { current_period_end?: number }[] };
  latest_invoice: string | { id: string; status: string | null; paid?: boolean; payment_intent?: string | { id: string } | null; payments?: { data: { payment?: { payment_intent?: string | { id: string } } }[] } } | null;
};
const handled = new Set(["checkout.session.completed", "checkout.session.async_payment_succeeded", "checkout.session.async_payment_failed", "checkout.session.expired", "invoice.paid", "invoice.payment_succeeded", "invoice.payment_failed", "customer.subscription.updated", "customer.subscription.deleted", "charge.refunded", "charge.dispute.created", "charge.dispute.closed"]);

export async function handleStripeWebhook(request: Request) {
  const secret = process.env["STRIPE_WEBHOOK_SECRET"];
  if (!secret) return new Response("Payment confirmation is not configured", { status: 503 });
  const signature = request.headers.get("stripe-signature");
  if (!signature) return new Response("Missing signature", { status: 400 });
  const { getStripe } = await import("@/integrations/stripe/client.server");
  const stripe = getStripe();
  let event: Stripe.Event;
  try {
    event = await stripe.webhooks.constructEventAsync(await request.text(), signature, secret);
  } catch { return new Response("Invalid signature", { status: 400 }); }
  const key = process.env["STRIPE_SECRET_KEY"] ?? "";
  const isTest = key.startsWith("sk_test_") || key.startsWith("rk_test_");
  if (event.livemode === isTest) return new Response("Wrong payment environment", { status: 400 });
  if (!handled.has(event.type)) return Response.json({ received: true });
  const environment = event.livemode ? "live" : "sandbox";
  const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
  try {
    const { data: processed, error: lookupError } = await db.from("stripe_processed_events").select("event_id").eq("event_id", event.id).maybeSingle();
    if (lookupError) throw lookupError;
    if (processed) return Response.json({ received: true });
    const object = event.data.object as unknown as { id: string; subscription?: string; parent?: { subscription_details?: { subscription?: string } }; metadata?: Record<string, string>; payment_status?: string; payment_intent?: string; charge?: string; customer?: string };
    let subscriptionId = event.type.startsWith("customer.subscription.") ? object.id : object.subscription ?? object.parent?.subscription_details?.subscription;

    if (event.type.startsWith("checkout.session.")) {
      const session = await stripe.checkout.sessions.retrieve(object.id);
      subscriptionId = typeof session.subscription === "string" ? session.subscription : session.subscription?.id;
      // Legacy rent/asset payments never confer product entitlements.
      const transactionId = session.metadata?.["transaction_id"];
      if (transactionId && !subscriptionId) {
        const paid = session.payment_status === "paid";
        const failed = event.type === "checkout.session.expired" || event.type === "checkout.session.async_payment_failed";
        const { data: transaction, error } = await db.from("billing_transactions").select("id,status,related_table,related_id,stripe_session_id").eq("id", transactionId).maybeSingle();
        if (error) throw error;
        if (!transaction || transaction.stripe_session_id !== session.id) throw new Error("Unknown payment session");
        if (paid || (failed && transaction.status !== "paid")) {
          const { error: updateError } = await db.from("billing_transactions").update(paid ? { status: "paid", paid_at: new Date().toISOString(), stripe_payment_intent: typeof session.payment_intent === "string" ? session.payment_intent : session.payment_intent?.id ?? null } : { status: "failed" }).eq("id", transaction.id);
          if (updateError) throw updateError;
          if (paid && transaction.related_table === "tenants" && transaction.related_id) {
            const { error: rentError } = await db.from("tenants").update({ payment_status: "paid" }).eq("id", transaction.related_id);
            if (rentError) throw rentError;
          }
        }
      }
    }

    if (event.type.startsWith("charge.")) {
      const chargeId = event.type.startsWith("charge.dispute.") ? object.charge : object.id;
      if (!chargeId) throw new Error("Missing charge");
      const charge = await stripe.charges.retrieve(chargeId);
      const paymentIntent = typeof charge.payment_intent === "string" ? charge.payment_intent : charge.payment_intent?.id;
      if (paymentIntent) {
        const { data: transaction, error } = await db.from("billing_transactions").select("related_table,related_id").eq("stripe_payment_intent", paymentIntent).maybeSingle();
        if (error) throw error;
        if (transaction?.related_table === "product_subscriptions" && transaction.related_id) {
          const { error: revokeError } = await db.from("product_subscriptions").update({ status: "revoked", updated_at: new Date().toISOString() }).eq("id", transaction.related_id);
          if (revokeError) throw revokeError;
        }
      }
    }

    if (subscriptionId) {
      const state = await stripe.subscriptions.retrieve(subscriptionId, { expand: ["latest_invoice"] }) as unknown as SubscriptionState;
      const sessions = await stripe.checkout.sessions.list({ subscription: state.id, limit: 1 });
      const session = sessions.data[0];
      if (!session) throw new Error("Subscription checkout has not arrived");
      const { data: link, error: linkError } = await db.from("stripe_checkout_links").select("*").eq("session_id", session.id).eq("environment", environment).maybeSingle();
      if (linkError) throw linkError;
      if (!link) throw new Error("Unknown product checkout");
      const customerId = typeof state.customer === "string" ? state.customer : state.customer.id;
      const sessionCustomer = typeof session.customer === "string" ? session.customer : session.customer?.id;
      if (customerId !== sessionCustomer || state.metadata["workspace_id"] !== link.workspace_id || state.metadata["product_slug"] !== link.product_slug || session.client_reference_id !== link.user_id) throw new Error("Payment association mismatch");
      const periodEnd = state.current_period_end ?? state.items.data[0]?.current_period_end;
      const invoice = typeof state.latest_invoice === "object" ? state.latest_invoice : null;
      const confirmedPaid = invoice?.status === "paid";
      const { data: existing } = await db.from("product_subscriptions").select("id,status,paid_through").eq("stripe_subscription_id", state.id).maybeSingle();
      const blocked = existing?.status === "revoked";
      const { data: saved, error: saveError } = await db.from("product_subscriptions").upsert({ workspace_id: link.workspace_id, product_slug: link.product_slug, stripe_customer_id: customerId, stripe_subscription_id: state.id, environment, status: blocked ? "revoked" : state.status === "active" && confirmedPaid ? "active" : state.status === "active" ? "incomplete" : state.status, paid_through: confirmedPaid && periodEnd ? new Date(periodEnd * 1000).toISOString() : existing?.paid_through ?? null, cancel_at_period_end: state.cancel_at_period_end, billing_interval: link.billing_interval, updated_at: new Date().toISOString() }, { onConflict: "stripe_subscription_id" }).select("id").single();
      if (saveError || !saved) throw saveError ?? new Error("Subscription not saved");
      if (event.type.startsWith("invoice.") && invoice?.id === object.id && confirmedPaid) {
        const fullInvoice = await stripe.invoices.retrieve(invoice.id, { expand: ["payments.data.payment.payment_intent"] }) as unknown as NonNullable<Exclude<SubscriptionState["latest_invoice"], string>>;
        const intent = fullInvoice.payment_intent ?? fullInvoice.payments?.data[0]?.payment?.payment_intent;
        const intentId = typeof intent === "string" ? intent : intent?.id;
        if (intentId) {
          const { data: prior } = await db.from("billing_transactions").select("id").eq("stripe_payment_intent", intentId).maybeSingle();
          if (!prior) {
            const { error: invoiceError } = await db.from("billing_transactions").insert({ description: `UIG Nexus ${link.product_slug} subscription`, amount_kobo: (event.data.object as Stripe.Invoice).amount_paid, currency: (event.data.object as Stripe.Invoice).currency, related_table: "product_subscriptions", related_id: saved.id, status: "paid", paid_at: new Date().toISOString(), stripe_payment_intent: intentId, created_by: link.user_id });
            if (invoiceError) throw invoiceError;
          }
        }
      }
      const { error: auditError } = await db.from("portal_audit_log").insert({ user_id: link.user_id, event_type: "subscription_reconciled", metadata: { product: link.product_slug, environment, event: event.type, subscription: saved.id } });
      if (auditError) throw auditError;
    }
    const { error: processedError } = await db.from("stripe_processed_events").upsert({ event_id: event.id, event_type: event.type, environment }, { onConflict: "event_id" });
    if (processedError) throw processedError;
    return Response.json({ received: true });
  } catch {
    return new Response("Payment confirmation pending; retry required", { status: 503 });
  }
}