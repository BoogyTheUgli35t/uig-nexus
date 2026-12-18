import { lazy, Suspense, useState, type KeyboardEvent } from "react";
import { ClientOnly, Link } from "@tanstack/react-router";
import { motion, useReducedMotion } from "motion/react";
import {
  ArrowRight,
  ArrowUpRight,
  Pause,
  Play,
  ShieldCheck,
  SlidersHorizontal,
} from "lucide-react";
import { SiteLayout } from "./SiteLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { DIVISIONS } from "@/lib/divisions";
import { NEXUS_CITY, NEXUS_MEDIA } from "@/lib/nexus-media";
import { PRODUCT_CATALOG, rentalYield, type BillingInterval } from "@/lib/product-catalog";
import { useExperience } from "./ExperienceProvider";

const Scene = lazy(() => import("./NexusScene"));

const DIVISION_LINKS = [
  "/divisions/technology",
  "/divisions/agritech",
  "/divisions/real-estate",
  "/divisions/logistics",
  "/divisions/intelligence",
  "/divisions/innovation-lab",
] as const;

const SCENARIO_PRESETS = [
  { label: "Lagos Residential", price: 150000, rent: 1500, occupancy: 90, costs: 3000 },
  { label: "Abuja Executive", price: 280000, rent: 2650, occupancy: 88, costs: 5400 },
  { label: "Commercial Mixed-Use", price: 540000, rent: 5400, occupancy: 92, costs: 11200 },
] as const;

const EASE_LUXURY = [0.16, 1, 0.3, 1] as const;

export function NexusLanding() {
  const [selected, setSelected] = useState(0);
  const [paused, setPaused] = useState(false);
  const [interval, setInterval] = useState<BillingInterval>("month");
  const systemReduced = useReducedMotion();
  const experience = useExperience();
  const reduced = Boolean(systemReduced) || experience.reduced_motion;
  const division = DIVISIONS[selected] ?? DIVISIONS[0]!;

  const [price, setPrice] = useState(150000);
  const [rent, setRent] = useState(1500);
  const [occupancy, setOccupancy] = useState(90);
  const [costs, setCosts] = useState(3000);
  const result = rentalYield(price, rent, occupancy, costs);

  function handleTabKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    if (event.key === "ArrowRight") {
      event.preventDefault();
      const next = (index + 1) % DIVISIONS.length;
      setSelected(next);
      document.getElementById(`sector-tab-${DIVISIONS[next]!.slug}`)?.focus();
    } else if (event.key === "ArrowLeft") {
      event.preventDefault();
      const prev = (index - 1 + DIVISIONS.length) % DIVISIONS.length;
      setSelected(prev);
      document.getElementById(`sector-tab-${DIVISIONS[prev]!.slug}`)?.focus();
    }
  }

  return (
    <SiteLayout>
      {/* Hero */}
      <section className="nexus-hero">
        <img
          src={NEXUS_CITY}
          alt="Concept of a future Nigerian coastal innovation district"
          width={1792}
          height={1008}
          fetchPriority="high"
          referrerPolicy="no-referrer"
          className="nexus-hero-image"
        />
        <div className="nexus-hero-shade" />
        <div className="nexus-hero-content mx-auto max-w-7xl px-5 sm:px-8">
          <motion.div
            initial={reduced ? false : { opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, ease: EASE_LUXURY }}
            className="max-w-3xl"
          >
            <p className="nexus-eyebrow">
              <span className="nexus-line" aria-hidden="true" />
              Built for what comes next
            </p>
            <h1 className="mt-6 font-display text-5xl sm:text-7xl lg:text-[92px] font-semibold tracking-[-0.04em] leading-[1.0] text-balance">
              UIG Nexus<span className="text-gold">.</span>
            </h1>
            <p className="mt-5 font-display text-2xl sm:text-4xl font-medium tracking-tight text-balance">
              The future isn&rsquo;t far away.
              <br />
              <span className="text-gold">It&rsquo;s what you build today.</span>
            </p>
            <p className="mt-6 max-w-xl text-base sm:text-lg text-muted-foreground leading-relaxed">
              Connect the intelligence of your business to the world it moves. Six sectors. One
              operating platform for technology, agriculture, real estate, logistics, AI, and
              venture incubation.
            </p>
            <div className="mt-9 flex flex-wrap items-center gap-3">
              <Button asChild size="lg" className="nexus-button whitespace-nowrap shrink-0">
                <Link to="/portal/login">
                  Enter UIG Nexus <ArrowUpRight className="ml-2 h-4 w-4" />
                </Link>
              </Button>
              <Button asChild size="lg" variant="outline" className="whitespace-nowrap shrink-0">
                <Link to="/divisions">
                  Explore the divisions <ArrowRight className="ml-2 h-4 w-4" />
                </Link>
              </Button>
            </div>
          </motion.div>

          <div className="mt-16 flex flex-wrap items-center justify-between gap-4 border-t border-border pt-5 text-xs tracking-wide text-muted-foreground">
            <div className="flex flex-wrap items-center gap-3">
              <span>Lagos</span>
              <span aria-hidden="true">·</span>
              <span>36 Nigerian States</span>
              <span aria-hidden="true">·</span>
              <span>Six Operating Divisions</span>
            </div>
            <span className="text-gold">Technology meets the tangible</span>
          </div>
        </div>
        <span className="nexus-concept-label">
          Future infrastructure concept · AI-generated imagery
        </span>
      </section>

      {/* 01. The convergence + interactive Three.js schematic */}
      <section className="nexus-section mx-auto max-w-7xl px-5 sm:px-8">
        <div className="grid gap-10 lg:grid-cols-[1fr_1.15fr] items-center">
          <motion.div
            initial={reduced ? false : { opacity: 0, y: 12 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.25 }}
            transition={{ duration: 0.4, ease: EASE_LUXURY }}
          >
            <p className="nexus-eyebrow text-gold">01. The convergence</p>
            <h2 className="mt-4 text-3xl sm:text-5xl font-display font-semibold tracking-tight leading-tight text-balance">
              The physical world.
              <br />A sharper intelligence.
            </h2>
            <p className="mt-5 text-muted-foreground max-w-lg leading-relaxed">
              Projects, properties, farms, fleets, and new ventures shouldn&rsquo;t operate in
              isolation. UIG Nexus brings them into one clear operating workspace—so leadership and
              clients see what matters and act with confidence.
            </p>
            <div className="mt-7 flex items-start gap-3 text-sm text-muted-foreground">
              <ShieldCheck className="h-5 w-5 text-gold shrink-0 mt-0.5" />
              <p>
                Purpose-built workspaces, account-scoped access, and modular subscriptions that
                scale with each division you run.
              </p>
            </div>
            <div className="mt-7 flex flex-wrap gap-2" role="group" aria-label="Focus sector node">
              {DIVISIONS.map((d, idx) => (
                <button
                  key={d.slug}
                  type="button"
                  onClick={() => setSelected(idx)}
                  className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 border ${
                    selected === idx
                      ? "border-gold/50 bg-gold/10 text-foreground"
                      : "border-border bg-surface/50 text-muted-foreground hover:text-foreground hover:border-border"
                  }`}
                >
                  {d.short}
                </button>
              ))}
            </div>
          </motion.div>

          <div className="nexus-scene-panel">
            <div className="flex items-center justify-between px-6 pt-5 text-xs text-muted-foreground">
              <span>
                Six-sector connection schematic · Focus:{" "}
                <span className="text-foreground font-medium">{division.short}</span>
              </span>
              <Button
                variant="ghost"
                size="sm"
                aria-label={paused ? "Play scene motion" : "Pause scene motion"}
                onClick={() => setPaused(!paused)}
              >
                {paused ? <Play className="h-4 w-4" /> : <Pause className="h-4 w-4" />}
              </Button>
            </div>
            <div className="h-[310px] sm:h-[390px]">
              <ClientOnly
                fallback={
                  <img
                    src={NEXUS_CITY}
                    alt="Future infrastructure concept"
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover opacity-50"
                  />
                }
              >
                <Suspense
                  fallback={
                    <img
                      src={NEXUS_CITY}
                      alt="Future infrastructure concept"
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover opacity-50"
                    />
                  }
                >
                  <Scene paused={paused || reduced} activeIndex={selected} />
                </Suspense>
              </ClientOnly>
            </div>
            <p className="px-6 pb-5 text-xs text-muted-foreground">
              Illustrative sector schematic — not live operational telemetry.
            </p>
          </div>
        </div>
      </section>

      {/* 02. Interactive Six-Division Command Deck */}
      <section className="nexus-section border-y border-border bg-surface/35">
        <div className="mx-auto max-w-7xl px-5 sm:px-8">
          <div className="flex flex-wrap justify-between gap-6 items-end">
            <div>
              <p className="nexus-eyebrow text-gold">02. Choose your command</p>
              <h2 className="mt-4 text-3xl sm:text-5xl font-display font-semibold tracking-tight text-balance">
                Six worlds. One Nexus.
              </h2>
            </div>
            <Link
              to="/divisions"
              className="inline-flex gap-1.5 items-center text-sm text-gold hover:underline whitespace-nowrap shrink-0"
            >
              Meet every division <ArrowUpRight className="h-4 w-4" />
            </Link>
          </div>

          <div
            role="tablist"
            aria-label="Explore UIG divisions"
            className="mt-9 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2"
          >
            {DIVISIONS.map((d, index) => (
              <button
                key={d.slug}
                type="button"
                role="tab"
                id={`sector-tab-${d.slug}`}
                aria-controls="sector-panel"
                aria-selected={selected === index}
                tabIndex={selected === index ? 0 : -1}
                onClick={() => setSelected(index)}
                onKeyDown={(e) => handleTabKeyDown(e, index)}
                className={`nexus-sector-tab ${d.accentClass} ${selected === index ? "is-selected" : ""}`}
              >
                <d.icon className="h-4 w-4 acc-text shrink-0" />
                <span className="truncate">{d.short}</span>
              </button>
            ))}
          </div>

          <div
            id="sector-panel"
            role="tabpanel"
            aria-labelledby={`sector-tab-${division.slug}`}
            className={`nexus-deck mt-5 ${division.accentClass}`}
          >
            <motion.img
              key={division.slug}
              initial={reduced ? false : { opacity: 0.55, scale: 1.02 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.35, ease: EASE_LUXURY }}
              src={NEXUS_MEDIA[division.slug]}
              alt={`${division.name} future concept`}
              width={1792}
              height={1008}
              loading="lazy"
              referrerPolicy="no-referrer"
              className="nexus-deck-image"
            />
            <div className="nexus-deck-shade" />
            <div className="relative p-7 sm:p-12 max-w-2xl">
              <p className="nexus-eyebrow acc-text">
                {String(selected + 1).padStart(2, "0")}. {division.name}
              </p>
              <h3 className="mt-4 text-3xl sm:text-4xl font-display font-semibold tracking-tight text-balance">
                {division.tagline}
              </h3>
              <p className="mt-4 text-muted-foreground leading-relaxed">{division.description}</p>
              <ul className="mt-6 grid gap-2.5 sm:grid-cols-2 text-sm">
                {division.modules.map((module) => (
                  <li key={module.label} className="flex items-start gap-2">
                    <span className="acc-text shrink-0" aria-hidden="true">
                      ↗
                    </span>
                    <span>
                      <span className="font-medium text-foreground">{module.label}</span>
                      <span className="block text-xs text-muted-foreground">
                        {module.description}
                      </span>
                    </span>
                  </li>
                ))}
              </ul>
              <div className="mt-8 flex flex-wrap items-center gap-3">
                <Button asChild className="nexus-button whitespace-nowrap shrink-0">
                  <Link to="/portal/signup">
                    Launch {division.short} workspace <ArrowUpRight className="ml-2 h-4 w-4" />
                  </Link>
                </Button>
                <Button asChild variant="outline" className="whitespace-nowrap shrink-0">
                  <Link to={DIVISION_LINKS[selected] ?? DIVISION_LINKS[0]}>
                    Division overview <ArrowRight className="ml-2 h-4 w-4" />
                  </Link>
                </Button>
              </div>
              <p className="mt-5 text-xs text-muted-foreground">
                AI-generated future concept. Not an actual UIG facility.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 03. Interactive Rental-Yield Scenario Simulator */}
      <section className="nexus-section mx-auto max-w-7xl px-5 sm:px-8">
        <div className="grid gap-10 lg:grid-cols-2 items-start">
          <div>
            <p className="nexus-eyebrow text-gold">03. Think in possibilities</p>
            <h2 className="mt-4 text-3xl sm:text-5xl font-display font-semibold tracking-tight leading-tight text-balance">
              Before your next move,
              <br />
              see what it could mean.
            </h2>
            <p className="mt-5 max-w-lg text-muted-foreground leading-relaxed">
              Model a rental-income scenario right here. Adjust purchase price, monthly rent,
              occupancy, and operating costs—then bring your actual property portfolio, tenants, and
              investor distributions into UIG Real Estate.
            </p>
            <div className="mt-6 flex flex-wrap gap-2">
              {SCENARIO_PRESETS.map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => {
                    setPrice(preset.price);
                    setRent(preset.rent);
                    setOccupancy(preset.occupancy);
                    setCosts(preset.costs);
                  }}
                  className="px-3 py-1.5 rounded-md border border-border bg-surface/60 text-xs font-medium text-muted-foreground hover:text-foreground hover:border-gold/40 transition-colors whitespace-nowrap shrink-0"
                >
                  {preset.label}
                </button>
              ))}
            </div>
            <p className="mt-5 text-xs text-muted-foreground leading-relaxed">
              Illustrative USD figures only. Not a valuation, investment recommendation, or
              guaranteed return. Taxes, financing, and transaction costs are not included unless you
              enter them.
            </p>
            <div className="mt-7 flex flex-wrap items-center gap-5 text-sm">
              <Link
                to="/portal/login"
                className="inline-flex items-center gap-1.5 text-gold hover:underline whitespace-nowrap shrink-0"
              >
                Open your Real Estate workspace <ArrowUpRight className="h-4 w-4" />
              </Link>
              <Link
                to="/divisions/real-estate/listings"
                className="inline-flex items-center gap-1.5 text-muted-foreground hover:text-foreground transition-colors whitespace-nowrap shrink-0"
              >
                Browse Nigerian listings <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>

          <div className="nexus-simulator">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <SlidersHorizontal className="h-4 w-4 text-gold" />
                <h3 className="font-semibold">Rental yield scenario</h3>
              </div>
              <span className="text-xs text-muted-foreground">Illustrative USD</span>
            </div>
            <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
              {[
                {
                  label: "Property price (USD)",
                  id: "scenario-price",
                  value: price,
                  set: setPrice,
                },
                { label: "Monthly rent (USD)", id: "scenario-rent", value: rent, set: setRent },
                {
                  label: "Occupancy (%)",
                  id: "scenario-occupancy",
                  value: occupancy,
                  set: setOccupancy,
                  max: 100,
                },
                { label: "Annual costs (USD)", id: "scenario-costs", value: costs, set: setCosts },
              ].map((field) => (
                <div key={field.id}>
                  <Label htmlFor={field.id} className="text-xs text-muted-foreground">
                    {field.label}
                  </Label>
                  <Input
                    id={field.id}
                    className="mt-2 font-mono tabular-nums"
                    type="number"
                    min={0}
                    max={"max" in field ? field.max : undefined}
                    value={field.value}
                    onChange={(event) => field.set(Number(event.target.value))}
                  />
                </div>
              ))}
            </div>

            <div
              className="mt-7 grid grid-cols-1 sm:grid-cols-3 gap-6 border-t border-border pt-6"
              aria-live="polite"
            >
              <div>
                <p className="text-xs text-muted-foreground">Estimated net yield</p>
                <p className="mt-2 text-3xl sm:text-4xl font-display font-semibold text-gold tabular-nums">
                  {result ? `${result.yield.toFixed(2)}%` : "—"}
                </p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Annual net income</p>
                <p className="mt-2 text-2xl font-display font-semibold tabular-nums">
                  {result ? `$${Math.round(result.net).toLocaleString("en-US")}` : "—"}
                </p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Gross annual rent</p>
                <p className="mt-2 text-2xl font-display font-semibold text-muted-foreground tabular-nums">
                  {result ? `$${Math.round(result.income).toLocaleString("en-US")}` : "—"}
                </p>
              </div>
            </div>
            <p className="mt-5 text-xs text-muted-foreground">
              Net yield = (annual rent × occupancy − annual costs) ÷ property price.
            </p>
          </div>
        </div>
      </section>

      {/* 04. Workspace Subscriptions */}
      <section className="nexus-section border-t border-border">
        <div className="mx-auto max-w-7xl px-5 sm:px-8">
          <div className="flex flex-wrap items-end justify-between gap-6">
            <div>
              <p className="nexus-eyebrow text-gold">04. An advantage worth investing in</p>
              <h2 className="mt-4 text-3xl sm:text-5xl font-display font-semibold tracking-tight text-balance">
                Your ambition. Your workspace.
              </h2>
              <p className="mt-4 max-w-2xl text-muted-foreground">
                Subscribe only to the divisions your organization operates. Annual billing saves two
                months&rsquo; equivalent. No free trial.
              </p>
            </div>
            <div
              role="group"
              aria-label="Subscription billing cadence"
              className="inline-flex rounded-lg border border-border bg-surface p-1"
            >
              <button
                type="button"
                aria-pressed={interval === "month"}
                onClick={() => setInterval("month")}
                className={`px-3.5 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  interval === "month"
                    ? "bg-surface-elevated text-foreground"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                Monthly
              </button>
              <button
                type="button"
                aria-pressed={interval === "year"}
                onClick={() => setInterval("year")}
                className={`px-3.5 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  interval === "year"
                    ? "bg-surface-elevated text-foreground"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                Annual · Save 2 months
              </button>
            </div>
          </div>

          <div className="mt-9 grid gap-px sm:grid-cols-2 lg:grid-cols-3 bg-border border border-border rounded-2xl overflow-hidden">
            {PRODUCT_CATALOG.map((product) => {
              const d = DIVISIONS.find((div) => div.slug === product.slug);
              const Icon = d?.icon;
              return (
                <div
                  key={product.slug}
                  className={`${d?.accentClass ?? "acc-gold"} bg-background p-7 flex flex-col justify-between`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        {Icon && <Icon className="h-4 w-4 acc-text shrink-0" />}
                        <h3 className="font-semibold text-foreground">{product.name}</h3>
                      </div>
                      <span className="text-xs text-muted-foreground">Workspace</span>
                    </div>
                    <p className="mt-3 text-xs text-muted-foreground leading-relaxed min-h-[2.5rem]">
                      {d?.tagline}
                    </p>
                    <p className="mt-5 text-3xl font-display font-semibold tabular-nums">
                      ${interval === "year" ? product.annual : product.monthly}
                      <span className="text-sm font-sans font-normal text-muted-foreground ml-1">
                        /{interval === "year" ? "year" : "month"}
                      </span>
                    </p>
                    <p className="mt-1.5 text-xs text-muted-foreground tabular-nums">
                      {interval === "year"
                        ? `Equivalent to $${(product.annual / 12).toFixed(0)}/mo billed annually`
                        : `$${product.annual} billed annually (2 months saved)`}
                    </p>
                  </div>

                  <div className="mt-6 pt-4 border-t border-border">
                    <Link
                      to="/portal/signup"
                      className="inline-flex items-center gap-1.5 text-sm font-medium text-gold hover:underline whitespace-nowrap"
                    >
                      Start with {product.name} <ArrowUpRight className="h-4 w-4" />
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
          <p className="mt-5 text-xs text-muted-foreground leading-relaxed">
            Prices are USD base prices before applicable taxes. Supported local-currency options
            depend on checkout availability. Rent, property deposits, hardware, and custom
            engineering services are separate.
          </p>
        </div>
      </section>

      {/* Final CTA */}
      <section className="nexus-final mx-auto max-w-7xl px-5 sm:px-8">
        <div className="rounded-2xl border border-gold/25 bg-surface/60 p-8 sm:p-14">
          <p className="nexus-eyebrow text-gold">Two steps ahead</p>
          <h2 className="mt-4 text-3xl sm:text-5xl font-display font-semibold tracking-tight text-balance">
            Don&rsquo;t wait for the future.
            <br />
            Give it somewhere to begin.
          </h2>
          <p className="mt-4 max-w-xl text-muted-foreground">
            Create your UIG Nexus account, select the divisions your teams operate, and launch into
            a unified workspace in minutes.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Button asChild size="lg" className="nexus-button whitespace-nowrap shrink-0">
              <Link to="/portal/login">
                Enter UIG Nexus <ArrowUpRight className="ml-2 h-4 w-4" />
              </Link>
            </Button>
            <Button asChild variant="outline" size="lg" className="whitespace-nowrap shrink-0">
              <Link to="/contact">Talk to our team</Link>
            </Button>
          </div>
        </div>
      </section>
    </SiteLayout>
  );
}
