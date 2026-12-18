import { Component, ChangeDetectionStrategy, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { HeaderComponent } from './layout/header/header';
import { FooterComponent } from './layout/footer/footer';
import { HeartbeatService } from './services';
import { AiChatbotComponent } from './features/chatbot/chatbot.component';
import { IncomingCallDialogComponent } from './features/calling/incoming-call-dialog.component';
import { ActiveCallComponent } from './features/calling/active-call.component';
import { CallingService } from './services/calling.service';
import { SeoService } from './core/seo/seo.service';
import { AnalyticsService } from './core/analytics/analytics.service';
import { ConsentBannerComponent } from './core/analytics/consent-banner.component';
import { UserPreferencesService } from './features/preferences/services/user-preferences.service';
import { LaunchOfferService } from './features/launch-offer/launch-offer.service';
import { LaunchOfferBarComponent } from './features/launch-offer/launch-offer-bar.component';

@Component({
  selector: 'app-root',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterOutlet, HeaderComponent, FooterComponent, AiChatbotComponent, ConsentBannerComponent, LaunchOfferBarComponent],
  //imports: [RouterOutlet, HeaderComponent, FooterComponent, AiChatbotComponent, IncomingCallDialogComponent, ActiveCallComponent],
  templateUrl: './app.html',
  styleUrl: './app.scss'
})
export class App {
  // Injecting here ensures each singleton is created on app boot and its
  // internal effect() starts watching auth state immediately.
  private readonly _heartbeat = inject(HeartbeatService);
  private readonly _calling = inject(CallingService);
  // Applies the signed-in user's navigation theme + Light/Dark/System before first render.
  private readonly _preferences = inject(UserPreferencesService);

  constructor() {
    // Per-route <title>, description, robots, canonical, Open Graph and JSON-LD.
    inject(SeoService).init();
    // Optional GA4 — no-op unless configured and the visitor consents.
    inject(AnalyticsService).init();
    // Grand Launch Welcome popup — guests, once, 10 s in (browser only).
    inject(LaunchOfferService).init();
  }
}
