import { LAUNCH_FREE_TIER } from '../membership/membership-pricing';

/**
 * Grand Launch Welcome popup (copy and UX rules: `docs/grand-launch-offer.md`).
 *
 * Runs while Signature is the launch tier (`LAUNCH_FREE_TIER`), which in turn mirrors the API's
 * `DEFAULT_MEMBERSHIP_TIER`. Mirrors the mobile app's `launch_offer_config.dart` — keep in step.
 */
export const LAUNCH_OFFER = {
  active: LAUNCH_FREE_TIER === 'signature',
  /** Change the suffix to show the popup once more to everyone (a new campaign). */
  storageKey: 'aurora_launch_offer_v1',
  delayMs: 10_000,
  /** Slim announcement bar under the header (`LaunchOfferBarComponent`). false → removed everywhere. */
  showBanner: true,
  /** Real end date (ISO yyyy-mm-dd) once the business sets one; null → no date is shown. */
  endDate: null as string | null,
} as const;

/** Paths where the popup never opens (sign-up/sign-in flows, checkout, legal, admin…). */
export const LAUNCH_OFFER_EXCLUDED_PATHS: readonly RegExp[] = [
  /^\/(register|login|forgot-password|registration-success|auth|accept|premium\/payment)(\/|$)/,
  /^\/(privacy-policy|privacy|terms-of-service|terms|service-unavailable|delete-account)(\/|$)/,
  /^\/(admin|providers)(\/|$)/,
  /^\/[^/]+\/admin(\/|$)/,
];

export function isLaunchOfferExcluded(url: string): boolean {
  const path = url.split(/[?#]/)[0] || '/';
  return LAUNCH_OFFER_EXCLUDED_PATHS.some((re) => re.test(path));
}
