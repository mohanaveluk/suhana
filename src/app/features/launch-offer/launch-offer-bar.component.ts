import { ChangeDetectionStrategy, Component, PLATFORM_ID, computed, inject, signal } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { NavigationEnd, Router, RouterLink } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { filter, map } from 'rxjs';
import { MatIconModule } from '@angular/material/icon';
import { AuthService } from '../../services/auth.service';
import { LAUNCH_OFFER } from './launch-offer.config';

const DISMISS_KEY = 'aurora_launch_bar_hidden';

/**
 * Slim Grand Launch announcement under the site header. Turn it off with
 * `LAUNCH_OFFER.showBanner = false` (it also stops when the launch ends). A visitor can hide it
 * for the rest of the browser session with ✕. Never on admin / provider pages or /register.
 */
@Component({
  selector: 'app-launch-offer-bar',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, MatIconModule],
  template: `
    @if (visible()) {
      <aside class="lb" role="region" aria-label="Grand Launch Welcome offer">
        <div class="lb-inner">
          <mat-icon class="lb-icon" aria-hidden="true">workspace_premium</mat-icon>
          <p class="lb-text">
            <strong>Grand Launch Welcome:</strong>
            @if (signedIn()) {
              your complimentary Signature Membership is active — no payment details required.
            } @else {
              Signature Membership is applied to your profile automatically — no payment details required.
            }
          </p>
          @if (signedIn()) {
            <a class="lb-link" routerLink="/premium">View plans</a>
          } @else {
            <a class="lb-link" routerLink="/register" [queryParams]="{ offer: 'signature' }">Register free</a>
          }
          <button type="button" class="lb-close" aria-label="Hide this message" (click)="hide()">
            <mat-icon>close</mat-icon>
          </button>
        </div>
      </aside>
    }
  `,
  styles: [`
    .lb {
      background: linear-gradient(90deg, #f6ecd2 0%, #fbf4e2 50%, #f6ecd2 100%);
      border-bottom: 1px solid #e3cf98; color: #4a3a17;
    }
    :host-context(html.app-dark) .lb {
      background: linear-gradient(90deg, #3a2c12 0%, #46361a 50%, #3a2c12 100%);
      border-bottom-color: #6b5626; color: #f3e6c4;
    }
    .lb-inner {
      max-width: 1280px; margin: 0 auto; padding: 7px 48px 7px 16px; position: relative;
      display: flex; align-items: center; justify-content: center; gap: 10px; flex-wrap: wrap;
      font-size: 0.88rem; line-height: 1.4; text-align: center;
    }
    .lb-icon { color: #b98a12; font-size: 20px; width: 20px; height: 20px; flex: none; }
    .lb-text { margin: 0; }
    .lb-text strong { color: var(--suhana-maroon, #800020); }
    :host-context(html.app-dark) .lb-text strong { color: #e8d5a0; }
    .lb-link {
      font-weight: 600; white-space: nowrap; color: inherit; text-decoration: underline;
      text-underline-offset: 3px; text-decoration-color: #b98a12;
    }
    .lb-close {
      position: absolute; right: 8px; top: 50%; transform: translateY(-50%);
      width: 32px; height: 32px; border-radius: 50%; border: 0; background: transparent;
      color: inherit; cursor: pointer; display: grid; place-items: center; opacity: 0.75;
    }
    .lb-close:hover { opacity: 1; background: rgba(185, 138, 18, 0.15); }
    .lb-close:focus-visible { outline: 2px solid #b98a12; outline-offset: 1px; }
    .lb-close mat-icon { font-size: 18px; width: 18px; height: 18px; }
    @media (max-width: 600px) {
      .lb-inner { justify-content: flex-start; text-align: left; font-size: 0.82rem; padding-right: 44px; }
      .lb-icon { display: none; }
    }
  `],
})
export class LaunchOfferBarComponent {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly browser = isPlatformBrowser(inject(PLATFORM_ID));

  private readonly hidden = signal(this.readHidden());
  private readonly url = toSignal(
    this.router.events.pipe(
      filter((e): e is NavigationEnd => e instanceof NavigationEnd),
      map((e) => e.urlAfterRedirects),
    ),
    { initialValue: this.router.url },
  );

  protected readonly signedIn = computed(() => this.auth.authenticated());
  protected readonly visible = computed(() => {
    if (!LAUNCH_OFFER.active || !LAUNCH_OFFER.showBanner || this.hidden()) return false;
    const path = (this.url() || '/').split(/[?#]/)[0];
    // /register already carries the same note above its form.
    return !/^\/(admin|providers|register)(\/|$)|^\/[^/]+\/admin(\/|$)/.test(path);
  });

  protected hide(): void {
    this.hidden.set(true);
    if (!this.browser) return;
    try {
      sessionStorage.setItem(DISMISS_KEY, '1');
    } catch {
      /* storage blocked: hidden for this page view only */
    }
  }

  private readHidden(): boolean {
    if (!this.browser) return false;
    try {
      return sessionStorage.getItem(DISMISS_KEY) === '1';
    } catch {
      return false;
    }
  }
}
