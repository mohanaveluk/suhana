import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { DatePipe } from '@angular/common';
import { Router } from '@angular/router';
import { MatDialogRef } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MembershipBadgeComponent } from '../membership/membership-badge.component';
import { LAUNCH_OFFER } from './launch-offer.config';

/** Grand Launch Welcome popup. Copy: `docs/grand-launch-offer.md` §1 (keep the two in step). */
@Component({
  selector: 'app-launch-offer-dialog',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DatePipe, MatIconModule, MatButtonModule, MembershipBadgeComponent],
  template: `
    <div class="lo">
      <button type="button" class="lo-close" aria-label="Close" (click)="close()">
        <mat-icon>close</mat-icon>
      </button>

      <figure class="lo-photo" aria-hidden="true">
        <img src="/images/launch-offer-couple.webp" alt="" width="900" height="900" decoding="async" />
      </figure>

      <div class="lo-main">
      <header class="lo-head">
        <span class="lo-eyebrow">Grand Launch Welcome</span>
        <h2 id="launch-offer-title" class="lo-title">Every Great Relationship Begins with a Connection</h2>
        <p class="lo-sub">Celebrate our Grand Launch with complimentary Signature Membership.</p>
      </header>

      <div class="lo-body">
        <div class="lo-badge"><app-membership-badge tier="signature" variant="full" /></div>

        <p class="lo-desc">
          We are delighted to welcome individuals and families from every country, culture and
          community to Aurora Matrimony. To celebrate our launch, Signature Membership is our gift
          to eligible new members — applied automatically when you create your profile, with
          <strong>no payment details required</strong>.
        </p>

        <ul class="lo-benefits">
          <li><mat-icon>visibility</mat-icon><span><strong>Enhanced profile visibility</strong> — stand out to members who share your values.</span></li>
          <li><mat-icon>forum</mat-icon><span><strong>Communication privileges</strong> — express interest and start meaningful conversations.</span></li>
          <li><mat-icon>public</mat-icon><span><strong>Discover compatible profiles</strong> across our international community, subject to our community guidelines.</span></li>
          <li><mat-icon>auto_awesome</mat-icon><span><strong>AI-assisted insights</strong>, including compatibility and horoscope matching.</span></li>
        </ul>

        <p class="lo-limited">
          <mat-icon>schedule</mat-icon>
          @if (endDate) {
            A special introductory welcome, available until {{ endDate | date: 'd MMMM y' }}.
          } @else {
            A special introductory welcome, available for a limited period.
          }
        </p>

        <div class="lo-actions">
          <button mat-flat-button type="button" class="lo-cta" (click)="claim()">Claim Your Signature Membership</button>
          <button mat-button type="button" class="lo-later" (click)="close()">Maybe Later</button>
        </div>

        <p class="lo-trust">
          <span><mat-icon>lock</mat-icon>Private and secure</span>
          <span><mat-icon>verified_user</mat-icon>Genuine profiles</span>
          <span><mat-icon>family_restroom</mat-icon>Family values at heart</span>
        </p>
        <p class="lo-fine">Eligibility and Terms of Service apply.</p>
      </div>
      </div>
    </div>
  `,
  styles: [`
    :host { display: block; }
    .lo { position: relative; background: var(--app-surface, #fff); color: var(--dk-text, #3d2c2e); }
    /* Couple photo: a banner above the header on phones, a full-height side panel on wider screens. */
    .lo-photo { position: relative; margin: 0; height: 210px; overflow: hidden; background: #e9dcc4; }
    .lo-photo img { display: block; width: 100%; height: 100%; object-fit: cover; object-position: 50% 24%; }
    .lo-photo::after {
      content: ''; position: absolute; inset: auto 0 0 0; height: 45%;
      background: linear-gradient(to bottom, transparent, #5c0018);
    }
    @media (min-width: 760px) {
      .lo { display: grid; grid-template-columns: 40% 1fr; max-height: calc(100dvh - 32px); }
      .lo-photo { height: auto; min-height: 100%; }
      .lo-photo img { position: absolute; inset: 0; object-position: 46% 30%; }
      .lo-photo::after {
        inset: 0 0 0 auto; width: 22%; height: auto;
        background: linear-gradient(to right, transparent, rgba(92, 0, 24, 0.55));
      }
      .lo-main { overflow-y: auto; min-height: 0; }
    }
    .lo-close {
      position: absolute; top: 10px; right: 10px; z-index: 1; width: 40px; height: 40px; border-radius: 50%;
      border: 0; background: rgba(40, 0, 10, 0.45); color: #fff; cursor: pointer; backdrop-filter: blur(4px);
      display: grid; place-items: center;
    }
    .lo-close:hover { background: rgba(40, 0, 10, 0.65); }
    .lo-close:focus-visible { outline: 2px solid #e8d5a0; outline-offset: 2px; }
    .lo-head {
      padding: 30px 56px 26px 28px; color: #fff;
      background:
        radial-gradient(circle at 88% 0%, rgba(232, 213, 160, 0.35), transparent 45%),
        linear-gradient(135deg, #5c0018 0%, #800020 55%, #a40029 100%);
      border-bottom: 3px solid #c9a84c;
      animation: lo-in 420ms ease-out both;
    }
    .lo-eyebrow {
      display: inline-block; font-size: 0.72rem; letter-spacing: 0.14em; text-transform: uppercase; font-weight: 600;
      color: #e8d5a0; border: 1px solid rgba(232, 213, 160, 0.6); border-radius: 999px; padding: 3px 12px;
    }
    .lo-title {
      color: #fff; margin: 14px 0 8px; font-family: 'Playfair Display', Georgia, serif;
      font-size: clamp(1.35rem, 4.6vw, 1.75rem); line-height: 1.25; font-weight: 600;
    }
    .lo-sub { margin: 0; color: rgba(255, 255, 255, 0.92); font-size: 1rem; line-height: 1.5; }
    .lo-body { padding: 22px 28px 20px; }
    .lo-badge { margin-bottom: 14px; }
    .lo-desc { margin: 0 0 16px; line-height: 1.6; font-size: 0.95rem; color: var(--dk-text-2, #6b5557); }
    .lo-desc strong { color: var(--dk-text, #3d2c2e); }
    .lo-benefits { list-style: none; margin: 0 0 16px; padding: 0; display: grid; gap: 10px; }
    .lo-benefits li { display: flex; gap: 12px; align-items: flex-start; font-size: 0.92rem; line-height: 1.5; }
    .lo-benefits mat-icon {
      flex: none; width: 32px; height: 32px; font-size: 18px; line-height: 32px; text-align: center; border-radius: 50%;
      background: color-mix(in srgb, #c9a84c 18%, transparent); color: #9a7a1e;
    }
    .lo-limited {
      display: flex; gap: 8px; align-items: center; margin: 0 0 18px; padding: 10px 14px; border-radius: 12px;
      background: color-mix(in srgb, #c9a84c 12%, transparent); font-size: 0.88rem; color: var(--dk-text, #5c4a2a);
    }
    .lo-limited mat-icon { color: #9a7a1e; font-size: 20px; width: 20px; height: 20px; flex: none; }
    /* Sticky so the CTA stays in view when a short screen makes the dialog scroll. */
    .lo-actions {
      display: flex; flex-direction: column; gap: 6px; position: sticky; bottom: 0; z-index: 1;
      margin: 0 -28px; padding: 10px 28px 8px; background: var(--app-surface, #fff);
      box-shadow: 0 -10px 16px -12px rgba(60, 0, 16, 0.25);
    }
    @media (max-width: 480px) { .lo-actions { margin: 0 -20px; padding: 10px 20px 8px; } }
    .lo-cta.mat-mdc-unelevated-button {
      height: 48px; border-radius: 999px; font-weight: 600; font-size: 1rem; letter-spacing: 0.01em;
      background: linear-gradient(135deg, #e1b651 0%, #b97002 100%) !important; color: #3d1a00 !important;
      box-shadow: 0 8px 20px rgba(185, 112, 2, 0.28);
    }
    .lo-later.mat-mdc-button { color: var(--dk-text-2, #6b5557) !important; border-radius: 999px; }
    .lo-trust {
      display: flex; flex-wrap: wrap; justify-content: center; gap: 6px 16px; margin: 16px 0 4px;
      font-size: 0.78rem; color: var(--dk-text-2, #6b5557);
    }
    .lo-trust span { display: inline-flex; align-items: center; gap: 4px; }
    .lo-trust mat-icon { font-size: 16px; width: 16px; height: 16px; color: var(--suhana-maroon, #800020); }
    .lo-fine { margin: 0; text-align: center; font-size: 0.72rem; color: var(--app-text-muted, #8a7476); }
    @media (max-width: 480px) {
      .lo-head { padding: 24px 52px 20px 20px; }
      .lo-body { padding: 18px 20px 16px; }
    }
    @keyframes lo-in { from { opacity: 0; transform: translateY(-6px); } to { opacity: 1; transform: none; } }
    @media (prefers-reduced-motion: reduce) { .lo-head { animation: none; } }
  `],
})
export class LaunchOfferDialogComponent {
  private readonly ref = inject(MatDialogRef<LaunchOfferDialogComponent>);
  private readonly router = inject(Router);
  protected readonly endDate = LAUNCH_OFFER.endDate;

  protected claim(): void {
    this.ref.close('claim');
    this.router.navigate(['/register'], { queryParams: { offer: 'signature' } });
  }

  protected close(): void {
    this.ref.close();
  }
}
