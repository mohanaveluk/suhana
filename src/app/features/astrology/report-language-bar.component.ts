import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatIconModule } from '@angular/material/icon';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatSelectModule } from '@angular/material/select';
import { ReportLanguageInfo } from './astrology.model';
import { ReportLanguageService } from './report-language.service';

/**
 * Language controls on an AI report: a one-time "Read this report in தமிழ்?" offer for members
 * whose mother tongue has a translation, then a "Read in English | தமிழ்" switch, the AI note,
 * and a line when a translation couldn't be made. A choice is saved for every report and
 * `languageChange` asks the page to reload the report in it. Renders nothing without `info`.
 */
@Component({
  selector: 'app-report-language-bar',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatButtonModule, MatButtonToggleModule, MatIconModule, MatFormFieldModule, MatSelectModule],
  template: `
    @if (info(); as i) {
      <div class="rl" [class.rl--dense]="dense()">
        @if (offer(); as lang) {
          <div class="rl-offer" data-testid="report-lang-prompt">
            <div class="rl-offer__title"><mat-icon>translate</mat-icon> Read this report in {{ lang.nativeName }}?</div>
            <p class="rl-muted">Translated by AI. Scores stay the same. You can change this any time in Settings → Preferences.</p>
            <div class="rl-offer__actions">
              <button mat-flat-button type="button" (click)="pick(lang.code)">{{ lang.nativeName }}</button>
              <button mat-button type="button" (click)="pick('en')">Keep English</button>
            </div>
          </div>
        } @else if (i.languages.length > 1) {
          <div class="rl-switch">
            <span class="rl-muted">Read in</span>
            @if (i.languages.length <= 3) {
              <mat-button-toggle-group [value]="i.requested" (change)="pick($event.value)" hideSingleSelectionIndicator
                                       aria-label="Report language">
                @for (l of i.languages; track l.code) {
                  <mat-button-toggle [value]="l.code">{{ l.nativeName }}</mat-button-toggle>
                }
              </mat-button-toggle-group>
            } @else {
              <!-- Six languages don't fit as pills on a phone. -->
              <mat-form-field appearance="outline" class="rl-select" subscriptSizing="dynamic">
                <mat-select aria-label="Report language" [value]="i.requested" (selectionChange)="pick($event.value)">
                  @for (l of i.languages; track l.code) {
                    <mat-option [value]="l.code">
                      <span [attr.lang]="l.code">{{ l.nativeName }}</span>@if (l.code !== 'en') { · {{ l.name }} }
                    </mat-option>
                  }
                </mat-select>
              </mat-form-field>
            }
          </div>
        }
        @if (i.translated && i.note) {
          <p class="rl-note" data-testid="report-lang-note"><mat-icon>auto_awesome</mat-icon> {{ i.note }}</p>
        }
        @if (i.requested !== i.language) {
          <p class="rl-muted" data-testid="report-lang-fallback">
            Couldn't translate this report just now, so it's shown in English. Try again later.
          </p>
        }
      </div>
    }
  `,
  styles: [`
    :host { display: block; }
    .rl { padding: 12px 0 4px; }
    .rl--dense { padding: 4px 0 12px; }
    .rl-muted { margin: 4px 0 0; font-size: 13px; color: var(--app-text-secondary, var(--suhana-text-secondary)); }
    .rl-switch { display: flex; align-items: center; flex-wrap: wrap; gap: 10px; }
    .rl-switch .rl-muted { margin: 0; }
    .rl-select { width: 200px; --mat-form-field-container-height: 40px;
                 --mat-form-field-container-vertical-padding: 8px; }
    .rl-note { display: flex; align-items: center; gap: 6px; margin: 8px 0 0; font-size: 13px;
               color: var(--app-text-secondary, var(--suhana-text-secondary)); }
    .rl-note mat-icon { font-size: 16px; width: 16px; height: 16px; color: var(--suhana-gold); }
    .rl-offer { padding: 12px 14px; border-radius: 12px; border: 1px solid color-mix(in srgb, var(--suhana-gold) 45%, transparent);
                background: color-mix(in srgb, var(--suhana-gold) 10%, var(--app-surface, #fff)); }
    .rl-offer__title { display: flex; align-items: center; gap: 8px; font-weight: 600;
                       color: var(--app-text-primary, var(--suhana-text-primary)); }
    .rl-offer__title mat-icon { color: var(--app-brand, var(--suhana-maroon)); }
    .rl-offer__actions { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 8px; }
  `],
})
export class ReportLanguageBarComponent {
  private readonly svc = inject(ReportLanguageService);

  readonly info = input<ReportLanguageInfo | null | undefined>(null);
  /** Tighter spacing inside a card. */
  readonly dense = input(false);
  readonly languageChange = output<string>();

  protected readonly offer = computed(() => {
    const i = this.info();
    const s = this.svc.suggested();
    return i && s && i.language === 'en' && i.languages.some((l) => l.code === s.code) ? s : null;
  });

  protected pick(code: string): void {
    void this.svc.choose(code);
    if (code !== this.info()?.requested) this.languageChange.emit(code);
  }
}
