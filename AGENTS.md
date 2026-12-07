# Architecture rules
- Paid product access is authoritative in database entitlement policies and authenticated server helpers; route checks improve navigation but are not security boundaries.
- Internal company role assignments are separate from customer organization memberships, so a customer cannot bypass subscription access by becoming an organization administrator.
- Stripe webhook processing uses one shared server-only handler for canonical and legacy URLs, so event verification and payment reconciliation cannot diverge.
- Browser-only Three.js scenes load dynamically after hydration and have image fallbacks, so SSR and reduced-motion devices remain usable.
- Motion, imagery, and profile preferences use shared primitives and semantic CSS tokens, so public and authenticated experiences remain consistent.