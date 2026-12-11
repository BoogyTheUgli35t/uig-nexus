import { createMiddleware } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { ProductSlug } from "./product-catalog";

export function requireProduct(slug: ProductSlug) {
  return createMiddleware({ type: "function" }).middleware([requireSupabaseAuth]).server(async ({ context, next }) => {
    const { data, error } = await context.supabase.rpc("can_use_product", { _slug: slug });
    if (error || data !== true) throw new Error(`Paid ${slug} access is required. Choose a subscription in Products.`);
    return next();
  });
}