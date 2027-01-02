import { generateKeyPairSync, sign } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { auth, defineMcp } from "@lovable.dev/mcp-js";
import { createTanStackMcpHandler } from "@lovable.dev/mcp-js/stacks/tanstack";
import mcp from "../index";

// Exercise the real MCP SDK, including JWT signature verification, dispatch,
// schema parsing and Supabase requests. No request leaves this test process.
const origin = "https://nexus-stage.invalid";
const issuer = `${origin}/auth/v1`;
const endpoint = "https://nexus-mcp-stage.invalid/mcp";
const user = "10000000-0000-4000-8000-000000000001";
const property = "10000000-0000-4000-8000-000000000002";
const { privateKey, publicKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
const jwk = {
  ...publicKey.export({ format: "jwk" }),
  kid: "local-test-key",
  alg: "RS256",
  use: "sig",
};
const encode = (object: object) => Buffer.from(JSON.stringify(object)).toString("base64url");
function bearer(overrides: Record<string, unknown> = {}) {
  const claims = {
    iss: issuer,
    aud: "authenticated",
    sub: user,
    exp: Math.floor(Date.now() / 1000) + 600,
    client_id: "local-test-client",
    ...overrides,
  };
  const message = `${encode({ alg: "RS256", typ: "JWT", kid: jwk.kid })}.${encode(claims)}`;
  return `${message}.${sign("RSA-SHA256", Buffer.from(message), privateKey).toString("base64url")}`;
}

const handler = createTanStackMcpHandler(
  defineMcp({
    ...mcp,
    auth: auth.oauth.issuer({
      issuer,
      acceptedAudiences: "authenticated",
      jwksUri: `${issuer}/.well-known/jwks.json`,
    }),
    metrics: false,
  }),
  { resourcePath: "/mcp", metadataPath: "/.well-known/oauth-protected-resource" },
);

let role: string;
let entitled: boolean;
let reads: Request[];
let requests: URL[];
beforeEach(() => {
  vi.stubEnv("SUPABASE_URL", origin);
  vi.stubEnv("SUPABASE_PUBLISHABLE_KEY", "sb_publishable_local_test");
  role = "admin";
  entitled = true;
  reads = [];
  requests = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const request = new Request(input, init);
      const url = new URL(request.url);
      requests.push(url);
      if (url.origin !== origin) throw new Error("Unexpected network request");
      if (url.pathname === "/auth/v1/.well-known/jwks.json") return Response.json({ keys: [jwk] });
      reads.push(request);
      if (url.pathname === "/rest/v1/rpc/can_use_product") {
        expect(await request.json()).toEqual({ _slug: "real-estate" });
        return Response.json(entitled);
      }
      if (url.pathname === "/rest/v1/user_roles") return Response.json([{ role }]);
      if (url.pathname === "/rest/v1/division_admins" || url.pathname === "/rest/v1/user_divisions")
        return Response.json([]);
      if (url.pathname === "/rest/v1/properties") {
        expect(request.method).toBe("GET");
        return Response.json([{ id: property, title: "Isolated test property" }], {
          headers: { "Content-Range": "0-0/1" },
        });
      }
      throw new Error("Unexpected fixture path");
    }),
  );
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

function rpc(method: string, params: object, token?: string) {
  return handler({
    request: new Request(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json, text/event-stream",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
    }),
  });
}

async function payload(response: Response) {
  expect(response.status).toBe(200);
  const body = await response.text();
  if (response.headers.get("content-type")?.includes("text/event-stream")) {
    const data = body.split("\n").find((line) => line.startsWith("data: "));
    if (!data) throw new Error("Missing JSON-RPC response");
    return JSON.parse(data.slice(6));
  }
  return JSON.parse(body);
}

describe("Real Estate MCP HTTP boundary", () => {
  it("rejects missing bearer before any database query", async () => {
    const result = await rpc("tools/list", {});
    expect(result.status).toBe(401);
    expect(result.headers.get("www-authenticate")).toContain("Bearer");
    expect(reads).toHaveLength(0);
  });
  it.each([
    { iss: "https://another.invalid/auth/v1" },
    { aud: "wrong-audience" },
    { exp: 1 },
    { client_id: null },
  ])("rejects invalid signed claims %j", async (claims) => {
    expect((await rpc("tools/list", {}, bearer(claims))).status).toBe(401);
    expect(reads).toHaveLength(0);
  });
  it("rejects a signature changed after signing", async () => {
    const token = bearer();
    const split = token.split(".");
    split[2] = (split[2][0] === "A" ? "B" : "A") + split[2].slice(1);
    expect((await rpc("tools/list", {}, split.join("."))).status).toBe(401);
    expect(reads).toHaveLength(0);
  });
  it("lists all ten tools and preserves existing catalog dispatch", async () => {
    const token = bearer();
    const result = await payload(await rpc("tools/list", {}, token));
    expect(result.result.tools.map((item: { name: string }) => item.name).sort()).toEqual(
      mcp.tools.map((tool) => tool.name).sort(),
    );
    const original = await payload(
      await rpc("tools/call", { name: "get_division", arguments: { slug: "real-estate" } }, token),
    );
    expect(original.result.structuredContent.division.slug).toBe("real-estate");
    expect(reads).toHaveLength(0);
  });
  it("dispatches a valid signed caller to the database with its exact bearer", async () => {
    const token = bearer();
    const response = await payload(
      await rpc("tools/call", { name: "list_properties", arguments: {} }, token),
    );
    expect(response.result.structuredContent.records).toEqual([
      { id: property, title: "Isolated test property" },
    ]);
    expect(response.result.structuredContent.provenance).toBe("unverified_database_records");
    expect(response.result.structuredContent.pagination).toMatchObject({
      page: 1,
      page_size: 20,
      total_visible: 1,
    });
    expect(reads.length).toBe(3);
    for (const read of reads) expect(read.headers.get("authorization")).toBe(`Bearer ${token}`);
    expect(requests.every((url) => url.origin === origin)).toBe(true);
  });
  it("denies an entitled external client before reading business records", async () => {
    role = "client";
    const result = await payload(
      await rpc("tools/call", { name: "list_properties", arguments: {} }, bearer()),
    );
    expect(result.result.isError).toBe(true);
    expect(result.result.structuredContent.code).toBe("FORBIDDEN");
    expect(reads.some((read) => new URL(read.url).pathname === "/rest/v1/properties")).toBe(false);
  });
  it("denies an internal user without product entitlement", async () => {
    entitled = false;
    const result = await payload(
      await rpc("tools/call", { name: "list_properties", arguments: {} }, bearer()),
    );
    expect(result.result.isError).toBe(true);
    expect(result.result.structuredContent.code).toBe("FORBIDDEN");
    expect(reads).toHaveLength(1);
  });
  it("rejects invalid pagination over the protocol before database access", async () => {
    const result = await payload(
      await rpc("tools/call", { name: "list_properties", arguments: { page_size: 999 } }, bearer()),
    );
    expect(Boolean(result.error || result.result?.isError)).toBe(true);
    expect(reads).toHaveLength(0);
  });
});
