import { defineTool } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { checked, RealEstateError, withRealEstate } from "../real-estate-access";

const annotations = { readOnlyHint: true, idempotentHint: true, openWorldHint: true };
const propertyTypes = ["residential", "commercial", "land", "mixed_use"] as const;
const propertyStatuses = ["available", "reserved", "sold", "rented", "off_market"] as const;
const leadStages = ["new", "contacted", "viewing", "negotiation", "closed", "lost"] as const;
const paymentStatuses = ["current", "due", "overdue"] as const;
const maintenanceStatuses = ["open", "acknowledged", "in_progress", "resolved", "closed"] as const;
const uuid = z.string().uuid();
const date = z.iso.date();
const paging = {
  page: z.number().int().min(1).max(1000).default(1),
  page_size: z.number().int().min(1).max(50).default(20),
};
type Page = { page: number; page_size: number };
type Rows<T> = { data: T[] | null; error: unknown; count: number | null };
const start = (p: Page) => (p.page - 1) * p.page_size;
const end = (p: Page) => start(p) + p.page_size - 1;

function pageResult<T>(result: Rows<T>, p: Page) {
  const records = checked(result);
  if (
    result.count == null ||
    records.length !== Math.min(p.page_size, Math.max(0, result.count - start(p)))
  ) {
    throw new RealEstateError(
      "UNAVAILABLE",
      "Nexus could not verify pagination completeness. Retry with a smaller page.",
    );
  }
  return {
    records,
    pagination: {
      page: p.page,
      page_size: p.page_size,
      total_visible: result.count,
      next_page: p.page < 1000 && end(p) + 1 < result.count ? p.page + 1 : null,
      page_limit_reached: p.page === 1000 && end(p) + 1 < result.count,
    },
  };
}

const propertyFields =
  "id,title,property_type,listing_type,state,city,price,bedrooms,bathrooms,area_sqm,status,featured,updated_at";
const propertyDetailFields =
  `${propertyFields},address,description,amenities,year_built,land_title_type,created_at` as const;

export const listProperties = defineTool({
  name: "list_properties",
  title: "List Real Estate properties",
  description:
    "Read caller-visible Nexus property listing records. Filter by property type, status, city or listing type. Paginated; source records are not independently verified.",
  inputSchema: {
    ...paging,
    property_type: z.enum(propertyTypes).optional(),
    status: z.enum(propertyStatuses).optional(),
    city: z.string().trim().min(1).max(120).optional(),
    listing_type: z.string().trim().min(1).max(40).optional(),
  },
  annotations,
  handler: (args, ctx) =>
    withRealEstate(ctx, async (db) => {
      let q = db.from("properties").select(propertyFields, { count: "exact" });
      if (args.property_type) q = q.eq("property_type", args.property_type);
      if (args.status) q = q.eq("status", args.status);
      if (args.city) q = q.eq("city", args.city);
      if (args.listing_type) q = q.eq("listing_type", args.listing_type);
      return pageResult(
        await q.order("updated_at", { ascending: false }).order("id").range(start(args), end(args)),
        args,
      );
    }),
});

export const getPropertyDetails = defineTool({
  name: "get_property_details",
  title: "Get property and units",
  description:
    "Read one caller-visible Nexus property by ID with a bounded page of related units; does not expose tenant identities or private files.",
  inputSchema: { property_id: uuid, ...paging },
  annotations,
  handler: (args, ctx) =>
    withRealEstate(ctx, async (db) => {
      const property = await db
        .from("properties")
        .select(propertyDetailFields)
        .eq("id", args.property_id)
        .maybeSingle();
      if (property.error) checked(property);
      if (!property.data)
        throw new RealEstateError("NOT_FOUND", "Property not found or not visible to the caller.");
      const units = await db
        .from("property_units")
        .select(
          "id,property_id,unit_number,floor,bedrooms,bathrooms,area_sqm,rent_amount,status,updated_at",
          { count: "exact" },
        )
        .eq("property_id", args.property_id)
        .order("unit_number")
        .order("id")
        .range(start(args), end(args));
      return { property: property.data, units: pageResult(units, args) };
    }),
});

export const listLeads = defineTool({
  name: "list_leads",
  title: "List CRM leads and follow-ups",
  description:
    "Read caller-visible CRM pipeline and follow-up dates. Due-date filter returns non-closed/non-lost leads. Personal contact details and private notes are omitted.",
  inputSchema: {
    ...paging,
    stage: z.enum(leadStages).optional(),
    property_id: uuid.optional(),
    due_on_or_before: date.optional(),
  },
  annotations,
  handler: (args, ctx) =>
    withRealEstate(ctx, async (db) => {
      let q = db
        .from("leads")
        .select(
          "id,property_id,full_name,stage,budget_max,next_follow_up_date,created_at,updated_at",
          { count: "exact" },
        );
      if (args.stage) q = q.eq("stage", args.stage);
      if (args.property_id) q = q.eq("property_id", args.property_id);
      if (args.due_on_or_before)
        q = q
          .lte("next_follow_up_date", args.due_on_or_before)
          .neq("stage", "closed")
          .neq("stage", "lost");
      return pageResult(
        await q
          .order("next_follow_up_date", { ascending: true, nullsFirst: false })
          .order("id")
          .range(start(args), end(args)),
        args,
      );
    }),
});

export const getLeadActivities = defineTool({
  name: "get_lead_activities",
  title: "Get CRM lead activity",
  description:
    "Read caller-visible activity types and timestamps for a specific lead. No raw notes, contact info, or actions are returned/executed.",
  inputSchema: { lead_id: uuid, ...paging },
  annotations,
  handler: (args, ctx) =>
    withRealEstate(ctx, async (db) => {
      const lead = await db.from("leads").select("id").eq("id", args.lead_id).maybeSingle();
      if (lead.error) checked(lead);
      if (!lead.data)
        throw new RealEstateError("NOT_FOUND", "Lead not found or not visible to the caller.");
      return pageResult(
        await db
          .from("crm_activities")
          .select("id,lead_id,activity_type,created_at", { count: "exact" })
          .eq("lead_id", args.lead_id)
          .order("created_at", { ascending: false })
          .order("id")
          .range(start(args), end(args)),
        args,
      );
    }),
});

export const listTenants = defineTool({
  name: "list_tenants",
  title: "List tenant lease and payment statuses",
  description:
    "Read caller-visible lease dates, signature status, recorded rent and payment-status labels. Omits identities, contact details and private documents. Not a payment ledger.",
  inputSchema: {
    ...paging,
    property_id: uuid.optional(),
    payment_status: z.enum(paymentStatuses).optional(),
    lease_ends_on_or_before: date.optional(),
  },
  annotations,
  handler: (args, ctx) =>
    withRealEstate(ctx, async (db) => {
      let q = db
        .from("tenants")
        .select(
          "id,property_id,unit_id,rent_amount,payment_status,lease_start,lease_end,lease_signature_status,updated_at",
          { count: "exact" },
        );
      if (args.property_id) q = q.eq("property_id", args.property_id);
      if (args.payment_status) q = q.eq("payment_status", args.payment_status);
      if (args.lease_ends_on_or_before) q = q.lte("lease_end", args.lease_ends_on_or_before);
      return pageResult(
        await q
          .order("lease_end", { ascending: true, nullsFirst: false })
          .order("id")
          .range(start(args), end(args)),
        args,
      );
    }),
});

export const listMaintenanceRequests = defineTool({
  name: "list_maintenance_requests",
  title: "List property maintenance requests",
  description:
    "Read caller-visible maintenance work queue by property, priority and status. Omits tenant identity and private staff notes.",
  inputSchema: {
    ...paging,
    property_id: uuid.optional(),
    status: z.enum(maintenanceStatuses).optional(),
    priority: z.enum(["low", "normal", "urgent"]).optional(),
  },
  annotations,
  handler: (args, ctx) =>
    withRealEstate(ctx, async (db) => {
      let q = db
        .from("maintenance_requests")
        .select(
          "id,property_id,unit_id,category,priority,status,created_at,updated_at,resolved_at",
          { count: "exact" },
        );
      if (args.property_id) q = q.eq("property_id", args.property_id);
      if (args.status) q = q.eq("status", args.status);
      if (args.priority) q = q.eq("priority", args.priority);
      return pageResult(
        await q.order("created_at", { ascending: false }).order("id").range(start(args), end(args)),
        args,
      );
    }),
});

// Aggregate only complete, bounded, RLS-visible datasets. Stable ID ordering,
// count + uniqueness checks detect many concurrent changes, not a DB snapshot.
const MAX_REPORT_ROWS = 5000;
const BATCH = 200;
async function allRows<T extends { id: string }>(
  fetchPage: (from: number, to: number) => PromiseLike<Rows<T>>,
) {
  const rows: T[] = [];
  const ids = new Set<string>();
  let total: number | null = null;
  do {
    const result = await fetchPage(rows.length, rows.length + BATCH - 1);
    const batch = checked(result);
    if (result.count == null || (total != null && total !== result.count)) {
      throw new RealEstateError("UNAVAILABLE", "Records changed during report generation; retry.");
    }
    total = result.count;
    if (total > MAX_REPORT_ROWS)
      throw new RealEstateError(
        "REPORT_LIMIT",
        "More than 5,000 visible records in a report dataset. No incomplete totals returned; use paginated business tools.",
      );
    if (batch.length !== Math.min(BATCH, total - rows.length)) {
      throw new RealEstateError(
        "UNAVAILABLE",
        "Nexus could not verify report completeness; retry.",
      );
    }
    for (const row of batch) {
      if (ids.has(row.id))
        throw new RealEstateError(
          "UNAVAILABLE",
          "Records changed during report generation; retry.",
        );
      ids.add(row.id);
      rows.push(row);
    }
  } while (rows.length < total);
  return rows;
}

const sum = (values: number[]) => {
  if (values.some((v) => !Number.isFinite(v)))
    throw new RealEstateError("UNAVAILABLE", "Unexpected numeric values in Nexus records.");
  const total = values.reduce((a, b) => a + b, 0);
  if (!Number.isFinite(total))
    throw new RealEstateError("UNAVAILABLE", "Unexpected numeric totals in Nexus records.");
  return total;
};

function counts<T>(rows: T[], category: (row: T) => string) {
  const totals: Record<string, number> = Object.create(null);
  for (const row of rows) {
    const key = category(row);
    totals[key] = (totals[key] ?? 0) + 1;
  }
  return totals;
}
const reportNote =
  "Caller-visible records only; bounded multi-query calculation, not an atomic accounting snapshot. Amounts are recorded values, not audited assets, collections, or guaranteed returns.";

export const getInvestorSummary = defineTool({
  name: "get_investor_summary",
  title: "Get investor portfolio summary",
  description:
    "Compute totals of recorded investments and portfolio values across complete caller-visible investor records. No private investor identifiers, real distributions or audited values.",
  inputSchema: {},
  annotations,
  handler: (_args, ctx) =>
    withRealEstate(ctx, async (db) => {
      const rows = await allRows((from, to) =>
        db
          .from("investors")
          .select("id,amount_invested,portfolio_value", { count: "exact" })
          .order("id")
          .range(from, to),
      );
      return {
        investor_count: rows.length,
        recorded_amount_invested: sum(rows.map((r) => r.amount_invested)),
        recorded_portfolio_value: sum(rows.map((r) => r.portfolio_value)),
        report_note: reportNote,
      };
    }),
});

export const getRealEstateReports = defineTool({
  name: "get_real_estate_reports",
  title: "Get Real Estate operational reports",
  description:
    "Calculate caller-visible listing counts, occupancy, CRM stage counts, recorded rent amounts and maintenance status. Reports fail rather than silently truncate or substitute zero on errors.",
  inputSchema: {},
  annotations,
  handler: (_args, ctx) =>
    withRealEstate(ctx, async (db) => {
      const [properties, units, tenants, leads, maintenance] = await Promise.all([
        allRows((from, to) =>
          db
            .from("properties")
            .select("id,status,price", { count: "exact" })
            .order("id")
            .range(from, to),
        ),
        allRows((from, to) =>
          db
            .from("property_units")
            .select("id,status", { count: "exact" })
            .order("id")
            .range(from, to),
        ),
        allRows((from, to) =>
          db
            .from("tenants")
            .select("id,rent_amount,payment_status", { count: "exact" })
            .order("id")
            .range(from, to),
        ),
        allRows((from, to) =>
          db.from("leads").select("id,stage", { count: "exact" }).order("id").range(from, to),
        ),
        allRows((from, to) =>
          db
            .from("maintenance_requests")
            .select("id,status,priority", { count: "exact" })
            .order("id")
            .range(from, to),
        ),
      ]);
      const occupied = units.filter((r) => r.status === "occupied").length;
      const closed = leads.filter((r) => r.stage === "closed").length;
      return {
        properties: {
          total: properties.length,
          by_status: counts(properties, (r) => r.status),
          recorded_listing_price_sum: sum(properties.map((r) => r.price)),
        },
        occupancy: {
          total_units: units.length,
          occupied_units: occupied,
          occupied_percent: units.length ? Math.round((1000 * occupied) / units.length) / 10 : null,
        },
        rent: {
          tenant_count: tenants.length,
          recorded_rent_amount_sum: sum(tenants.map((r) => r.rent_amount)),
          by_payment_status: counts(tenants, (r) => r.payment_status),
        },
        pipeline: {
          total_leads: leads.length,
          by_stage: counts(leads, (r) => r.stage),
          closed_lead_percent: leads.length
            ? Math.round((1000 * closed) / leads.length) / 10
            : null,
        },
        maintenance: {
          total_requests: maintenance.length,
          by_status: counts(maintenance, (r) => r.status),
          urgent_unresolved: maintenance.filter(
            (r) => r.priority === "urgent" && !["resolved", "closed"].includes(r.status),
          ).length,
        },
        report_note: reportNote,
      };
    }),
});

export const realEstateTools = [
  listProperties,
  getPropertyDetails,
  listLeads,
  getLeadActivities,
  listTenants,
  listMaintenanceRequests,
  getInvestorSummary,
  getRealEstateReports,
];
