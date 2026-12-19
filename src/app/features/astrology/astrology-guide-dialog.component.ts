import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { MaterialModule } from '../../shared/modules/material.module';
import { AstrologyService } from './astrology.service';
import { AstrologyLanguageSwitchComponent } from './astrology-language-switch.component';
import { AstrologyTerm } from './astrology.model';

/**
 * "Find your Rashi & Nakshatra" — every entry with its meaning and its name in the
 * chosen language, so a member can match what their Jathagam says.
 */
@Component({
  selector: 'app-astrology-guide-dialog',
  imports: [MaterialModule, AstrologyLanguageSwitchComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h2 mat-dialog-title>Find your Rashi &amp; Nakshatra</h2>
    <mat-dialog-content class="agd">
      <p class="agd__intro">They are written on your Jathagam (horoscope). Find the name you know and pick the same one in the form.</p>
      <app-astrology-language-switch />
      <mat-tab-group mat-stretch-tabs="false" animationDuration="0ms">
        @for (tab of tabs; track tab.label) {
          <mat-tab [label]="tab.label">
            <table class="agd__table">
              <tbody>
                @for (t of tab.items(); track t.value) {
                  <tr>
                    <td>
                      <strong>{{ t.value }}</strong>
                      @if (t.english) { <span class="agd__muted">{{ t.english }}</span> }
                    </td>
                    <td class="agd__native">
                      @if (nameOf(t); as n) {
                        <strong [attr.lang]="astro.language()">{{ n.native }}</strong>
                        @if (n.latin) { <span class="agd__muted">{{ n.latin }}</span> }
                      }
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </mat-tab>
        }
      </mat-tab-group>
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button mat-dialog-close>Close</button>
    </mat-dialog-actions>
  `,
  styles: [`
    .agd { max-height: 70vh; }
    .agd__intro { margin: 0 0 12px; color: var(--app-text-secondary, var(--suhana-text-secondary)); }
    app-astrology-language-switch { display: block; margin-bottom: 8px; }
    .agd__table { width: 100%; border-collapse: collapse; margin-top: 8px; }
    .agd__table td { padding: 10px 4px; border-bottom: 1px solid var(--app-border, #eee); vertical-align: top; }
    .agd__table td strong, .agd__table td span { display: block; }
    .agd__native { text-align: right; }
    .agd__native strong { color: var(--app-brand, var(--suhana-maroon)); }
    .agd__muted { font-size: 13px; color: var(--app-text-secondary, var(--suhana-text-secondary)); }
  `],
})
export class AstrologyGuideDialogComponent {
  protected readonly astro = inject(AstrologyService);
  protected readonly tabs = [
    { label: 'Rashi', items: () => this.astro.list('rashi') },
    { label: 'Nakshatra', items: () => this.astro.list('nakshatra') },
    { label: 'Manglik / Dosham', items: () => this.astro.list('manglik') },
  ];

  constructor() {
    this.astro.load();
  }

  protected nameOf(t: AstrologyTerm) {
    return t.names?.[this.astro.language()];
  }
}
