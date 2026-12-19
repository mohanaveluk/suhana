import { Injectable, PLATFORM_ID, computed, effect, inject, signal } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { firstValueFrom } from 'rxjs';
import { ApiService } from '../../services/api.service';
import { AuthService } from '../../services/auth.service';
import { AstrologyService } from './astrology.service';
import { AstrologyLanguage, ENGLISH_REPORT_LANGUAGE, ReportLanguageOption } from './astrology.model';

/**
 * The language a member reads AI reports in (View match birth-date reading, AI horoscope
 * report). Saved on the account as `reportLanguage` in /v1/settings/me/preferences, so the
 * website and the mobile app share it. The API translates reports into it by default; pages
 * pass `lang` only right after a switch. Resets when the signed-in user changes.
 */
@Injectable({ providedIn: 'root' })
export class ReportLanguageService {
  private readonly api = inject(ApiService);
  private readonly auth = inject(AuthService);
  private readonly astro = inject(AstrologyService);
  private readonly browser = isPlatformBrowser(inject(PLATFORM_ID));

  private readonly _saved = signal<string | null>(null);
  private readonly _loaded = signal(false);
  private generation = 0;

  /** The saved choice; null until the member picks one. */
  readonly saved = this._saved.asReadonly();
  readonly loaded = this._loaded.asReadonly();

  /** English plus every language the API translates into (from the astrology terms). */
  readonly options = computed<ReportLanguageOption[]>(() => [
    ENGLISH_REPORT_LANGUAGE,
    ...this.astro.languages().map(({ code, name, nativeName }) => ({ code, name, nativeName })),
  ]);

  /**
   * The language to offer once on a report ("Read this report in தமிழ்?"): the member's
   * mother-tongue language while they have never chosen. Null when there is nothing to offer.
   */
  readonly suggested = computed<AstrologyLanguage | null>(() => {
    if (!this._loaded() || this._saved() !== null) return null;
    const code = this.astro.language();
    return code === 'en' ? null : this.astro.languages().find((l) => l.code === code) ?? null;
  });

  constructor() {
    effect(() => {
      const id = this.auth.user()?.id ?? null;
      this.generation++;
      this._saved.set(null);
      this._loaded.set(false);
      if (id && this.browser) void this.load(this.generation);
    });
  }

  private async load(gen: number): Promise<void> {
    this.astro.load();
    try {
      const prefs = await firstValueFrom(this.api.getUserPreferences());
      if (gen === this.generation) this._saved.set(prefs?.reportLanguage || null);
    } catch {
      // Treated as "not chosen"; reports still come back in English.
    } finally {
      if (gen === this.generation) this._loaded.set(true);
    }
  }

  /** Saves the choice for every report. Resolves once saved (or failed — the choice stays). */
  async choose(code: string): Promise<void> {
    this._saved.set(code);
    try {
      await firstValueFrom(this.api.updateUserPreferences({ reportLanguage: code }));
    } catch {
      // Keep it for this visit; pages pass it as ?lang= anyway.
    }
  }
}
