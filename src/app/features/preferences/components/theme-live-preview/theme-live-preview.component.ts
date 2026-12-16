import { ChangeDetectionStrategy, Component } from '@angular/core';
import { MaterialModule } from '../../../../shared/modules/material.module';

/**
 * A miniature Aurora screen painted ONLY with the live theme tokens (--app-*), so it shows
 * exactly what the selected theme + appearance mode look like. Purely presentational and
 * inert (aria-hidden, nothing focusable).
 */
@Component({
  selector: 'app-theme-live-preview',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MaterialModule],
  template: `
    <div class="lp" aria-hidden="true" inert>
      <div class="lp-header">
        <span class="lp-logo"><img src="/images/goldlogo-trans.png" alt="" /></span>
        <span class="lp-brand">Aurora Matrimony</span>
        <mat-icon class="lp-header-icon">notifications</mat-icon>
        <mat-icon class="lp-header-icon">account_circle</mat-icon>
      </div>
      <nav class="lp-nav">
        <span class="lp-nav-item lp-nav-item--active"><mat-icon>home</mat-icon>Home</span>
        <span class="lp-nav-item lp-nav-item--hover"><mat-icon>search</mat-icon>Search</span>
        <span class="lp-nav-item"><mat-icon>favorite</mat-icon>Matches</span>
        <span class="lp-nav-item"><mat-icon>chat</mat-icon>Chat</span>
      </nav>
      <div class="lp-body">
        <div class="lp-card">
          <div class="lp-card-head">
            <span class="lp-avatar">PS</span>
            <div>
              <div class="lp-card-title">Priya S., 28</div>
              <div class="lp-card-sub">Software Engineer · Chennai</div>
            </div>
            <span class="lp-chip"><mat-icon>verified</mat-icon>92% match</span>
          </div>
          <p class="lp-text">Family-oriented, loves classical music and weekend treks. Looking for a kind, curious partner.</p>
          <div class="lp-field"><mat-icon>search</mat-icon>Search profiles…</div>
          <div class="lp-actions">
            <button mat-flat-button tabindex="-1">Send Interest</button>
            <button mat-stroked-button tabindex="-1">Shortlist</button>
          </div>
        </div>
      </div>
    </div>
  `,
  styles: [`
    :host { display: block; }
    .lp { border-radius: 18px; overflow: hidden; border: 1px solid var(--app-border); background: var(--app-page-bg); box-shadow: 0 8px 24px var(--app-shadow); pointer-events: none; }
    .lp-header { display: flex; align-items: center; gap: 8px; padding: 10px 14px; background: var(--app-header-bg); color: var(--app-header-text); border-bottom: 1px solid var(--app-header-border); }
    .lp-logo { display: inline-flex; width: 38px; height: 29px; padding: 3px 4px; box-sizing: border-box; border-radius: 8px; background: var(--app-navigation-bg); }
    .lp-logo img { width: 100%; height: 100%; object-fit: contain; }
    .lp-brand { font-weight: 700; letter-spacing: .3px; margin-right: auto; }
    .lp-header-icon { font-size: 22px; width: 22px; height: 22px; }
    .lp-nav { display: flex; gap: 4px; padding: 6px; margin: 10px 12px 0; border-radius: 999px; background: var(--app-navigation-bg); }
    .lp-nav-item { display: inline-flex; align-items: center; gap: 4px; padding: 5px 10px; border-radius: 999px; font-size: .78rem; color: var(--app-navigation-text); }
    .lp-nav-item mat-icon { font-size: 16px; width: 16px; height: 16px; }
    .lp-nav-item--active { background: var(--app-navigation-active-bg); color: var(--app-navigation-active-text); font-weight: 700; }
    .lp-nav-item--hover { background: var(--app-navigation-hover-bg); color: var(--app-navigation-hover-text); }
    .lp-body { padding: 14px 12px 16px; }
    .lp-card { border-radius: 14px; padding: 14px; background: var(--app-card-bg); border: 1px solid var(--app-border); }
    .lp-card-head { display: flex; align-items: center; gap: 10px; }
    .lp-avatar { display: grid; place-items: center; width: 38px; height: 38px; border-radius: 50%; background: var(--suhana-gradient); color: var(--app-navigation-hover-text); font-weight: 700; font-size: .8rem; }
    .lp-card-title { font-weight: 600; color: var(--app-text-primary); }
    .lp-card-sub { font-size: .78rem; color: var(--app-text-secondary); }
    .lp-chip { margin-left: auto; display: inline-flex; align-items: center; gap: 3px; padding: 2px 8px; border-radius: 999px; font-size: .72rem; font-weight: 600; background: var(--app-tint); color: var(--app-brand-strong); }
    .lp-chip mat-icon { font-size: 14px; width: 14px; height: 14px; color: var(--app-primary-accent); }
    .lp-text { margin: 10px 0; font-size: .82rem; line-height: 1.5; color: var(--app-text-secondary); }
    .lp-field { display: flex; align-items: center; gap: 6px; padding: 8px 10px; border-radius: 8px; border: 1px solid var(--app-border-strong); background: var(--app-input-bg); color: var(--app-text-muted); font-size: .8rem; }
    .lp-field mat-icon { font-size: 18px; width: 18px; height: 18px; }
    .lp-actions { display: flex; gap: 8px; margin-top: 12px; flex-wrap: wrap; }
  `],
})
export class ThemeLivePreviewComponent {}
