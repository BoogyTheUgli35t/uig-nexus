# UIG Nexus: living experience and paid product access

## Goal

Transform UIG Nexus into a cinematic, future-facing operating platform across the public website, signed-in accounts, all six division dashboards, and user profiles. Customers must pay for the products they use; verified internal company admins, staff, and division admins retain their assigned work access.

## Confirmed starting point

- The home page already contains division imagery and links to `/portal/login` and `/divisions`, plus an animated marquee. Its primary opening section uses decorative backgrounds rather than a product-focused visual experience.
- Portal access checks account roles; workspace access checks division membership and division-admin appointments. Neither inspected access path requires payment.
- Choosing divisions currently writes access memberships and advances to the dashboard, even if setup fails.
- Tenant rent and investor reservation checkout functions exist. The public Stripe webhook updates payment records and tenant payment status, but its inspected handler does not grant subscription access.
- Account settings contain name editing and a test-checkout button. This is not subscription management.

## 1. Paid access first

### Customer journey

`Register / sign in → choose division and product → choose monthly or annual billing → Stripe checkout → verified payment → purchased dashboard`

- Keep registration, onboarding, product selection, billing, essential account settings, cancellation, and sign-out available without a purchase. No free operational dashboards or free trial.
- A division selection records interest, not paid access. Do not grant customer access from selection, an access-request approval, demo history, or the checkout return URL.
- Show an explicit payment-pending screen while confirmation arrives, with safe retry and cancellation paths. Failed setup must not silently advance into a dashboard.
- Unlock only purchased products. Buying one division must not unlock the other five.
- Apply the same restrictions to bookmarked pages, private reports, documents, search results, messages, AI actions, direct data requests, and downloads—not just navigation.
- A customer's organization subscription can cover its authorized invited users within plan allowances; it must not turn those users into exempt UIG staff.

### Verified company team

- Exempt actual UIG company admins, staff, and appointed division admins, verified from protected role and assignment records on the server.
- Preserve their assigned division scope. Division admins do not gain unrelated division access.
- Never infer a team exemption from a chosen onboarding role, editable profile field, browser storage, or email naming convention.
- Audit privileged assignments, revocations, and subscription-access changes.

## 2. Recommended pricing and billing

These are proposed launch prices, approved together with this plan—not claims about established customer demand.


| Product        | Monthly USD | Annual USD | 2030 monthly scenario |
| -------------- | ----------- | ---------- | --------------------- |
| Technology     | $49         | $490       | $55–$60               |
| AgriTech       | $29         | $290       | $33–$35               |
| Real Estate    | $49         | $490       | $55–$60               |
| Logistics      | $79         | $790       | $89–$96               |
| Intelligence   | $39         | $390       | $44–$47               |
| Innovation Lab | $29         | $290       | $33–$35               |


- Recommend monthly subscriptions and an annual option costing ten monthly payments (two months' equivalent savings). No lifetime software purchase.
- The 2030 column assumes 3–5% annual increases for four years. It is a planning scenario, not a forecast of actual market prices; do not automatically increase existing customers' prices.
- Scale higher-volume plans by relevant capacity: team users, property units, farms, active drivers, or AI consumption. Define and test bounded included allowances against measured operating costs before publishing purchasable plans; do not promise unlimited compute, storage, or AI training.
- Target direct software delivery costs below 25% of subscription revenue as a planning objective, not a guaranteed margin. Hardware, field work, custom development, and enterprise support require separate quotes.
- Keep rent, deposits, asset purchases, and project milestones separate from software-access subscriptions. Preserve contractual lease and asset currencies; do not silently convert obligations or cap a payment in a way that undercharges the customer.
- Use USD as the subscription base. Offer supported local-currency prices through the existing Stripe account, subject to account and API compatibility, with the actual charged currency, conversion, taxes, and renewal terms disclosed before consent.
- Keep existing Stripe integration rather than enabling another provider. Check its test/live configuration and currency capabilities before creating prices. Test access must never count as live paid access.
- Add subscription management: invoices, renewal date, payment method updates, cancellation at period end, and clearly disclosed plan changes. Initial unpaid subscriptions remain locked; failed renewal access is suspended until confirmed recovery; cancellation preserves access only through the paid-through date.

### Research basis, checked December 7, 2026

- [Monday pricing](https://monday.com/pricing): published per-seat entry prices of $9–$12/month, depending on plan and billing basis.
- [DoorLoop pricing](https://www.doorloop.com/pricing): published unit-based pricing with a $199/month entry minimum.
- [OptimoRoute pricing](https://optimoroute.com/pricing/): published starting price of $35.10 per driver/month.
- [Farmbrite pricing listing](https://www.capterra.com/p/136765/Farmbrite/pricing/): listed starting price of $29/month; confirm vendor packaging before relying on a precise comparison.
- [ChatGPT Business overview](https://help.openai.com/en/articles/8792828-chatgpt-business-overview): Standard seats listed at $25/month or $20/month billed annually.
- [Stripe localized subscriptions](https://docs.stripe.com/changelog/dahlia/2026-03-25/add-presentment-details-for-subscriptions): localized subscription support depends on compatible API configuration.

These benchmarks support testing subscription pricing; they do not validate UIG's willingness-to-pay, product maturity, or profitability. Reassess after paid pilots and measured retention.

## 3. Public experience: a living Nexus

- Make **UIG Nexus** the prominent opening headline, with clear portal and division calls to action.
- Replace the decorative opening with full-bleed, cinematic Nigerian infrastructure imagery and an interactive Three.js scene showing connected buildings, farms, fleets, and intelligence. Keep a stable image fallback for unsupported or reduced-motion devices.
- Build an accessible six-division command deck: switching a division changes its imagery, accent, operational story, and relevant destination. Support keyboard, touch, and mouse equally.
- Add restrained scroll reveals, tactile button feedback, and smooth transitions. Avoid ornamental particle clouds, glowing orbs, fabricated system-status labels, and autoplay sound.
- Generate a cohesive set of sector images through the project media workflow. Clearly distinguish future concept imagery from actual properties or operational assets.
- Use actual permitted operational counts when available; otherwise show honest empty states. Never invent capital managed, uptime, hectares, proprietary-model performance, or customer proof.
- Add an interactive rental-yield scenario with editable assumptions and transparent calculations. Label projections as illustrative, not financial advice or promised returns; link to the relevant paid product.

## 4. Signed-in experience and all six dashboards

- Carry the same visual system into the account shell, product-selection screens, payment screens, and all division dashboards—not a homepage-only redesign.
- Use coherent dark surfaces, gold brand emphasis, and distinct division accents with readable contrast and semantic theme tokens.
- Add purposeful motion to navigation, progress, activity updates, charts, and completed actions. Keep operational tables, forms, and mobile workflows fast and stable.
- Give each division a recognizable visual introduction and role-relevant command view using its authorized records: projects, field health, properties, shipments, datasets/models, and experiments/ideas.
- Preserve current CRUD, imports, document tools, team controls, and Innovation Lab promotion/comments. Redesign their presentation without pretending conceptual AI or telemetry is a live integration.
- Paid customers see purchased products and relevant activity; unpaid customers see purchasing and account management, not private operational content.

## 5. Profiles and preferences

- Expand account settings into a cohesive profile experience: identity, avatar, assigned workspaces, role, subscription status, and billing-management links.
- Add persisted reduced-motion and optional sound preferences; sound is off by default and starts only after consent. Respect device reduced-motion settings even before sign-in.
- Keep editable identity separate from protected roles, team exemptions, and paid access. Show payment/account status without exposing another user's financial information.
- Ensure headers reflect signed-in state and offer reliable sign-out; clear private cached data when signing out or losing access.

## Technical details

- Keep TanStack Start, existing Stripe, and Lovable Cloud. Preserve generated integration files and existing purchased/assigned records.
- Add an authoritative product catalog, organization subscriptions, product entitlements, and processed-webhook records through additive migrations. Include explicit grants and owner/organization-scoped RLS; customers cannot write their own paid status or exemptions.
- Resolve access through shared authenticated server helpers, using caller-scoped data for ordinary reads. Extend division policies with paid product access while retaining verified company team exceptions and existing record ownership restrictions.
- Make auth-protected routes use the managed client-side authentication boundary; protect payment entitlements separately in handlers and database policies. Account/billing routes must not be trapped behind the product gate.
- Create checkout from server-owned product and Stripe price IDs; never accept customer-supplied prices, entitlement targets, or arbitrary redirect origins. Allowlist app origins and validate local return destinations.
- Use one canonical public webhook at `/api/public/stripe-webhook`, with a documented compatibility path for the existing second handler rather than divergent processing.
- Verify Stripe signatures over the raw body with timestamp tolerance and signature-rotation support. Process events idempotently, reject mismatched account/environment/customer data, handle delayed and out-of-order events, and acknowledge only successfully persisted outcomes so retries work.
- Handle checkout completion and asynchronous outcomes, paid/failed invoices, subscription updates/deletion, and applicable refund/dispute outcomes. Reconcile authoritative Stripe subscription state and paid periods before changing entitlements.
- Keep private Stripe credentials server-only; verify deployment configuration on the Cloudflare-hosted domain. Live charging requires the actual Stripe account configuration and deployment—not just preview code.
- Add shared motion/media primitives, client-loaded Three.js, image fallbacks, lazy loading, and mobile quality controls. Avoid server imports of browser-only rendering code.
- Give every content route an app-specific title, description, share metadata, and relevant image tags when an absolute meaningful image URL exists. Preserve private-page noindex.
- Record structural rules in `AGENTS.md` and maintain a lean implementation roadmap during the build.

## Delivery and verification

1. Implement product catalog, paid-access rules, checkout/webhook processing, company exemptions, and account recovery paths first.
2. Apply the visual and motion system to the public site, account screens, profiles, and all six division dashboards.
3. Verify with isolated test accounts: unpaid customer, paid customer, second non-owner customer, verified staff, division admin, and company admin.
4. Run real Stripe test checkout → signed webhook → persisted subscription → dashboard unlock → refresh/read-back; test failure, cancellation, renewal recovery, duplicate events, cross-division denial, and test/live separation.
5. Test direct server calls, direct database reads/writes, and document downloads while unpaid or unauthorized; confirm paid access never weakens ownership rules.
6. Test monthly prices and annual totals exactly as listed, team exemptions, expiry behavior, simulator calculations, and currency minor-unit handling with focused rule tests.
7. Check sign-in/onboarding, all six dashboards, profile saving, payment management, and existing core flows in a real browser. Check desktop and the current 430×706 mobile viewport, keyboard access, reduced motion, asset rendering, and nonblank interactive scenes.
8. Report test results and any remaining live-payment or deployment blockers explicitly; do not describe unverified live charging as complete.

&nbsp;

&nbsp;

Here are the references/changes to the proposed  projects:  

To make UIG Nexus feel like an inevitable powerhouse from 2040, we need to dismantle the static "corporate directory" model and rebuild the interface as a living, kinetic operational nervous system. 

Real money and sovereign-level trust aren’t won with static JPG grids and text blocks; they are won when a visitor feels immediate visceral certainty that your platform orchestrates vast physical and digital power that nobody else can replicate.

Here is the atomic breakdown of why it feels static today, and the exact architectural blueprint to elevate it into an emotional, high-velocity experience.

---

1. The Core Diagnostic: Why It Feels Flat

* Zero Kinetic Feedback: Every element is motionless until hovered, giving the impression of an archived brochure rather than live continental infrastructure.

* Lack of Sensory Atmosphere: There is no ambient depth—no glowing vector fields, no dynamic light refraction, no dark-glass depth tokens, and no living telemetry.

* Generic Presentation of Rare Power: You control physical real estate, farmland sensors, supply-chain fleets, and proprietary AI models, but the landing page presents them like standard SaaS bullet points instead of a unified super-platform.

---

2. The 2040 Blueprint: Four Pillars of Atomic Impact

Pillar I: The Kinetic Living Canvas (Visual & Spatial Depth)

* The Nexus Core (Dynamic WebGL / Particle Matrix): A responsive, dark ambient particle field or neural globe in the hero section that breathes, pulses with live system activity, and reacts organically to mouse velocity and touch.

* 3D Glassmorphic HUD Cards: Division cards with gyro/cursor-driven specular highlights, micro-grain texture, and glowing borders tuned to each division's spectral signature (Electric Blue, Emerald Bio-Green, Silver Platinum, Crimson Vector, Neon Tensor Purple, and Bioluminescent Teal).

 Kinetic Data Telemetry: Replace static feature claims with live ticking telemetry counters (e.g., “₦4.2B+ Capital Orchestrated”, “1,420 Hectares Under Drone Telemetry”, “99.98% Autonomous Fleet Uptime”*), with split-flap or smooth number-roll animations.

Pillar II: The Division Command Deck (Emotional Storytelling)

* Interactive Division Switcher: Instead of scrolling past six standard boxes, visitors interact with a cinematic command dock. Clicking or gliding across a division morphs the background lighting, shifts the particle field, and displays real-time operational feeds for that sector.

* Cinematic Afrofuturist Imagery: Move away from ordinary stock imagery. Curate and generate layered, high-contrast visual storytelling: autonomous delivery drones banking over Nigerian ports, vertical hydroponic towers monitored by sensor grids, and dusk skyline renders of smart Lekki architecture.

* Human-Machine Micro-Interactions: Magnetic buttons with tactile click responses, smooth layout springs (powered by `motion`), glowing status beacons `SYSTEM.OPTIMAL`, `TELEMETRY.STREAMING`), and subtle scanlines across media previews.

Pillar III: The Unfair Moat (The High-Value Economic Thesis)

 The "Physical + Cognitive" Convergence: Make the landing page explicitly prove the unique advantage: UIG isn't just software; it is the physical infrastructure of emerging Africa powered by proprietary machine intelligence.*

* Interactive "Future Simulator" Teaser: A lightweight interactive widget on the homepage allowing institutional investors or prospective clients to toggle inputs (e.g., simulate real estate rental yield, or preview crop disease detection from drone imagery) before even hitting the sign-in wall.

Pillar IV: Sonic & Motion Rhythm

* Scroll-Triggered Reveal Choreography: Seamless sequential reveals as the user glides through the narrative, giving every section a sense of momentum and discovery.

* Optional Ambient Audio/Haptic Feedback: Subtle, toggleable high-tech interface chimes or hums for navigation clicks to engage touch and hearing alongside sight.

---

Implementation Phases When Ready to Build

1. Motion Infrastructure: Integrate lightweight, high-performance animation primitives `motion`) and smooth scroll dynamics.

2. Hero Reimagining: Build the interactive "Nexus Command" hero with live telemetry tickers and an ambient kinetic backdrop.

3. Interactive Division Deck: Replace the static 6-card grid with the sensory Division Switcher and cinematic photography layers.

4. Interactive Simulator & Portals Bridge: Add the live simulator preview linking straight into the portal dashboards.

Would you like to focus first on creating the kinetic Hero & interactive Division Command Deck, or start by designing the interactive yield/telemetry simulator widget? When you're ready to put this into the code, let me know and we will switch into Build mode.