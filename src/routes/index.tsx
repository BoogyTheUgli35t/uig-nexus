import { createFileRoute } from "@tanstack/react-router";
import { NexusLanding } from "@/components/site/NexusLanding";
import { canonical } from "@/lib/seo";

export const Route = createFileRoute("/")({
  head: () => ({
    links: [canonical("/")],
    meta: [
      { title: "UIG Nexus — Unified Innovations Group" },
      {
        name: "description",
        content:
          "UIG Nexus connects Nigeria's multi-sector infrastructure across Technology, AgriTech, Real Estate, Logistics, Intelligence, and Innovation Lab.",
      },
      { property: "og:title", content: "UIG Nexus — Unified Innovations Group" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { property: "og:url", content: "https://nexus.unifiedinnovationsgroup.online/" },
      {
        property: "og:description",
        content:
          "Six sectors. One operating platform. Technology, AgriTech, Real Estate, Logistics, Intelligence, and Innovation Lab.",
      },
    ],
  }),
  component: NexusLanding,
});
