import { MembershipTierId } from './membership-tiers';

/**
 * What the plans page (`/premium`) shows and what checkout charges. Prices are in INR and
 * "subject to change" (the page says so). The API's premium_plans.price is not used for display.
 *
 * Keep in step with the API's starting tier (suhana-api `DEFAULT_MEMBERSHIP_TIER`): while that is
 * Signature, set LAUNCH_FREE_TIER to 'signature' so the page shows Signature struck through to ₹0;
 * set it to null when paid plans start.
 */
export type BillingPeriod = 'monthly' | 'yearly';

export interface TierPrice {
  monthly: number;
  yearly: number;
}

export const TIER_PRICING: Partial<Record<MembershipTierId, TierPrice>> = {
  signature: { monthly: 299, yearly: 2999 },
  prestige: { monthly: 399, yearly: 3999 },
};

/** The paid tier every member gets free during the launch (null once paid plans start). */
export const LAUNCH_FREE_TIER: MembershipTierId | null = 'signature';

export function priceFor(tier: MembershipTierId, period: BillingPeriod): number {
  return TIER_PRICING[tier]?.[period] ?? 0;
}

/** Whole-percent saving of yearly over 12 × monthly (0 if none). */
export function yearlySavingPercent(tier: MembershipTierId): number {
  const p = TIER_PRICING[tier];
  if (!p || p.monthly <= 0) return 0;
  return Math.max(0, Math.round((1 - p.yearly / (p.monthly * 12)) * 100));
}

/** Checkout's duration text for a period. */
export function durationFor(period: BillingPeriod): string {
  return period === 'yearly' ? '1 year' : '1 month';
}
