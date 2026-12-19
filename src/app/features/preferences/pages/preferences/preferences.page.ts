import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { Location } from '@angular/common';
import { RouterLink } from '@angular/router';
import { MaterialModule } from '../../../../shared/modules/material.module';
import { UserPreferencesService } from '../../services/user-preferences.service';
import { NAVIGATION_THEMES, NavigationThemeId } from '../../themes/theme.config';
import { AppearanceMode } from '../../models/preferences.model';
import { ThemeLivePreviewComponent } from '../../components/theme-live-preview/theme-live-preview.component';
import { ReportLanguageService } from '../../../astrology/report-language.service';

interface ModeOption { id: AppearanceMode; label: string; icon: string; description: string }

/**
 * /settings/preferences — navigation colour theme + Light / Dark / System.
 * Every choice applies instantly and auto-saves (UserPreferencesService). Both option
 * groups are ARIA radio groups with roving focus: arrow keys move and select, the
 * selected option carries a check mark and "Selected" label, not just a colour.
 */
@Component({
  selector: 'app-preferences-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MaterialModule, RouterLink, ThemeLivePreviewComponent],
  templateUrl: './preferences.page.html',
  styleUrl: './preferences.page.scss',
})
export class PreferencesPage {
  protected readonly prefs = inject(UserPreferencesService);
  protected readonly reportLanguage = inject(ReportLanguageService);
  private readonly location = inject(Location);

  protected readonly themes = NAVIGATION_THEMES;
  protected readonly modes: readonly ModeOption[] = [
    { id: 'light', label: 'Light', icon: 'light_mode', description: 'Bright, airy surfaces — the classic Aurora look.' },
    { id: 'dark', label: 'Dark', icon: 'dark_mode', description: 'Deep, low-glare surfaces that are easier on the eyes at night.' },
    { id: 'system', label: 'System Default', icon: 'contrast', description: 'Matches your device and switches automatically when it does.' },
  ];

  protected readonly selectedTheme = this.prefs.navigationThemeId;
  protected readonly selectedMode = this.prefs.appearanceMode;
  protected readonly systemModeLabel = computed(() => (this.prefs.systemPrefersDark() ? 'Dark' : 'Light'));

  protected readonly statusText = computed(() => {
    switch (this.prefs.saveStatus()) {
      case 'saving': return 'Saving preferences…';
      case 'saved': return 'Preferences saved.';
      case 'error': return 'Unable to save preferences.';
      default: return 'Changes are saved automatically.';
    }
  });

  protected selectTheme(id: NavigationThemeId): void {
    this.prefs.setNavigationTheme(id);
  }

  protected selectMode(id: AppearanceMode): void {
    this.prefs.setAppearanceMode(id);
  }

  protected retry(): void {
    this.prefs.retry();
  }

  protected goBack(): void {
    this.location.back();
  }

  private readonly themeIds = this.themes.map((t) => t.id);
  private readonly modeIds = this.modes.map((m) => m.id);

  protected onThemeKeydown(e: KeyboardEvent): void {
    this.onRadioKeydown(e, this.themeIds, this.selectedTheme(), (id) => this.selectTheme(id));
  }

  protected onModeKeydown(e: KeyboardEvent): void {
    this.onRadioKeydown(e, this.modeIds, this.selectedMode(), (id) => this.selectMode(id));
  }

  /** Radio-group keyboard support: arrows move focus and select; Home/End jump. */
  private onRadioKeydown<T extends string>(event: KeyboardEvent, ids: readonly T[], current: T, select: (id: T) => void): void {
    const i = ids.indexOf(current);
    let next = -1;
    switch (event.key) {
      case 'ArrowRight': case 'ArrowDown': next = (i + 1) % ids.length; break;
      case 'ArrowLeft': case 'ArrowUp': next = (i - 1 + ids.length) % ids.length; break;
      case 'Home': next = 0; break;
      case 'End': next = ids.length - 1; break;
      case ' ': case 'Enter':
        event.preventDefault();
        select(current);
        return;
      default: return;
    }
    event.preventDefault();
    select(ids[next]);
    const group = (event.currentTarget as HTMLElement).closest('[role="radiogroup"]');
    const target = group?.querySelectorAll<HTMLElement>('[role="radio"]')[next];
    target?.focus();
  }

}
