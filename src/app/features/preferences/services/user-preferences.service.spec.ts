import { TestBed } from '@angular/core/testing';
import { PLATFORM_ID, signal } from '@angular/core';
import { Subject } from 'rxjs';
import { ApiService } from '../../../services/api.service';
import { AuthService } from '../../../services/auth.service';
import { DARK_CLASS, PREFERENCES_SAVE_DEBOUNCE_MS, UserPreferencesService } from './user-preferences.service';
import { UpdateUserPreferencesDto, UserPreferencesDto } from '../models/preferences.model';

/** Controllable API: every call returns a Subject the test resolves / fails explicitly. */
function fakeApi() {
  const gets: Subject<UserPreferencesDto>[] = [];
  const patches: { body: UpdateUserPreferencesDto; res: Subject<UserPreferencesDto> }[] = [];
  return {
    gets, patches,
    getUserPreferences: () => { const s = new Subject<UserPreferencesDto>(); gets.push(s); return s; },
    updateUserPreferences: (body: UpdateUserPreferencesDto) => { const s = new Subject<UserPreferencesDto>(); patches.push({ body, res: s }); return s; },
  };
}
const reply = (s: Subject<UserPreferencesDto>, v: Partial<UserPreferencesDto>) => {
  s.next({ navigationTheme: 'aurora-classic', appearanceMode: 'system', updatedAt: null, ...v } as UserPreferencesDto);
  s.complete();
};
const flushMicrotasks = () => new Promise<void>((r) => setTimeout(r, 0));

let mqListeners: ((e: { matches: boolean }) => void)[] = [];
function mockMatchMedia(initialDark: boolean) {
  mqListeners = [];
  (window as any).matchMedia = () => ({
    matches: initialDark,
    addEventListener: (_: string, fn: any) => mqListeners.push(fn),
    removeEventListener: () => {},
  });
}

function setup(opts: { user?: { id: string } | null; cache?: Record<string, unknown>; systemDark?: boolean } = {}) {
  localStorage.clear();
  for (const [k, v] of Object.entries(opts.cache ?? {})) localStorage.setItem(k, JSON.stringify(v));
  mockMatchMedia(!!opts.systemDark);
  document.documentElement.classList.remove(DARK_CLASS);
  const user = signal<{ id: string } | null>(opts.user === undefined ? { id: 'u1' } : opts.user);
  const auth = { user, authenticated: () => !!user() };
  const api = fakeApi();
  TestBed.resetTestingModule();
  TestBed.configureTestingModule({
    providers: [
      { provide: ApiService, useValue: api },
      { provide: AuthService, useValue: auth },
      { provide: PLATFORM_ID, useValue: 'browser' },
    ],
  });
  const svc = TestBed.inject(UserPreferencesService);
  TestBed.tick();
  return { svc, api, user };
}

describe('UserPreferencesService', () => {
  afterEach(() => vi.useRealTimers());

  it('guests get the default brand look (Aurora Signature, light) and nothing is fetched', () => {
    const { svc, api } = setup({ user: null, systemDark: true });
    expect(svc.navigationThemeId()).toBe('aurora-classic');
    expect(svc.resolvedMode()).toBe('light');
    expect(api.gets.length).toBe(0);
    expect(document.documentElement.classList.contains(DARK_CLASS)).toBe(false);
  });

  it('restores from the server after sign-in and applies it to <html>', async () => {
    const { svc, api } = setup();
    expect(api.gets.length).toBe(1);
    reply(api.gets[0], { navigationTheme: 'sapphire-elegance', appearanceMode: 'dark' });
    await flushMicrotasks();
    TestBed.tick();
    expect(svc.navigationThemeId()).toBe('sapphire-elegance');
    expect(svc.resolvedMode()).toBe('dark');
    expect(document.documentElement.classList.contains(DARK_CLASS)).toBe(true);
    expect(document.documentElement.style.getPropertyValue('--app-navigation-bg')).toBe('#0E1E45'); // Sapphire, dark palette
    expect(JSON.parse(localStorage.getItem('suhana_prefs_u1')!)).toEqual({ navigationTheme: 'sapphire-elegance', appearanceMode: 'dark' });
  });

  it('paints the user-scoped cache immediately, before the server answers', () => {
    const { svc } = setup({ cache: { suhana_prefs_u1: { navigationTheme: 'peacock-heritage', appearanceMode: 'light' } } });
    expect(svc.navigationThemeId()).toBe('peacock-heritage');
    expect(svc.appearanceMode()).toBe('light');
  });

  it('falls back to Aurora Signature + System when the server has nothing / fails', async () => {
    const { svc, api } = setup();
    api.gets[0].error(new Error('offline'));
    await flushMicrotasks();
    expect(svc.navigationThemeId()).toBe('aurora-classic');
    expect(svc.appearanceMode()).toBe('system');
    expect(svc.loaded()).toBe(true);
  });

  it('auto-saves after the debounce and reports success only once confirmed', async () => {
    vi.useFakeTimers();
    const { svc, api } = setup();
    reply(api.gets[0], {});
    await vi.runAllTimersAsync();
    svc.setNavigationTheme('emerald-luxe');
    expect(svc.saveStatus()).toBe('saving');
    expect(api.patches.length).toBe(0);
    vi.advanceTimersByTime(PREFERENCES_SAVE_DEBOUNCE_MS);
    expect(api.patches.length).toBe(1);
    expect(api.patches[0].body).toEqual({ navigationTheme: 'emerald-luxe', appearanceMode: 'system' });
    expect(svc.saveStatus()).toBe('saving');
    reply(api.patches[0].res, { navigationTheme: 'emerald-luxe', appearanceMode: 'system' });
    await vi.runAllTimersAsync();
    expect(svc.saveStatus()).toBe('saved');
  });

  it('debounces rapid changes into one request with the latest state', async () => {
    vi.useFakeTimers();
    const { svc, api } = setup();
    reply(api.gets[0], {});
    await vi.runAllTimersAsync();
    svc.setNavigationTheme('sapphire-elegance');
    svc.setNavigationTheme('midnight-sapphire');
    svc.setAppearanceMode('dark');
    vi.advanceTimersByTime(PREFERENCES_SAVE_DEBOUNCE_MS);
    expect(api.patches.length).toBe(1);
    expect(api.patches[0].body).toEqual({ navigationTheme: 'midnight-sapphire', appearanceMode: 'dark' });
  });

  it('an older response never reverts a newer choice nor reports false success', async () => {
    vi.useFakeTimers();
    const { svc, api } = setup();
    reply(api.gets[0], {});
    await vi.runAllTimersAsync();
    svc.setNavigationTheme('sapphire-elegance');
    vi.advanceTimersByTime(PREFERENCES_SAVE_DEBOUNCE_MS);
    svc.setNavigationTheme('champagne-luxe');           // newer choice while #1 is in flight
    vi.advanceTimersByTime(PREFERENCES_SAVE_DEBOUNCE_MS); // queued behind #1 (single flight)
    expect(api.patches.length).toBe(1);
    reply(api.patches[0].res, { navigationTheme: 'sapphire-elegance' });
    await vi.runAllTimersAsync();
    expect(svc.navigationThemeId()).toBe('champagne-luxe');
    expect(svc.saveStatus()).toBe('saving');
    expect(api.patches.length).toBe(2);
    expect(api.patches[1].body.navigationTheme).toBe('champagne-luxe');
    reply(api.patches[1].res, { navigationTheme: 'champagne-luxe' });
    await vi.runAllTimersAsync();
    expect(svc.saveStatus()).toBe('saved');
  });

  it('a failure shows the error and Retry re-sends the current choice', async () => {
    vi.useFakeTimers();
    const { svc, api } = setup();
    reply(api.gets[0], {});
    await vi.runAllTimersAsync();
    svc.setAppearanceMode('dark');
    vi.advanceTimersByTime(PREFERENCES_SAVE_DEBOUNCE_MS);
    api.patches[0].res.error(new Error('500'));
    await vi.runAllTimersAsync();
    expect(svc.saveStatus()).toBe('error');
    expect(svc.appearanceMode()).toBe('dark'); // the choice stays applied
    svc.retry();
    expect(api.patches.length).toBe(2);
    expect(api.patches[1].body).toEqual({ navigationTheme: 'aurora-classic', appearanceMode: 'dark' });
    reply(api.patches[1].res, { appearanceMode: 'dark' });
    await vi.runAllTimersAsync();
    expect(svc.saveStatus()).toBe('saved');
  });

  it('logout resets to the guest default and ignores responses for the old user', async () => {
    vi.useFakeTimers();
    const { svc, api, user } = setup();
    reply(api.gets[0], { navigationTheme: 'sapphire-elegance', appearanceMode: 'dark' });
    await vi.runAllTimersAsync();
    svc.setNavigationTheme('peacock-heritage');
    vi.advanceTimersByTime(PREFERENCES_SAVE_DEBOUNCE_MS);
    user.set(null);
    TestBed.tick();
    expect(svc.navigationThemeId()).toBe('aurora-classic');
    expect(svc.resolvedMode()).toBe('light');
    reply(api.patches[0].res, { navigationTheme: 'peacock-heritage' });
    await vi.runAllTimersAsync();
    expect(svc.navigationThemeId()).toBe('aurora-classic');
    expect(svc.saveStatus()).toBe('idle');
  });

  it("switching users never leaks the previous user's look", async () => {
    vi.useFakeTimers();
    const { svc, api, user } = setup({ cache: { suhana_prefs_u2: { navigationTheme: 'emerald-luxe', appearanceMode: 'light' } } });
    reply(api.gets[0], { navigationTheme: 'sapphire-elegance', appearanceMode: 'dark' });
    await vi.runAllTimersAsync();
    user.set({ id: 'u2' });
    TestBed.tick();
    expect(svc.navigationThemeId()).toBe('emerald-luxe'); // u2's own cache, not u1's choice
    user.set({ id: 'u3' });
    TestBed.tick();
    expect(svc.navigationThemeId()).toBe('aurora-classic'); // no cache → defaults
    expect(svc.appearanceMode()).toBe('system');
  });

  it("System follows the OS live; explicit Light/Dark ignore OS changes", async () => {
    const { svc, api } = setup({ systemDark: false });
    reply(api.gets[0], { appearanceMode: 'system' });
    await flushMicrotasks();
    expect(svc.resolvedMode()).toBe('light');
    mqListeners.forEach((fn) => fn({ matches: true }));
    expect(svc.resolvedMode()).toBe('dark');
    svc.setAppearanceMode('light');
    mqListeners.forEach((fn) => fn({ matches: true }));
    expect(svc.resolvedMode()).toBe('light');
  });

  it('restores a classic theme from the server or the cache unchanged', async () => {
    const { svc, api } = setup({ cache: { suhana_prefs_u1: { navigationTheme: 'royal-plum', appearanceMode: 'light' } } });
    expect(svc.navigationThemeId()).toBe('royal-plum');
    reply(api.gets[0], { navigationTheme: 'terracotta-grace' });
    await flushMicrotasks();
    expect(svc.navigationThemeId()).toBe('terracotta-grace');
  });

  it('writes the light palette in light mode and the dedicated dark palette in dark mode', async () => {
    const { svc, api } = setup();
    reply(api.gets[0], { navigationTheme: 'lavender-romance', appearanceMode: 'light' });
    await flushMicrotasks();
    TestBed.tick();
    const css = (v: string) => document.documentElement.style.getPropertyValue(v);
    expect(css('--app-navigation-bg')).toBe('#5B3F8C');
    expect(css('--app-button-bg')).toBe('#6345A0');
    svc.setAppearanceMode('dark');
    TestBed.tick();
    expect(css('--app-navigation-bg')).toBe('#2A1C45');
    expect(css('--app-surface')).toBe('#18121F');
  });

  it('rejects unknown ids', () => {
    const { svc } = setup();
    svc.setNavigationTheme('neon' as any);
    svc.setAppearanceMode('sepia' as any);
    expect(svc.navigationThemeId()).toBe('aurora-classic');
    expect(svc.saveStatus()).toBe('idle');
  });
});
