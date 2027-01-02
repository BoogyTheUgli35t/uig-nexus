import { auth, defineMcp } from "@lovable.dev/mcp-js";
import listDivisionsTool from "./tools/list-divisions";
import getDivisionTool from "./tools/get-division";
import { realEstateTools } from "./tools/real-estate";

const projectRef = import.meta.env["VITE_SUPABASE_PROJECT_ID"] ?? "project-ref-unset";

export default defineMcp({
  name: "uig-apex-mcp",
  title: "UIG Apex MCP",
  version: "0.2.0",
  instructions:
    "Tools for exploring United Intelligence Group (UIG). Use `list_divisions` to see all business divisions, then `get_division` for a single division's modules and details. For authorized internal Real Estate operations, use the read-only property, CRM, lease, maintenance, investor and report tools. Their results may contain unverified seeded records; do not treat them as confirmed transactions.",
  auth: auth.oauth.issuer({
    issuer: `https://${projectRef}.supabase.co/auth/v1`,
    acceptedAudiences: "authenticated",
  }),
  tools: [listDivisionsTool, getDivisionTool, ...realEstateTools],
});
