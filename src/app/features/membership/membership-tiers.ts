/**
 * Aurora membership tiers — labels, taglines and badge colours. Essential is the free entry tier;
 * Signature and Prestige are paid. Mirrors suhana-api `shared/membership/membership-tiers.ts`
 * (and the mobile app's `features/membership/membership_tier.dart`) — keep the three in step.
 */
export type MembershipTierId = 'essential' | 'signature' | 'prestige';

export interface MembershipTierInfo {
  id: MembershipTierId;
  label: string;
  tagline: string;
  /** Badge icon key — see MembershipBadgeComponent. */
  icon: 'heart-handshake' | 'gem' | 'crown';
  rank: number;
  paid: boolean;
  /** Plans-page heading under the tier name, e.g. "Meaningful Beginnings". */
  headline: string;
  /** One-sentence description for the plans page. */
  description: string;
}

export const MEMBERSHIP_TIERS: readonly MembershipTierInfo[] = [
  {
    id: 'essential', label: 'Essential', tagline: 'Explore compatible profiles and connect.', icon: 'heart-handshake', rank: 0, paid: false,
    headline: 'Meaningful Beginnings', description: 'A trusted beginning to your matchmaking journey.',
  },
  {
    id: 'signature', label: 'Signature', tagline: 'Enjoy enhanced visibility and communication.', icon: 'gem', rank: 1, paid: true,
    headline: 'Personalized Connections', description: 'An elevated experience with enhanced matchmaking privileges.',
  },
  {
    id: 'prestige', label: 'Prestige', tagline: 'Experience priority and personalised matchmaking.', icon: 'crown', rank: 2, paid: true,
    headline: 'Exclusive Matchmaking', description: 'An exceptional experience with personalized attention and exclusive privileges.',
  },
];

/** Names used before December 2026. A session cached in localStorage may still hold one. */
const LEGACY: Record<string, MembershipTierId> = {
  free: 'essential',
  silver: 'essential',
  gold: 'signature',
  platinum: 'prestige',
};

/** Any tier value (current, legacy, any case, missing) as a current id; unknown → Essential. */
export function normalizeTier(value: unknown): MembershipTierId {
  const v = String(value ?? '').trim().toLowerCase();
  if (v === 'essential' || v === 'signature' || v === 'prestige') return v;
  return LEGACY[v] ?? 'essential';
}

export function tierInfo(value: unknown): MembershipTierInfo {
  const id = normalizeTier(value);
  return MEMBERSHIP_TIERS.find((t) => t.id === id)!;
}

/** Signature and Prestige unlock premium features (AI horoscope report, phone numbers, calls). */
export function isPremiumTier(value: unknown): boolean {
  return tierInfo(value).paid;
}

/** The next tier up, or null for Prestige. */
export function nextTier(value: unknown): MembershipTierInfo | null {
  const rank = tierInfo(value).rank;
  return MEMBERSHIP_TIERS.find((t) => t.rank === rank + 1) ?? null;
}

/** "Signature or Prestige" — for upgrade prompts. */
export const PREMIUM_TIERS_TEXT = 'Signature or Prestige';
