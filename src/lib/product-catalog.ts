export const PRODUCT_CATALOG = [
  { slug: "technology", name: "Technology", monthly: 49, annual: 490 },
  { slug: "agritech", name: "AgriTech", monthly: 29, annual: 290 },
  { slug: "real-estate", name: "Real Estate", monthly: 49, annual: 490 },
  { slug: "logistics", name: "Logistics", monthly: 79, annual: 790 },
  { slug: "intelligence", name: "Intelligence", monthly: 39, annual: 390 },
  { slug: "innovation-lab", name: "Innovation Lab", monthly: 29, annual: 290 },
] as const;

export type ProductSlug = (typeof PRODUCT_CATALOG)[number]["slug"];
export type BillingInterval = "month" | "year";
export function subscriptionAmount(slug: ProductSlug, interval: BillingInterval) {
  const product = PRODUCT_CATALOG.find((p) => p.slug === slug);
  if (!product) throw new Error("Unknown product");
  return (interval === "year" ? product.annual : product.monthly) * 100;
}

export function subscriptionAllowsAccess(state: {
  status: string;
  paidThrough: string | null;
  environment: string;
  requiredEnvironment: string;
}, now = Date.now()) {
  return state.environment === state.requiredEnvironment && state.status === "active" &&
    state.paidThrough !== null && Date.parse(state.paidThrough) > now;
}

export function rentalYield(price: number, monthlyRent: number, occupancy: number, annualCosts: number) {
  if (![price, monthlyRent, occupancy, annualCosts].every(Number.isFinite) || price <= 0 || monthlyRent < 0 || annualCosts < 0 || occupancy < 0 || occupancy > 100) return null;
  const income = monthlyRent * 12 * occupancy / 100;
  return { income, net: income - annualCosts, yield: (income - annualCosts) / price * 100 };
}