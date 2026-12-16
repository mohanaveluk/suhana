import { DestroyRef, Injectable, PLATFORM_ID, computed, effect, inject, signal, untracked } from '@angular/core';
import { DOCUMENT, isPlatformBrowser } from '@angular/common';
import { firstValueFrom } from 'rxjs';
import { ApiService } from '../../../services/api.service';
import { AuthService } from '../../../services/auth.service';
import {
  AppearanceMode, PreferencesSaveStatus, UserPreferencesDto, isAppearanceMode,
} from '../models/preferences.model';
import {
  DEFAULT_NAVIGATION_THEME_ID, NavigationTheme, NavigationThemeId, ThemeModePalette,
  getNavigationTheme, isNavigationThemeId, normalizeNavigationThemeId, paletteFor,
} from '../themes/theme.config';

/** Palette field → CSS custom property written on <html> (consumed by src/styles.scss). */
const PALETTE_VARS: Readonly<Record<keyof ThemeModePalette, string>> = {
  navigationBg: '--app-navigation-bg',
  navigationText: '--app-navigation-text',
  activeNavBg: '--app-navigation-active-bg',
  activeNavText: '--app-navigation-active-text',
  hoverBg: '--app-navigation-hover-bg',
  hoverText: '--app-navigation-hover-text',
  accent: '--app-primary-accent',
  headerBg: '--app-header-bg',
  headerText: '--app-header-text',
  buttonBg: '--app-button-bg',
  buttonText: '--app-button-text',
  link: '--app-link',
  icon: '--app-icon',
  selectedBg: '--app-selected-bg',
  selectedText: '--app-selected-text',
  pageBg: '--app-page-bg',
  surface: '--app-surface',
  surfaceRaised: '--app-surface-raised',
  border: '--app-border',
  textPrimary: '--app-text-primary',
  textSecondary: '--app-text-secondary',
};

/** Signed-in default when the user has never saved preferences. */
export const DEFAULT_APPEARANCE_MODE: AppearanceMode = 'system';
/** Guests and public pages always get the brand look: default theme, light. */
export const GUEST_APPEARANCE_MODE: Exclude<AppearanceMode, 'system'> = 'light';
/** Auto-save waits this long after the last change before sending. */
export const PREFERENCES_SAVE_DEBOUNCE_MS = 400;
/** Class on <html> while the resolved appearance is dark. */
export const DARK_CLASS = 'app-dark';

const CACHE_PREFIX = 'suhana_prefs_';

interface Prefs { navigationTheme: NavigationThemeId; appearanceMode: AppearanceMode }

/**
 * Per-user appearance preferences: navigation colour theme + Light / Dark / System.
 *
 * - The API (`GET/PATCH /v1/settings/me/preferences`) is the source of truth. A user-scoped
 *   localStorage copy (`suhana_prefs_<userId>`) is only a first-paint optimisation.
 * - Applies globally by writing the selected theme's palette FOR THE RESOLVED MODE as CSS
 *   custom properties on <html> (`--app-navigation-*`, `--app-header-*`, `--app-button-*`,
 *   `--app-link`, `--app-surface` …; `src/styles.scss` derives the rest, the legacy `--suhana-*`
 *   tokens and Material's `--mat-sys-*` from them) and toggling `html.app-dark` + `color-scheme`.
 * - Retired theme ids (first collection) are mapped to their new colour family everywhere.
 * - Auto-save: debounced, one request in flight at a time, always sends the full current state,
 *   so a late response can never revert a newer choice and "saved" is only reported once the
 *   latest choice is confirmed.
 * - Follows the signed-in user: a user switch or logout drops all state (and ignores responses
 *   still in flight for the previous user); guests get the default brand look.
 * - Prerender-safe: touches document / matchMedia / localStorage only in the browser.
 */
@Injectable({ providedIn: 'root' })
export class UserPreferencesService {
  private readonly api = inject(ApiService);
  private readonly auth = inject(AuthService);
  private readonly document = inject(DOCUMENT);
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));

  // ── State ────────────────────────────────────────────────────────────────
  private readonly userId = signal<string | null>(null);
  private readonly _theme = signal<NavigationThemeId>(DEFAULT_NAVIGATION_THEME_ID);
  private readonly _mode = signal<AppearanceMode>(DEFAULT_APPEARANCE_MODE);
  private readonly _systemDark = signal(false);
  private readonly _status = signal<PreferencesSaveStatus>('idle');
  private readonly _loaded = signal(false);

  /** Selected theme id (the default for guests). */
  readonly navigationThemeId = this._theme.asReadonly();
  /** Selected appearance mode (what the user chose — may be 'system'). */
  readonly appearanceMode = this._mode.asReadonly();
  readonly theme = computed<NavigationTheme>(() => getNavigationTheme(this._theme()));
  /** OS preference, live. */
  readonly systemPrefersDark = this._systemDark.asReadonly();
  /** What is actually painted: guests are always light; 'system' follows the OS. */
  readonly resolvedMode = computed<'light' | 'dark'>(() => {
    if (!this.userId()) return GUEST_APPEARANCE_MODE;
    const m = this._mode();
    return m === 'system' ? (this._systemDark() ? 'dark' : 'light') : m;
  });
  readonly saveStatus = this._status.asReadonly();
  /** True once the server copy for the current user has been fetched (or failed). */
  readonly loaded = this._loaded.asReadonly();

  // ── Save queue bookkeeping (plain fields: not rendered) ────────────────────
  /** Bumped on every user switch / logout; responses from an older generation are ignored. */
  private generation = 0;
  private saveTimer: ReturnType<typeof setTimeout> | null = null;
  private inFlight = false;
  private resendAfterFlight = false;
  /** A local change happened after the current user's GET started — the GET must not overwrite it. */
  private editedSinceLoad = false;
  private mediaQuery: MediaQueryList | null = null;

  constructor() {
    if (this.isBrowser && typeof window.matchMedia === 'function') {
      this.mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
      this._systemDark.set(this.mediaQuery.matches);
      const onChange = (e: MediaQueryListEvent) => this._systemDark.set(e.matches);
      this.mediaQuery.addEventListener?.('change', onChange);
      inject(DestroyRef).onDestroy(() => this.mediaQuery?.removeEventListener?.('change', onChange));
    }

    // Restored sessions (AuthService reads localStorage synchronously) get their cached look
    // before the first render; the effect below then confirms it with the API.
    this.onUserChanged(untracked(() => this.auth.user()?.id ?? null));

    effect(() => {
      const id = this.auth.authenticated() ? (this.auth.user()?.id ?? null) : null;
      untracked(() => { if (id !== this.userId()) this.onUserChanged(id); });
    });

    // Paint whenever the theme or the resolved mode changes.
    effect(() => this.apply(this.theme(), this.resolvedMode()));
  }

  // ── Public API ─────────────────────────────────────────────────────────────

  setNavigationTheme(id: NavigationThemeId): void {
    if (!this.userId() || !isNavigationThemeId(id) || id === this._theme()) return;
    this._theme.set(id);
    this.changed();
  }

  setAppearanceMode(mode: AppearanceMode): void {
    if (!this.userId() || !isAppearanceMode(mode) || mode === this._mode()) return;
    this._mode.set(mode);
    this.changed();
  }

  /** Re-send the current choice now (after "Unable to save preferences."). */
  retry(): void {
    if (!this.userId()) return;
    this.clearTimer();
    this._status.set('saving');
    void this.flush();
  }

  /** Fetches the server copy for the signed-in user (called automatically on sign-in). */
  async load(): Promise<void> {
    const userId = this.userId();
    if (!userId) return;
    const gen = this.generation;
    this.editedSinceLoad = false;
    try {
      const res = await firstValueFrom(this.api.getUserPreferences());
      if (gen !== this.generation || this.editedSinceLoad) return;
      this.adopt(res);
      this.writeCache(userId);
    } catch {
      // Keep the cached / default look; the page can still save a new choice.
    } finally {
      if (gen === this.generation) this._loaded.set(true);
    }
  }

  // ── Internals ──────────────────────────────────────────────────────────────

  private onUserChanged(id: string | null): void {
    this.generation++;
    this.clearTimer();
    this.inFlight = false;
    this.resendAfterFlight = false;
    this.editedSinceLoad = false;
    this._status.set('idle');
    this._loaded.set(false);
    this.userId.set(id);

    const cached = id ? this.readCache(id) : null;
    this._theme.set(cached?.navigationTheme ?? DEFAULT_NAVIGATION_THEME_ID);
    this._mode.set(cached?.appearanceMode ?? DEFAULT_APPEARANCE_MODE);

    if (id) void this.load();
  }

  private changed(): void {
    this.editedSinceLoad = true;
    const id = this.userId();
    if (id) this.writeCache(id);
    this._status.set('saving');
    this.clearTimer();
    this.saveTimer = setTimeout(() => {
      this.saveTimer = null;
      void this.flush();
    }, PREFERENCES_SAVE_DEBOUNCE_MS);
  }

  /** Sends the full current state; serialised so requests can't overtake each other. */
  private async flush(): Promise<void> {
    if (!this.userId()) return;
    if (this.inFlight) {
      this.resendAfterFlight = true;
      return;
    }
    const gen = this.generation;
    const sent: Prefs = { navigationTheme: this._theme(), appearanceMode: this._mode() };
    this.inFlight = true;
    let failed = false;
    let res: UserPreferencesDto | null = null;
    try {
      res = await firstValueFrom(this.api.updateUserPreferences(sent));
    } catch {
      failed = true;
    }
    if (gen !== this.generation) return; // user switched / logged out meanwhile
    this.inFlight = false;

    const newerPending = this.resendAfterFlight || this.saveTimer !== null
      || sent.navigationTheme !== this._theme() || sent.appearanceMode !== this._mode();
    if (newerPending) {
      // A newer choice exists: its own request decides the status. Never report success
      // (or adopt this older response) on its behalf.
      this.resendAfterFlight = false;
      if (this.saveTimer === null) void this.flush();
      return;
    }
    if (failed || !res) {
      this._status.set('error');
      return;
    }
    this.adopt(res);
    const id = this.userId();
    if (id) this.writeCache(id);
    this._status.set('saved');
  }

  private adopt(res: Partial<UserPreferencesDto> | null | undefined): void {
    this._theme.set(normalizeNavigationThemeId(res?.navigationTheme));
    this._mode.set(isAppearanceMode(res?.appearanceMode) ? res!.appearanceMode : DEFAULT_APPEARANCE_MODE);
  }

  private clearTimer(): void {
    if (this.saveTimer !== null) clearTimeout(this.saveTimer);
    this.saveTimer = null;
  }

  private apply(theme: NavigationTheme, mode: 'light' | 'dark'): void {
    if (!this.isBrowser) return;
    const root = this.document.documentElement;
    const palette = paletteFor(theme, mode);
    for (const [key, cssVar] of Object.entries(PALETTE_VARS) as [keyof ThemeModePalette, string][]) {
      root.style.setProperty(cssVar, palette[key]);
    }
    root.classList.toggle(DARK_CLASS, mode === 'dark');
    root.style.colorScheme = mode;
    root.setAttribute('data-nav-theme', theme.id);
    const meta = this.document.querySelector('meta[name="theme-color"]');
    meta?.setAttribute('content', palette.navigationBg);
  }

  private readCache(userId: string): Prefs | null {
    if (!this.isBrowser) return null;
    try {
      const raw = localStorage.getItem(CACHE_PREFIX + userId);
      if (!raw) return null;
      const p = JSON.parse(raw) as Partial<Prefs>;
      return {
        navigationTheme: normalizeNavigationThemeId(p.navigationTheme),
        appearanceMode: isAppearanceMode(p.appearanceMode) ? p.appearanceMode : DEFAULT_APPEARANCE_MODE,
      };
    } catch {
      return null;
    }
  }

  private writeCache(userId: string): void {
    if (!this.isBrowser) return;
    try {
      localStorage.setItem(CACHE_PREFIX + userId, JSON.stringify({
        navigationTheme: this._theme(), appearanceMode: this._mode(),
      } satisfies Prefs));
    } catch { /* storage full / disabled: the API copy still applies */ }
  }
}
