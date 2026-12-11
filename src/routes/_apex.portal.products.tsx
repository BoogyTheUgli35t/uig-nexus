import { createFileRoute } from "@tanstack/react-router";
import { ProductSelection } from "@/components/portal/ProductSelection";
export const Route = createFileRoute("/_apex/portal/products")({
  head: () => ({ meta: [{ title: "Products & subscriptions — UIG Nexus" }, { name: "description", content: "Choose paid UIG Nexus workspaces and manage your subscriptions." }, { property: "og:title", content: "Products & subscriptions — UIG Nexus" }, { property: "og:description", content: "Choose the UIG products that power your work." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }, { name: "robots", content: "noindex" }] }),
  component: ProductSelection,
});