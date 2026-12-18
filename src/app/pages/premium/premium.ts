import { Component, ChangeDetectionStrategy, computed, signal, inject, OnInit } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { DecimalPipe } from '@angular/common';
import { MaterialModule } from '../../shared/modules/material.module';
import { PremiumPlan } from '../../models/user.model';
import { ApiService, AuthService } from '../../services';
import { firstValueFrom } from 'rxjs';
import { MembershipBadgeComponent } from '../../features/membership/membership-badge.component';
import { MembershipTierId, normalizeTier, tierInfo } from '../../features/membership/membership-tiers';
import {
  BillingPeriod, LAUNCH_FREE_TIER, durationFor, priceFor, yearlySavingPercent,
} from '../../features/membership/membership-pricing';

@Component({
  selector: 'app-premium',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MaterialModule, MembershipBadgeComponent, DecimalPipe, RouterLink],
  templateUrl: './premium.html',
  styleUrl: './premium.scss',
})
export class PremiumComponent implements OnInit {
  private readonly api    = inject(ApiService);
  private readonly auth   = inject(AuthService);
  private readonly router = inject(Router);

  /** Plan rows (id + features). Prices and durations on screen come from membership-pricing.ts. */
  protected readonly plans = signal<PremiumPlan[]>([
    {
      id: 'essential', name: 'Essential', tier: 'essential', price: 0, duration: 'Forever',
      isPopular: false,
      features: [
        'Create profile', 'Browse limited profiles', 'View 2 matches/day',
        'Basic search filters', 'Email support',
      ],
    },
    {
      id: 'signature', name: 'Signature', tier: 'signature', price: 299, duration: '1 month',
      isPopular: true,
      features: [
        'All Essential features', 'Unlimited matches', 'Priority connection requests',
        'Boost profile visibility', 'Top Match Picks weekly', 'Video introductions',
        'Horoscope matching', 'Chat with icebreakers',
      ],
    },
    {
      id: 'prestige', name: 'Prestige', tier: 'prestige', price: 399, duration: '1 month',
      isPopular: false,
      features: [
        'All Signature features', 'Dedicated relationship advisor', 'Profile verification badge',
        'Premium customer support', 'Exclusive matchmaking events', 'Re-match suggestions',
        'Daily match digest', 'Advanced AI insights',
      ],
    },
  ]);

  protected readonly billing = signal<BillingPeriod>('monthly');
  protected readonly selectedPlan = signal<string | null>(null);
  /** The signed-in member's tier (null for guests) — marks "Your plan". */
  protected readonly currentTier = computed(() =>
    this.auth.authenticated() ? normalizeTier(this.auth.user()?.membership) : null);
  protected readonly isSignedIn = this.auth.authenticated;
  protected readonly launchFreeTier = LAUNCH_FREE_TIER;
  /** Largest yearly saving, for the "Yearly" toggle hint. */
  protected readonly yearlySaving = Math.max(yearlySavingPercent('signature'), yearlySavingPercent('prestige'));

  protected readonly tierInfo = tierInfo;
  protected readonly yearlySavingPercent = yearlySavingPercent;

  protected tierOf(plan: PremiumPlan): MembershipTierId {
    return normalizeTier(plan.tier);
  }

  /** List price for the selected period (0 for Essential). */
  protected listPrice(plan: PremiumPlan): number {
    return priceFor(this.tierOf(plan), this.billing());
  }

  /** Free during the launch: shown struck through to ₹0. */
  protected isLaunchFree(plan: PremiumPlan): boolean {
    return this.tierOf(plan) === this.launchFreeTier;
  }

  protected isFree(plan: PremiumPlan): boolean {
    return this.listPrice(plan) === 0 || this.isLaunchFree(plan);
  }

  protected periodLabel(): string {
    return this.billing() === 'yearly' ? 'year' : 'month';
  }

  /** "That's ₹250 a month" under a yearly price. */
  protected perMonthOfYearly(plan: PremiumPlan): number {
    return Math.round(priceFor(this.tierOf(plan), 'yearly') / 12);
  }

  async ngOnInit(): Promise<void> {
    try {
      const apiPlans = await firstValueFrom(this.api.getPlans());
      if (Array.isArray(apiPlans) && apiPlans.length > 0) {
        const order: MembershipTierId[] = ['essential', 'signature', 'prestige'];
        this.plans.set(
          apiPlans
            .map((p) => ({ ...p, tier: normalizeTier(p.tier) }))
            .sort((a, b) => order.indexOf(a.tier) - order.indexOf(b.tier)),
        );
      }
    } catch { /* use default plans */ }
  }

  selectPlan(plan: PremiumPlan): void {
    if (this.isFree(plan) || this.currentTier() === plan.tier) return;
    const period = this.billing();
    const checkoutPlan: PremiumPlan = {
      ...plan,
      name: tierInfo(plan.tier).label,
      price: this.listPrice(plan),
      duration: durationFor(period),
    };
    this.selectedPlan.set(plan.id);
    this.router.navigate(['/premium/payment'], {
      queryParams: { planId: plan.id, tier: plan.tier, billing: period },
      state: { plan: checkoutPlan },
    });
  }

  async subscribe(planId: string): Promise<void> {
    try {
      await firstValueFrom(this.api.subscribePlan(planId, this.billing()));
      const plan = this.plans().find((p) => p.id === planId);
      this.auth.updateMembership(plan?.tier ?? planId);
      this.selectedPlan.set(planId);
    } catch { /* handle error */ }
  }
}
