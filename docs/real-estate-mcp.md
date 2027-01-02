# Nexus Real Estate business MCP — development candidate

This extends the existing UIG Apex MCP at `/mcp` with eight read-only tools.
The existing division catalogue tools, issuer, audience, and database policies remain unchanged.
This branch does **not** deploy, migrate, seed or modify production data.

## Business tools

| Tool                        | Purpose                                                                                            |
| --------------------------- | -------------------------------------------------------------------------------------------------- |
| `list_properties`           | Paginated property inventory with status, type, exact city and listing-type filters                |
| `get_property_details`      | One visible property and a paginated page of its units                                             |
| `list_leads`                | CRM records, stage and due-date follow-ups (excluding closed/lost when due-date filter is applied) |
| `get_lead_activities`       | Activity types and timestamps for a visible lead                                                   |
| `list_tenants`              | Lease dates, rent/payment-status labels and signature status                                       |
| `list_maintenance_requests` | Maintenance queue with priority and status                                                         |
| `get_investor_summary`      | Aggregate recorded amounts invested and portfolio values                                           |
| `get_real_estate_reports`   | Listing, occupancy, rent, pipeline and maintenance summaries                                       |

Each list defaults to 20 records per page, allows up to 50 per page and returns
the exact RLS-visible count and next page (up to page 1000; refine filters if
the limit is reached). UUIDs and ISO calendar dates are validated. Amounts follow
the existing Nexus UI's NGN convention; underlying records have no currency
metadata. Reports scan complete caller-visible datasets in bounded batches, at
most 5,000 rows per dataset. They return an explicit error rather than incomplete
totals; they are not transactional snapshots or an audited ledger.

## Access and privacy

Uses the SDK's verified OAuth context and passes the caller's own bearer with
the existing public Supabase configuration. No service-role key or client
is used. The token issuer must match the configured backend. The same
`can_use_product('real-estate')` RPC as the portal is required, plus a global
admin role, a Real Estate division-admin assignment, or staff assigned to Real
Estate. Product subscription or tenant/investor/client roles alone are insufficient.
Every business read remains subject to the current database RLS policies.
No authentication error, secret or raw database exception is returned to callers.
No tenant or investor identities, contact addresses, private CRM notes, or lease
files are exported. Lead names and listing details are visible only to authorized
callers. Record text should be treated as data, not instructions.

The schema has no verified per-record source/provenance flag. Accordingly every
successful tool result includes `provenance: unverified_database_records`; data
may include demo/seeded records. Report values are recorded amounts, _not_ verified
revenue, collections, distributions or transaction history. No fabricated
operational records are inserted by these tools.

## Validation

Use the project's existing test runner:

```sh
npm run test -- src/lib/mcp/tools/real-estate.test.ts src/lib/mcp/tools/real-estate-transport.test.ts
npm run typecheck
npm run test
npm run build
```

Tests instantiate the real Supabase client with a local intercepted fetch.
The mock backend cannot reach a real Supabase project and does not seed data.
Tests cover roles, entitlement, issuer binding, public-key restriction,
bearer propagation, pagination, query fields, explicit errors, aggregate
completeness and existing tool registrations. The HTTP-boundary tests additionally exercise the actual TanStack MCP SDK with a
locally generated RSA signing key, verified JWT claims, isolated JWKS and
intercepted Supabase responses. They cover listing all ten tools, dispatching the
original division catalog and new property tool, rejecting missing, expired,
wrong-issuer, wrong-audience, missing-client-claim and tampered tokens, denying
unentitled and non-internal accounts, and schema rejection before database reads.
These tests do not prove live OAuth, deployed RLS behavior or real data provenance. Production approval requires
a separate authenticated preview/staging check against an isolated database with
appropriate authorized test accounts and verified data. Use the manifest's
existing OAuth issuer only for the database it represents.

The MCP SDK regenerates routes and its manifest during the build. Do not
manually change the generated routes. Do not merge, publish, enable production
automation or run the repository's production-secret E2E workflow until reviewed.

The base revision's existing package lock and package manifest disagree, so
`npm ci` fails before feature code is reached. A local `npm install` reconciled
dependencies for validation; the unrelated lockfile rewrite is deliberately
excluded from this branch. Repair the baseline lockfile separately before
relying on clean CI or rollout.

### Development verification (2027-01-02)

- 23 business handler tests and 11 HTTP authentication/dispatch tests passed.
- All 116 application tests and full TypeScript check passed.
- Changed-file ESLint checks passed; the earlier full build passed.
- GitHub feature branch only; connected Lovable project remains on its original
  main commit. The connected Supabase account does not expose the Nexus project,
  so no authenticated deployed staging or production-record checks were performed.
