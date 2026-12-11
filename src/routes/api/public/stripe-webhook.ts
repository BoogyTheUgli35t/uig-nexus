import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/public/stripe-webhook")({
  server: { handlers: { POST: async ({ request }) => {
    const { handleStripeWebhook } = await import("@/lib/stripe-webhook.server");
    return handleStripeWebhook(request);
  } } },
});
