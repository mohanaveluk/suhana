import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { tierInfo } from './membership-tiers';

/**
 * A membership tier's badge: a rounded tile with the tier icon (Essential = heart-handshake,
 * Signature = gem, Prestige = crown), optionally followed by the tier name and its tagline.
 *
 * - `variant="tile"`: the icon tile only (title/aria-label carry the name and tagline).
 * - `variant="chip"`: tile + "Signature Member" on one line.
 * - `variant="full"`: tile + name + tagline (profile cards, plan cards).
 *
 * Accepts legacy tier names (gold, platinum…) so a cached session still renders correctly.
 * Icon outlines adapted from Lucide (ISC licence).
 */
@Component({
  selector: 'app-membership-badge',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <span class="mb" [class]="'mb mb--' + variant() + ' mb--' + info().id"
          [attr.title]="variant() === 'full' ? null : info().label + ' — ' + info().tagline"
          [attr.role]="variant() === 'tile' ? 'img' : null"
          [attr.aria-label]="variant() === 'tile' ? info().label + ' membership: ' + info().tagline : null">
      <span class="mb__tile" aria-hidden="true">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"
             stroke-linecap="round" stroke-linejoin="round">
          @switch (info().icon) {
            @case ('heart-handshake') {
              <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/>
              <path d="M12 5 9.04 7.96a2.17 2.17 0 0 0 0 3.08c.82.82 2.13.85 3 .07l2.07-1.9a2.82 2.82 0 0 1 3.79 0l2.96 2.66"/>
              <path d="m18 15-2-2"/><path d="m15 18-2-2"/>
            }
            @case ('gem') {
              <path d="M6 3h12l4 6-10 13L2 9Z"/><path d="M11 3 8 9l4 13 4-13-3-6"/><path d="M2 9h20"/>
            }
            @case ('crown') {
              <path d="M11.562 3.266a.5.5 0 0 1 .876 0L15.39 8.87a1 1 0 0 0 1.516.294L21.183 5.5a.5.5 0 0 1 .798.519l-2.834 10.246a1 1 0 0 1-.956.734H5.81a1 1 0 0 1-.957-.734L2.02 6.02a.5.5 0 0 1 .798-.519l4.276 3.664a1 1 0 0 0 1.516-.294z"/>
              <path d="M5 21h14"/>
            }
          }
        </svg>
      </span>
      @if (variant() === 'chip') {
        <span class="mb__name">{{ info().label }} Member</span>
      }
      @if (variant() === 'full') {
        <span class="mb__text">
          <span class="mb__name">{{ label() || info().label + ' Member' }}</span>
          <span class="mb__tagline">{{ info().tagline }}</span>
        </span>
      }
    </span>
  `,
  styles: `
    :host { display: inline-flex; min-width: 0; }
    .mb { display: inline-flex; align-items: center; gap: 10px; min-width: 0; }
    .mb--essential { --mb-ink: #a3566a; --mb-bg: #f8e4e9; --mb-ring: #ecc7d0; }
    .mb--signature { --mb-ink: #9a6b12; --mb-bg: #f7ecd2; --mb-ring: #e8d29c; }
    .mb--prestige  { --mb-ink: #7a1838; --mb-bg: #f3dde6; --mb-ring: #c9a84c; }
    :host-context(html.app-dark) .mb--essential { --mb-ink: #f2b8c6; --mb-bg: rgba(242,184,198,.14); --mb-ring: rgba(242,184,198,.35); }
    :host-context(html.app-dark) .mb--signature { --mb-ink: #ecc76d; --mb-bg: rgba(236,199,109,.14); --mb-ring: rgba(236,199,109,.38); }
    :host-context(html.app-dark) .mb--prestige  { --mb-ink: #f0a8bf; --mb-bg: rgba(240,168,191,.14); --mb-ring: rgba(201,168,76,.6); }
    .mb__tile {
      flex: none; display: inline-grid; place-items: center;
      width: var(--mb-size, 40px); height: var(--mb-size, 40px);
      border-radius: calc(var(--mb-size, 40px) * .3);
      color: var(--mb-ink); background: var(--mb-bg);
      box-shadow: inset 0 0 0 1px var(--mb-ring);
    }
    .mb__tile svg { width: 58%; height: 58%; }
    .mb--chip { gap: 6px; --mb-size: 24px; }
    .mb--chip .mb__tile svg { width: 66%; height: 66%; }
    .mb--chip .mb__name { font-size: 13px; font-weight: 600; color: var(--mb-ink); white-space: nowrap; }
    .mb__text { display: flex; flex-direction: column; min-width: 0; line-height: 1.3; }
    .mb--full .mb__name { font-weight: 700; font-size: 15px; color: var(--app-text-primary, #3d2c2e); }
    .mb__tagline { font-size: 13px; color: var(--app-text-secondary, #6b5557); }
  `,
})
export class MembershipBadgeComponent {
  /** Tier id; legacy names and empty values are accepted (empty → Essential). */
  readonly tier = input<string | null | undefined>('essential');
  readonly variant = input<'tile' | 'chip' | 'full'>('chip');
  /** Optional heading for `full` (default "<Tier> Member"). */
  readonly label = input<string>('');

  protected readonly info = computed(() => tierInfo(this.tier()));
}
