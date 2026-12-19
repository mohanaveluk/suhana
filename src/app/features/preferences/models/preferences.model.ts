/**
 * Wire model for appearance preferences — mirrors suhana-api
 * `modules/settings/dto/preferences.dto.ts` (GET/PATCH /v1/settings/me/preferences).
 * The API stores ids only; the colours live in `themes/theme.config.ts`.
 */
import type { NavigationThemeId } from '../themes/theme.config';

export type AppearanceMode = 'light' | 'dark' | 'system';
export const APPEARANCE_MODES: readonly AppearanceMode[] = ['light', 'dark', 'system'];

export interface UserPreferencesDto {
  navigationTheme: NavigationThemeId;
  appearanceMode: AppearanceMode;
  /** null when the user has never saved (the API returned defaults). */
  updatedAt: string | null;
  /** Language AI reports are read in ('en', 'ta'…); null until chosen. Older APIs omit it. */
  reportLanguage?: string | null;
}

export type UpdateUserPreferencesDto = Partial<Pick<UserPreferencesDto, 'navigationTheme' | 'appearanceMode' | 'reportLanguage'>>;

/** Auto-save state shown on the Preferences page. */
export type PreferencesSaveStatus = 'idle' | 'saving' | 'saved' | 'error';

export const isAppearanceMode = (v: unknown): v is AppearanceMode =>
  typeof v === 'string' && (APPEARANCE_MODES as readonly string[]).includes(v);
