import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { MaterialModule } from '../../shared/modules/material.module';
import { AstrologyService } from './astrology.service';

/**
 * "Names in: English | தமிழ்" — hidden while the API offers no other language. Pill toggles for up
 * to two other languages; a compact dropdown beyond that, so six options still fit on a phone.
 */
@Component({
  selector: 'app-astrology-language-switch',
  imports: [MaterialModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (astro.languages().length) {
      <div class="als">
        <span class="als__label">Names in</span>
        @if (astro.languages().length <= 2) {
          <mat-button-toggle-group hideSingleSelectionIndicator aria-label="Language for Rashi and Nakshatra names"
                                   [value]="astro.language()" (change)="astro.choose($event.value)">
            <mat-button-toggle value="en">English</mat-button-toggle>
            @for (l of astro.languages(); track l.code) {
              <mat-button-toggle [value]="l.code" [attr.lang]="l.code">{{ l.nativeName }}</mat-button-toggle>
            }
          </mat-button-toggle-group>
        } @else {
          <mat-form-field appearance="outline" class="als__select" subscriptSizing="dynamic">
            <mat-select aria-label="Language for Rashi and Nakshatra names"
                        [value]="astro.language()" (selectionChange)="astro.choose($event.value)">
              <mat-option value="en">English</mat-option>
              @for (l of astro.languages(); track l.code) {
                <mat-option [value]="l.code"><span [attr.lang]="l.code">{{ l.nativeName }}</span> · {{ l.name }}</mat-option>
              }
            </mat-select>
          </mat-form-field>
        }
      </div>
    }
  `,
  styles: [`
    .als { display: flex; align-items: center; flex-wrap: wrap; gap: 10px; }
    .als__label { font-size: 14px; color: var(--app-text-secondary, var(--suhana-text-secondary)); }
    mat-button-toggle-group { border-radius: 999px; }
    .als__select { width: 190px; --mat-form-field-container-height: 40px;
                   --mat-form-field-container-vertical-padding: 8px; }
  `],
})
export class AstrologyLanguageSwitchComponent {
  protected readonly astro = inject(AstrologyService);

  constructor() {
    this.astro.load();
  }
}
