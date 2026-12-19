import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { MaterialModule } from '../../shared/modules/material.module';
import { AstrologyService } from './astrology.service';

/** "Names in: English | தமிழ்" — hidden while the API offers no other language. */
@Component({
  selector: 'app-astrology-language-switch',
  imports: [MaterialModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (astro.languages().length) {
      <div class="als">
        <span class="als__label">Names in</span>
        <mat-button-toggle-group hideSingleSelectionIndicator aria-label="Language for Rashi and Nakshatra names"
                                 [value]="astro.language()" (change)="astro.choose($event.value)">
          <mat-button-toggle value="en">English</mat-button-toggle>
          @for (l of astro.languages(); track l.code) {
            <mat-button-toggle [value]="l.code" [attr.lang]="l.code">{{ l.nativeName }}</mat-button-toggle>
          }
        </mat-button-toggle-group>
      </div>
    }
  `,
  styles: [`
    .als { display: flex; align-items: center; flex-wrap: wrap; gap: 10px; }
    .als__label { font-size: 14px; color: var(--app-text-secondary, var(--suhana-text-secondary)); }
    mat-button-toggle-group { border-radius: 999px; }
  `],
})
export class AstrologyLanguageSwitchComponent {
  protected readonly astro = inject(AstrologyService);

  constructor() {
    this.astro.load();
  }
}
