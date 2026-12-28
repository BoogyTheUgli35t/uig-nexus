/** Stripe's per-charge ceiling for NGN is 99,999,999 kobo (just under ₦1M). */
export const STRIPE_MAX_KOBO = 99_999_999;

/** Fixed deposit an investor pays to reserve an asset: ₦500,000. */
export const ASSET_RESERVATION_KOBO = 500_000 * 100;

/** Charge the actual installment; never silently reduce a contractual obligation. */
export function rentInstalmentKobo(annualRentNaira: number): number {
  if (!Number.isFinite(annualRentNaira) || annualRentNaira <= 0) return 0;
  return Math.round((annualRentNaira / 12) * 100);
}
