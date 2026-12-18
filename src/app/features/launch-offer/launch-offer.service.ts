import { DestroyRef, Injectable, PLATFORM_ID, effect, inject } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { NavigationEnd, Router } from '@angular/router';
import { MatDialog } from '@angular/material/dialog';
import { filter } from 'rxjs';
import { AuthService } from '../../services/auth.service';
import { AnalyticsService } from '../../core/analytics/analytics.service';
import { LAUNCH_OFFER, isLaunchOfferExcluded } from './launch-offer.config';
import { LaunchOfferDialogComponent } from './launch-offer-dialog.component';

/**
 * Opens the Grand Launch Welcome popup once per visitor: guests only, 10 s after the first page,
 * never on excluded paths or while the cookie banner is up. If the moment isn't right when the
 * 10 s pass (excluded page, banner showing), it waits for the next navigation / banner answer.
 */
@Injectable({ providedIn: 'root' })
export class LaunchOfferService {
  private readonly router = inject(Router);
  private readonly dialog = inject(MatDialog);
  private readonly auth = inject(AuthService);
  private readonly analytics = inject(AnalyticsService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly browser = isPlatformBrowser(inject(PLATFORM_ID));

  private due = false;
  private done = false;

  constructor() {
    // Re-check when the visitor answers the cookie banner or signs in.
    effect(() => {
      this.analytics.needsConsent();
      this.auth.authenticated();
      this.tryOpen();
    });
  }

  init(): void {
    if (!this.browser || !LAUNCH_OFFER.active || this.seen()) {
      this.done = true;
      return;
    }
    const timer = setTimeout(() => {
      this.due = true;
      this.tryOpen();
    }, LAUNCH_OFFER.delayMs);
    const sub = this.router.events
      .pipe(filter((e): e is NavigationEnd => e instanceof NavigationEnd))
      .subscribe(() => this.tryOpen());
    this.destroyRef.onDestroy(() => {
      clearTimeout(timer);
      sub.unsubscribe();
    });
  }

  private tryOpen(): void {
    if (!this.due || this.done) return;
    if (this.auth.authenticated()) {
      this.done = true; // members already hold the offer
      return;
    }
    if (this.analytics.needsConsent() || isLaunchOfferExcluded(this.router.url)) return;
    if (this.dialog.openDialogs.length > 0) return; // never stack on another dialog
    this.done = true;
    this.markSeen();
    this.dialog.open(LaunchOfferDialogComponent, {
      width: '880px',
      maxWidth: 'calc(100vw - 32px)',
      maxHeight: 'calc(100dvh - 32px)',
      panelClass: 'launch-offer-panel',
      autoFocus: 'first-tabbable',
      restoreFocus: true,
      ariaLabelledBy: 'launch-offer-title',
    });
  }

  private seen(): boolean {
    try {
      return localStorage.getItem(LAUNCH_OFFER.storageKey) !== null;
    } catch {
      return false;
    }
  }

  private markSeen(): void {
    try {
      localStorage.setItem(LAUNCH_OFFER.storageKey, new Date().toISOString());
    } catch {
      /* private mode: it may show again next visit — acceptable */
    }
  }
}
