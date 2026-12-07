import { describe, expect, it } from "vitest";
import { subscriptionAmount, subscriptionAllowsAccess, rentalYield } from "./product-catalog";

describe("approved subscription prices", () => {
  it.each([
    ["technology", 49, 490], ["agritech", 29, 290], ["real-estate", 49, 490],
    ["logistics", 79, 790], ["intelligence", 39, 390], ["innovation-lab", 29, 290],
  ] as const)("%s has the approved monthly and annual prices", (slug, monthly, annual) => {
    expect(subscriptionAmount(slug, "month")).toBe(monthly * 100);
    expect(subscriptionAmount(slug, "year")).toBe(annual * 100);
  });
});
describe("verified paid access", () => {
  const now = Date.parse("2026-12-07T00:00:00Z");
  const active = { status: "active", paidThrough: "2027-01-07T00:00:00Z", environment: "live", requiredEnvironment: "live" };
  it("requires paid confirmation", () => expect(subscriptionAllowsAccess({ ...active, status: "incomplete" }, now)).toBe(false));
  it("blocks test payments in live access", () => expect(subscriptionAllowsAccess({ ...active, environment: "sandbox" }, now)).toBe(false));
  it("blocks expired subscriptions", () => expect(subscriptionAllowsAccess({ ...active, paidThrough: "2026-12-06T00:00:00Z" }, now)).toBe(false));
  it("suspends failed renewals", () => expect(subscriptionAllowsAccess({ ...active, status: "past_due" }, now)).toBe(false));
  it("permits active paid periods", () => expect(subscriptionAllowsAccess(active, now)).toBe(true));
});
describe("rental scenario", () => {
  it("calculates net yield from occupancy and expenses", () => expect(rentalYield(100000, 1000, 90, 1800)).toEqual({ income: 10800, net: 9000, yield: 9 }));
  it("rejects invalid occupancy", () => expect(rentalYield(100000, 1000, 101, 1800)).toBeNull());
});