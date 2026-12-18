import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, ArrowUpRight, Check, Clock } from "lucide-react";
import { SiteLayout } from "@/components/site/SiteLayout";
import { CTABand, PageHero, Section } from "@/components/site/sections";
import { Button } from "@/components/ui/button";
import { DIVISIONS } from "@/lib/divisions";
import { NEXUS_MEDIA } from "@/lib/nexus-media";
import { PRODUCT_CATALOG } from "@/lib/product-catalog";
import { canonical } from "@/lib/seo";

export const Route = createFileRoute("/divisions/")({
  head: () => ({
    links: [canonical("/divisions")],
    meta: [
      { title: "UIG Divisions — Six Operating Sectors on UIG Nexus" },
      {
        name: "description",
        content:
          "Explore the six operating divisions of Unified Innovations Group: Technology, AgriTech, Real Estate, Logistics, Intelligence and Innovation Lab.",
      },
      { property: "og:title", content: "UIG Divisions — UIG Nexus" },
      { property: "og:description", content: "Six divisions. One unified vision." },
    ],
  }),
  component: DivisionsPage,
});

const pricingBySlug = new Map(PRODUCT_CATALOG.map((p) => [p.slug, p]));

const divisions = DIVISIONS.map((d) => ({
  slug: d.slug,
  to: `/divisions/${d.slug}` as const,
  title: d.name,
  short: d.short,
  accentClass: d.accentClass,
  icon: d.icon,
  hero: NEXUS_MEDIA[d.slug],
  blurb: d.tagline,
  modules: d.modules,
  pricing: pricingBySlug.get(d.slug),
}));

function DivisionsPage() {
  return (
    <SiteLayout>
      <PageHero
        eyebrow="UIG Nexus Divisions"
        title={
          <>
            Six divisions. <span className="text-gold">One unified vision.</span>
          </>
        }
        subtitle="Each division focuses on a real, hard sector — and each shares the same AI spine, design language, and modular UIG Nexus workspace."
      >
        <div className="flex flex-wrap items-center gap-3">
          <Button
            asChild
            size="lg"
            className="bg-gold text-gold-foreground hover:bg-gold/90 whitespace-nowrap shrink-0"
          >
            <Link to="/portal/login">
              Enter UIG Nexus <ArrowUpRight className="ml-2 h-4 w-4" />
            </Link>
          </Button>
          <Button asChild size="lg" variant="outline" className="whitespace-nowrap shrink-0">
            <Link to="/services">View service catalogue</Link>
          </Button>
        </div>
      </PageHero>

      <Section>
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {divisions.map((d) => (
            <div
              key={d.to}
              className={`${d.accentClass} group flex flex-col overflow-hidden rounded-2xl border border-border bg-surface transition hover:acc-border-soft`}
            >
              <Link to={d.to} className="block relative h-44 overflow-hidden bg-background">
                <img
                  src={d.hero}
                  alt={d.title}
                  loading="lazy"
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover opacity-80 transition duration-500 group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-surface via-surface/35 to-transparent" />
                <div className="absolute bottom-3 left-5 inline-flex h-10 w-10 items-center justify-center rounded-xl border border-border/70 bg-background/80 acc-text backdrop-blur">
                  <d.icon className="h-5 w-5" />
                </div>
                {d.pricing && (
                  <div className="absolute bottom-3 right-5 rounded-md border border-border/70 bg-background/80 px-2.5 py-1 text-xs font-medium text-foreground backdrop-blur tabular-nums">
                    ${d.pricing.monthly}/mo
                  </div>
                )}
              </Link>

              <div className="flex flex-1 flex-col p-6">
                <Link to={d.to} className="group/title">
                  <h3 className="font-display text-xl font-semibold tracking-tight group-hover/title:text-gold transition-colors">
                    {d.title}
                  </h3>
                </Link>
                <p className="mt-2.5 text-sm text-muted-foreground leading-relaxed">{d.blurb}</p>

                <ul className="mt-5 space-y-2 border-t border-border pt-5 flex-1">
                  {d.modules.map((m) => (
                    <li key={m.label} className="flex items-center gap-2 text-xs">
                      {m.status === "live" ? (
                        <Check className="h-3.5 w-3.5 shrink-0 text-gold" aria-hidden="true" />
                      ) : (
                        <Clock
                          className="h-3.5 w-3.5 shrink-0 text-muted-foreground"
                          aria-hidden="true"
                        />
                      )}
                      <span
                        className={
                          m.status === "live" ? "text-muted-foreground" : "text-muted-foreground/60"
                        }
                      >
                        {m.label}
                      </span>
                      {m.status === "soon" && (
                        <span className="ml-auto shrink-0 text-[11px] text-muted-foreground/70">
                          In build
                        </span>
                      )}
                    </li>
                  ))}
                </ul>

                <div className="mt-6 flex items-center justify-between gap-3 border-t border-border pt-4 text-sm">
                  <Link
                    to={d.to}
                    className="inline-flex items-center font-medium text-gold hover:underline"
                  >
                    Explore division{" "}
                    <ArrowRight className="ml-1 h-4 w-4 transition group-hover:translate-x-0.5" />
                  </Link>
                  <Link
                    to="/portal/login"
                    className="text-xs text-muted-foreground hover:text-foreground transition whitespace-nowrap shrink-0"
                  >
                    Subscribe
                  </Link>
                </div>
              </div>
            </div>
          ))}
        </div>
      </Section>

      <CTABand
        title="Ready to operate on UIG Nexus?"
        subtitle="Create an account to subscribe to any division workspace, or speak with our team about an enterprise engagement."
        buttonText="Enter UIG Nexus"
        buttonTo="/portal/login"
      />
    </SiteLayout>
  );
}
