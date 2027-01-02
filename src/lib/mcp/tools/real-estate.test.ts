import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ToolContext } from "@lovable.dev/mcp-js";
import { z } from "zod";
import mcp from "../index";
import {
  listProperties,
  getPropertyDetails,
  listLeads,
  getLeadActivities,
  listTenants,
  listMaintenanceRequests,
  getInvestorSummary,
  getRealEstateReports,
  realEstateTools,
} from "./real-estate";

const origin = "https://nexus-test.invalid";
const user = "10000000-0000-4000-8000-000000000001";
const id = "10000000-0000-4000-8000-000000000002";
const token = "test-only-bearer";
const key = "sb_publishable_test_only";
const context = (issuer = `${origin}/auth/v1`) =>
  ({
    isAuthenticated: () => true,
    getToken: () => token,
    getUserId: () => user,
    getIssuer: () => issuer,
  }) as unknown as ToolContext;

type Row = Record<string, unknown>;
type RequestLog = { url: URL; method: string; headers: Headers };
let calls: RequestLog[];
let tables: Record<string, Row[]>;
let entitlement: boolean;
let errors: Set<string>;
let missingCount: Set<string>;
let countOverrides: Record<string, number>;
let cap: number;

beforeEach(() => {
  vi.stubEnv("SUPABASE_URL", origin);
  vi.stubEnv("SUPABASE_PUBLISHABLE_KEY", key);
  calls = [];
  tables = {
    user_roles: [{ role: "admin" }],
    user_divisions: [],
    division_admins: [],
    properties: [{ id, title: "Test property", status: "available", price: 50 }],
    property_units: [{ id, status: "occupied", rent_amount: 5 }],
    leads: [{ id, stage: "closed", next_follow_up_date: "2027-01-01", full_name: "Test person" }],
    crm_activities: [{ id, activity_type: "call", created_at: "2027-01-01" }],
    tenants: [{ id, rent_amount: 100, payment_status: "overdue" }],
    maintenance_requests: [{ id, status: "open", priority: "urgent" }],
    investors: [{ id, amount_invested: 30, portfolio_value: 40 }],
  };
  entitlement = true;
  errors = new Set();
  missingCount = new Set();
  countOverrides = {};
  cap = Infinity;
  // Exercise the real Supabase client, but no requests leave the test process.
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const request = new Request(input, init);
      const url = new URL(request.url);
      calls.push({ url, method: request.method, headers: request.headers });
      if (url.origin !== origin) throw new Error("Unexpected network destination");
      const table = url.pathname.split("/").at(-1)!;
      if (errors.has(table))
        return Response.json({ message: "private backend error " + token }, { status: 500 });
      if (table === "can_use_product") {
        expect(await request.json()).toEqual({ _slug: "real-estate" });
        return Response.json(entitlement);
      }
      if (!(table in tables)) throw new Error("Unexpected table");
      // The fake REST backend applies range and column projection, like
      // PostgREST. Authorization is asserted separately from query results.
      const rows = tables[table];
      const offset = Number(url.searchParams.get("offset") ?? "0");
      const limit = Number(url.searchParams.get("limit") ?? String(rows.length));
      const selected = (url.searchParams.get("select") ?? "").split(",");
      const page = rows
        .slice(offset, offset + Math.min(limit, cap))
        .map((r) => Object.fromEntries(selected.filter((k) => k in r).map((k) => [k, r[k]])));
      const headers: Record<string, string> = {};
      if (!missingCount.has(table))
        headers["Content-Range"] =
          `${offset}-${offset + page.length - 1}/${countOverrides[table] ?? rows.length}`;
      return Response.json(page, { headers });
    }),
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

function callFor(table: string) {
  const call = calls.find((r) => r.url.pathname.endsWith("/" + table));
  expect(call).toBeDefined();
  return call!;
}
const page = { page: 1, page_size: 20 };
// The SDK's handler type represents optional Zod fields as required keys
// whose values may be undefined. Explicitly supply them in direct calls.
const propertyPage = {
  ...page,
  property_type: undefined,
  status: undefined,
  city: undefined,
  listing_type: undefined,
};

describe("Nexus Real Estate MCP", () => {
  it("preserves the two existing tools, registers all eight and marks them read-only", () => {
    expect(mcp.tools.map((tool) => tool.name)).toEqual([
      "list_divisions",
      "get_division",
      ...realEstateTools.map((tool) => tool.name),
    ]);
    expect(new Set(mcp.tools.map((tool) => tool.name)).size).toBe(10);
    expect(
      realEstateTools.every(
        (tool) => tool.annotations?.readOnlyHint && tool.annotations.idempotentHint,
      ),
    ).toBe(true);
  });
  it("rejects invalid limits, IDs and dates and supplies pagination defaults", () => {
    const schema = z.object(listProperties.inputSchema!);
    expect(schema.parse({})).toEqual(page);
    expect(schema.safeParse({ page_size: 51 }).success).toBe(false);
    expect(schema.safeParse({ page: 0 }).success).toBe(false);
    expect(
      z.object(getPropertyDetails.inputSchema!).safeParse({ property_id: "bad" }).success,
    ).toBe(false);
    expect(
      z.object(listLeads.inputSchema!).safeParse({ due_on_or_before: "2027-02-30" }).success,
    ).toBe(false);
  });
  it("returns auth-required without a query for unauthenticated caller", async () => {
    const result = await listProperties.handler(propertyPage, new ToolContext(undefined));
    expect(result).toMatchObject({ isError: true, structuredContent: { code: "AUTH_REQUIRED" } });
    expect(calls).toHaveLength(0);
  });
  it("does not forward bearer to a mismatched issuer", async () => {
    expect(
      await listProperties.handler(propertyPage, context("https://wrong.invalid/auth/v1")),
    ).toMatchObject({ isError: true, structuredContent: { code: "UNAVAILABLE" } });
    expect(calls).toHaveLength(0);
  });
  it("rejects a privileged Supabase key before requesting data", async () => {
    vi.stubEnv("SUPABASE_PUBLISHABLE_KEY", "sb_secret_test");
    expect(await listProperties.handler(propertyPage, context())).toMatchObject({ isError: true });
    expect(calls).toHaveLength(0);
  });
  it("requires entitlement even for admin", async () => {
    entitlement = false;
    expect(await listProperties.handler(propertyPage, context())).toMatchObject({
      isError: true,
      structuredContent: { code: "FORBIDDEN" },
    });
    expect(calls).toHaveLength(1);
  });
  it.each(["client", "investor", "tenant", "staff"])(
    "denies an unassigned %s with product entitlement",
    async (role) => {
      tables.user_roles = [{ role }];
      expect(await listProperties.handler(propertyPage, context())).toMatchObject({
        isError: true,
        structuredContent: { code: "FORBIDDEN" },
      });
      expect(calls.some((r) => r.url.pathname.endsWith("/properties"))).toBe(false);
    },
  );
  it("allows assigned staff and uses caller bearer + publishable key only", async () => {
    tables.user_roles = [{ role: "staff" }];
    tables.user_divisions = [{ id }];
    expect(await listProperties.handler(propertyPage, context())).toMatchObject({
      structuredContent: { provenance: "unverified_database_records", records: [{ id }] },
    });
    expect(callFor("user_divisions").url.searchParams.get("division_slug")).toBe("eq.real-estate");
    expect(
      calls.every(
        (r) =>
          r.headers.get("Authorization") === "Bearer " + token && r.headers.get("apikey") === key,
      ),
    ).toBe(true);
    expect(
      calls.every(
        (r) =>
          r.method === "GET" ||
          (r.method === "POST" && r.url.pathname.endsWith("/can_use_product")),
      ),
    ).toBe(true);
  });
  it("allows a Real Estate division administrator", async () => {
    tables.user_roles = [{ role: "client" }];
    tables.division_admins = [{ id }];
    expect(await listProperties.handler(propertyPage, context())).not.toHaveProperty("isError");
    expect(callFor("division_admins").url.searchParams.get("division_slug")).toBe("eq.real-estate");
    expect(callFor("division_admins").url.searchParams.get("user_id")).toBe("eq." + user);
  });
  it("does not leak backend exceptions or falsely return empty data", async () => {
    errors.add("properties");
    const result = await listProperties.handler(propertyPage, context());
    expect(result).toMatchObject({ isError: true, structuredContent: { code: "UNAVAILABLE" } });
    expect(JSON.stringify(result)).not.toContain(token);
  });
  it("fails closed on role/entitlement query error", async () => {
    errors.add("user_roles");
    expect(await listProperties.handler(propertyPage, context())).toMatchObject({ isError: true });
    expect(calls.some((r) => r.url.pathname.endsWith("/properties"))).toBe(false);
  });
  it("lists properties with stable ranges, exact counts and filters", async () => {
    tables.properties = Array.from({ length: 33 }, (_, n) => ({ id: String(n), title: "Fixture" }));
    expect(
      await listProperties.handler(
        {
          ...propertyPage,
          page: 2,
          page_size: 10,
          city: "Lagos",
          status: "available",
          property_type: "residential",
        },
        context(),
      ),
    ).toMatchObject({ structuredContent: { pagination: { total_visible: 33, next_page: 3 } } });
    const { url } = callFor("properties");
    expect(url.searchParams.get("offset")).toBe("10");
    expect(url.searchParams.get("limit")).toBe("10");
    expect(url.searchParams.get("city")).toBe("eq.Lagos");
    expect(url.searchParams.get("order")).toContain("id.asc");
  });
  it("flags missing counts and truncated pages", async () => {
    missingCount.add("properties");
    expect(await listProperties.handler(propertyPage, context())).toMatchObject({ isError: true });
    missingCount.clear();
    cap = 0;
    expect(await listProperties.handler(propertyPage, context())).toMatchObject({ isError: true });
  });
  it("returns an empty visible dataset as an observed zero with provenance", async () => {
    tables.properties = [];
    expect(await listProperties.handler(propertyPage, context())).toMatchObject({
      structuredContent: {
        records: [],
        pagination: { total_visible: 0, next_page: null },
        provenance: "unverified_database_records",
      },
    });
  });
  it("reads a property and related units and refuses a missing property", async () => {
    expect(await getPropertyDetails.handler({ ...page, property_id: id }, context())).toMatchObject(
      { structuredContent: { property: { id }, units: { records: [{ id }] } } },
    );
    expect(callFor("property_units").url.searchParams.get("property_id")).toBe("eq." + id);
    tables.properties = [];
    calls = [];
    expect(await getPropertyDetails.handler({ ...page, property_id: id }, context())).toMatchObject(
      { isError: true, structuredContent: { code: "NOT_FOUND" } },
    );
    expect(calls.some((r) => r.url.pathname.endsWith("/property_units"))).toBe(false);
  });
  it("filters follow-ups and omits contact info; checks lead visibility before activities", async () => {
    expect(
      await listLeads.handler(
        { ...page, stage: undefined, property_id: undefined, due_on_or_before: "2027-01-01" },
        context(),
      ),
    ).not.toHaveProperty("isError");
    const query = callFor("leads").url.searchParams;
    expect(query.get("next_follow_up_date")).toBe("lte.2027-01-01");
    expect(query.getAll("stage")).toEqual(["neq.closed", "neq.lost"]);
    expect(query.get("select")).not.toMatch(/email|phone|notes/);
    expect(await getLeadActivities.handler({ ...page, lead_id: id }, context())).toMatchObject({
      structuredContent: { records: [{ activity_type: "call" }] },
    });
    expect(callFor("crm_activities").url.searchParams.get("select")).not.toContain("notes");
  });
  it("returns filtered lease and maintenance queues without sensitive fields", async () => {
    expect(
      await listTenants.handler(
        {
          ...page,
          property_id: undefined,
          payment_status: "overdue",
          lease_ends_on_or_before: "2027-02-01",
        },
        context(),
      ),
    ).not.toHaveProperty("isError");
    expect(callFor("tenants").url.searchParams.get("select")).not.toMatch(
      /full_name|email|phone|document|signed_name/,
    );
    expect(callFor("tenants").url.searchParams.get("lease_end")).toBe("lte.2027-02-01");
    expect(
      await listMaintenanceRequests.handler(
        { ...page, property_id: undefined, status: undefined, priority: "urgent" },
        context(),
      ),
    ).not.toHaveProperty("isError");
    expect(callFor("maintenance_requests").url.searchParams.get("select")).not.toMatch(
      /tenant_id|staff_notes/,
    );
  });
  it("computes exact bounded multi-page aggregates", async () => {
    tables.investors = Array.from({ length: 401 }, (_, n) => ({
      id: String(n),
      amount_invested: 10,
      portfolio_value: 12,
    }));
    expect(await getInvestorSummary.handler({}, context())).toMatchObject({
      structuredContent: {
        investor_count: 401,
        recorded_amount_invested: 4010,
        recorded_portfolio_value: 4812,
      },
    });
    expect(calls.filter((r) => r.url.pathname.endsWith("/investors"))).toHaveLength(3);
  });
  it("fails instead of returning incomplete aggregate totals", async () => {
    countOverrides.investors = 6000;
    expect(await getInvestorSummary.handler({}, context())).toMatchObject({
      isError: true,
      structuredContent: { code: "REPORT_LIMIT" },
    });
    countOverrides.investors = 2;
    expect(await getInvestorSummary.handler({}, context())).toMatchObject({
      isError: true,
      structuredContent: { code: "UNAVAILABLE" },
    });
  });
  it("computes operational report and refuses misleading partial report on read error", async () => {
    expect(await getRealEstateReports.handler({}, context())).toMatchObject({
      structuredContent: {
        properties: { total: 1, recorded_listing_price_sum: 50 },
        occupancy: { occupied_percent: 100 },
        rent: { recorded_rent_amount_sum: 100, by_payment_status: { overdue: 1 } },
        pipeline: { closed_lead_percent: 100 },
        maintenance: { urgent_unresolved: 1 },
      },
    });
    errors.add("tenants");
    expect(await getRealEstateReports.handler({}, context())).toMatchObject({
      isError: true,
      structuredContent: { code: "UNAVAILABLE" },
    });
  });
});
