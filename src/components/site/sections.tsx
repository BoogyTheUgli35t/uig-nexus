import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";

export function Section({
  children,
  className = "",
  id,
}: {
  children: ReactNode;
  className?: string;
  id?: string;
}) {
  return (
    <section
      id={id}
      className={`mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-20 sm:py-24 ${className}`}
    >
      {children}
    </section>
  );
}

export function Eyebrow({ children }: { children: ReactNode }) {
  return (
    <div className="nexus-eyebrow text-gold">
      <span className="nexus-line" aria-hidden="true" />
      <span>{children}</span>
    </div>
  );
}

export function PageHero({
  eyebrow,
  title,
  subtitle,
  children,
  image,
}: {
  eyebrow?: string;
  title: ReactNode;
  subtitle?: ReactNode;
  children?: ReactNode;
  image?: string;
}) {
  return (
    <div className="relative overflow-hidden border-b border-border bg-background">
      {image && (
        <>
          <img
            src={image}
            alt=""
            aria-hidden="true"
            referrerPolicy="no-referrer"
            className="absolute inset-0 h-full w-full object-cover opacity-55"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-background via-background/80 to-background/25" />
        </>
      )}
      {!image && <div className="absolute inset-0 grid-bg opacity-35" />}
      <div className="absolute inset-0 bg-gradient-to-b from-background/20 via-transparent to-background/90" />
      <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pt-20 pb-24 sm:pt-28 sm:pb-32">
        {eyebrow && <Eyebrow>{eyebrow}</Eyebrow>}
        <h1 className="mt-5 font-display text-4xl sm:text-5xl lg:text-6xl font-semibold tracking-tight leading-[1.06] max-w-4xl text-balance">
          {title}
        </h1>
        {subtitle && (
          <p className="mt-6 text-base sm:text-lg text-muted-foreground max-w-2xl leading-relaxed">
            {subtitle}
          </p>
        )}
        {children && <div className="mt-8">{children}</div>}
      </div>
    </div>
  );
}

export function CTABand({
  title,
  subtitle,
  buttonText = "Get in touch",
  buttonTo = "/contact",
  buttonSearch,
}: {
  title: string;
  subtitle?: string;
  buttonText?: string;
  buttonTo?: string;
  /**
   * Query params to carry through, e.g. `{ interest: "logistics" }`.
   */
  buttonSearch?: Record<string, string>;
}) {
  return (
    <Section>
      <div className="relative overflow-hidden rounded-2xl border border-gold/25 bg-surface p-10 sm:p-14">
        <div className="relative flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
          <div>
            <h2 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight max-w-2xl text-balance">
              {title}
            </h2>
            {subtitle && (
              <p className="mt-3 text-muted-foreground max-w-xl leading-relaxed">{subtitle}</p>
            )}
          </div>
          <Button
            asChild
            size="lg"
            className="bg-gold text-gold-foreground hover:bg-gold/90 whitespace-nowrap shrink-0"
          >
            <Link to={buttonTo} {...(buttonSearch ? { search: buttonSearch } : {})}>
              {buttonText} <ArrowRight className="ml-2 h-4 w-4" />
            </Link>
          </Button>
        </div>
      </div>
    </Section>
  );
}

export function FeatureCard({
  title,
  description,
  icon,
}: {
  title: string;
  description: string;
  icon?: ReactNode;
}) {
  return (
    <div className="group relative rounded-xl border border-border bg-surface/60 p-6 transition hover:border-gold/40 hover:bg-surface">
      {icon && (
        <div className="mb-4 inline-flex h-10 w-10 items-center justify-center rounded-lg bg-gold/10 text-gold">
          {icon}
        </div>
      )}
      <h3 className="font-display text-lg font-semibold tracking-tight">{title}</h3>
      <p className="mt-2 text-sm text-muted-foreground leading-relaxed">{description}</p>
    </div>
  );
}
