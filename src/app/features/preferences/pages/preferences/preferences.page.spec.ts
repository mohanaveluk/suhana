import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { signal } from '@angular/core';
import { PreferencesPage } from './preferences.page';
import { UserPreferencesService } from '../../services/user-preferences.service';
import { getNavigationTheme } from '../../themes/theme.config';

function fakePrefs() {
  const theme = signal('aurora-classic' as any);
  const mode = signal('system' as any);
  const status = signal('idle' as any);
  return {
    navigationThemeId: theme, appearanceMode: mode, saveStatus: status,
    systemPrefersDark: signal(true), resolvedMode: signal<'light' | 'dark'>('dark'),
    theme: () => getNavigationTheme(theme()),
    setNavigationTheme: vi.fn((id: string) => theme.set(id)),
    setAppearanceMode: vi.fn((m: string) => mode.set(m)),
    retry: vi.fn(),
  };
}

describe('PreferencesPage', () => {
  let fixture: ComponentFixture<PreferencesPage>;
  let prefs: ReturnType<typeof fakePrefs>;
  const el = () => fixture.nativeElement as HTMLElement;

  beforeEach(() => {
    prefs = fakePrefs();
    TestBed.configureTestingModule({
      imports: [PreferencesPage],
      providers: [provideRouter([]), { provide: UserPreferencesService, useValue: prefs }],
    });
    fixture = TestBed.createComponent(PreferencesPage);
    fixture.detectChanges();
  });

  it('renders the heading, 18 theme radios and 3 appearance radios', () => {
    expect(el().querySelector('h1')?.textContent).toContain('Personalize Your Aurora Experience');
    const groups = el().querySelectorAll('[role="radiogroup"]');
    expect(groups[0].querySelectorAll('[role="radio"]').length).toBe(18);
    expect(groups[1].querySelectorAll('[role="radio"]').length).toBe(3);
  });

  it('marks the selection with aria-checked, a roving tabindex and a visible "Selected" label', () => {
    const radios = el().querySelectorAll<HTMLElement>('.pf-theme');
    expect(radios[0].getAttribute('aria-checked')).toBe('true');
    expect(radios[0].tabIndex).toBe(0);
    expect(radios[1].tabIndex).toBe(-1);
    expect(radios[0].textContent).toContain('Selected');
  });

  it('lists Aurora Classic first, with the Default badge', () => {
    const first = el().querySelectorAll<HTMLElement>('.pf-theme')[0];
    expect(first.textContent).toContain('Aurora Classic');
    expect(first.textContent).toContain('Default');
  });

  it('clicking a theme card selects it', () => {
    el().querySelectorAll<HTMLElement>('.pf-theme')[3].click();
    fixture.detectChanges();
    expect(prefs.setNavigationTheme).toHaveBeenCalledWith('turquoise-royale');
    expect(el().querySelectorAll('.pf-theme')[3].getAttribute('aria-checked')).toBe('true');
  });

  it('arrow keys move and select within a group', () => {
    const first = el().querySelectorAll<HTMLElement>('.pf-theme')[0];
    first.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    expect(prefs.setNavigationTheme).toHaveBeenCalledWith('aurora-signature');
    const mode = el().querySelectorAll<HTMLElement>('.pf-mode')[2];
    mode.dispatchEvent(new KeyboardEvent('keydown', { key: 'Home', bubbles: true }));
    expect(prefs.setAppearanceMode).toHaveBeenCalledWith('light');
  });

  it('shows the Default / Recommended / Romantic pick badges', () => {
    const text = el().querySelector('.pf-theme-grid')!.textContent!;
    expect(text).toContain('Default');
    expect(text).toContain('Recommended');
    expect(text).toContain('Romantic pick');
  });

  it('explains System with the current device setting', () => {
    expect(el().querySelector('#pf-system-note')?.textContent).toContain('Dark');
  });

  it('shows the auto-save states, and Retry only on failure', () => {
    const status = () => el().querySelector('[role="status"]')!;
    prefs.saveStatus.set('saving'); fixture.detectChanges();
    expect(status().textContent).toContain('Saving preferences…');
    prefs.saveStatus.set('saved'); fixture.detectChanges();
    expect(status().textContent).toContain('Preferences saved.');
    expect(status().querySelector('button')).toBeNull();
    prefs.saveStatus.set('error'); fixture.detectChanges();
    expect(status().textContent).toContain('Unable to save preferences.');
    (status().querySelector('button') as HTMLButtonElement).click();
    expect(prefs.retry).toHaveBeenCalled();
  });
});
