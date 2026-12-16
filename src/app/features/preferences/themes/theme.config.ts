/**
 * Aurora navigation colour themes — the ONE place their colours are defined.
 *
 * Eighteen colour families — Aurora Classic (the original brand look, the default), ten
 * signature themes and the seven classic themes of the first collection — each with a
 * complete palette for BOTH
 * appearance modes (dark is designed, not the light colours reused). The database stores
 * only the id (suhana-api `settings/preferences/preferences.constants.ts` keeps the approved
 * ids and the legacy-id map in step with this file). Components never use these hex values:
 * `UserPreferencesService` writes the palette of the resolved mode as CSS custom properties
 * on <html> (`--app-navigation-*`, `--app-header-*`, `--app-button-*`, `--app-link`,
 * `--app-surface` …; see `src/styles.scss`), and every style reads the tokens.
 *
 * Adding a theme: add an entry below (every pair in `themeContrastPairs` must pass —
 * `theme.config.spec.ts` checks it), add its id to the API's NAVIGATION_THEME_IDS. Retiring
 * one: map its id in LEGACY_THEME_ID_MAP (here and in the API) so nobody is left invalid.
 */
import { Hex, contrast } from './color.utils';

export type NavigationThemeId =
  | 'aurora-classic'
  | 'aurora-signature'
  | 'sapphire-elegance'
  | 'turquoise-royale'
  | 'lavender-romance'
  | 'blush-celebration'
  | 'emerald-luxe'
  | 'midnight-sapphire'
  | 'champagne-luxe'
  | 'peacock-heritage'
  | 'obsidian-silver'
  // The original (classic) collection, kept alongside the ten.
  | 'royal-plum'
  | 'rosewood-elegance'
  | 'emerald-heritage'
  | 'peacock-teal'
  | 'terracotta-grace'
  | 'midnight-royal'
  | 'mocha-champagne';

/** Every colour a theme defines for one appearance mode. */
export interface ThemeModePalette {
  // Navigation (header link capsule, mobile drawer, admin sidebar)
  navigationBg: Hex;
  navigationText: Hex;
  activeNavBg: Hex;
  activeNavText: Hex;
  hoverBg: Hex;
  hoverText: Hex;
  /** Indicator colour on the navigation (dot, focus ring, nav icons in the drawer). */
  accent: Hex;
  // Header
  headerBg: Hex;
  headerText: Hex;
  // Actions & content
  /** Primary button / Material primary. */
  buttonBg: Hex;
  buttonText: Hex;
  /** Links and brand-coloured text on surfaces. */
  link: Hex;
  /** Content icons on surfaces. */
  icon: Hex;
  /** Selected chips / toggles / tinted highlights. */
  selectedBg: Hex;
  selectedText: Hex;
  // Surfaces
  pageBg: Hex;
  surface: Hex;
  surfaceRaised: Hex;
  border: Hex;
  textPrimary: Hex;
  textSecondary: Hex;
}

export interface NavigationTheme {
  id: NavigationThemeId;
  name: string;
  /** "Premium • Royal • Modern" */
  tagline: string;
  /** Optional highlight on the Preferences page. */
  badge?: 'Default' | 'Recommended' | 'Romantic pick';
  light: ThemeModePalette;
  dark: ThemeModePalette;
}

export type ResolvedAppearance = 'light' | 'dark';

export const DEFAULT_NAVIGATION_THEME_ID: NavigationThemeId = 'aurora-classic';

const W = '#FFFFFF' as Hex;

export const NAVIGATION_THEMES: readonly NavigationTheme[] = [
  {
    // The original Aurora look (maroon, rose-gold, gold on white/ivory). In light mode
    // styles.scss also restores the exact original --suhana-* values for this theme.
    id: 'aurora-classic', name: 'Aurora Classic', tagline: 'The original Aurora look', badge: 'Default',
    light: {
      navigationBg: '#800020', navigationText: W, activeNavBg: '#C9A84C', activeNavText: '#3D2C2E', hoverBg: '#A40029', hoverText: W, accent: '#C9A84C',
      headerBg: W, headerText: '#800020',
      buttonBg: '#800020', buttonText: W, link: '#800020', icon: '#B76E79', selectedBg: '#F0D4D8', selectedText: '#5C0018',
      pageBg: '#FDF8F4', surface: W, surfaceRaised: W, border: '#F0D4D8', textPrimary: '#3D2C2E', textSecondary: '#6B5557',
    },
    dark: {
      navigationBg: '#33000D', navigationText: '#FDE8E8', activeNavBg: '#E1C97E', activeNavText: '#33000D', hoverBg: '#5C0018', hoverText: W, accent: '#E1C97E',
      headerBg: '#1A1113', headerText: '#EC9AAE',
      buttonBg: '#EC9AAE', buttonText: '#33000D', link: '#EC9AAE', icon: '#D4A0A7', selectedBg: '#3E1520', selectedText: '#F6CDD6',
      pageBg: '#130C0E', surface: '#1C1316', surfaceRaised: '#251A1D', border: '#3D2A2F', textPrimary: '#F3E9EB', textSecondary: '#C7B5B9',
    },
  },
  {
    id: 'aurora-signature', name: 'Aurora Signature', tagline: 'Premium • Elegant • Brand identity',
    light: {
      navigationBg: '#641D38', navigationText: W, activeNavBg: '#C6A15B', activeNavText: '#421326', hoverBg: '#7B304C', hoverText: W, accent: '#C6A15B',
      headerBg: '#FFF9F0', headerText: '#641D38',
      buttonBg: '#641D38', buttonText: W, link: '#641D38', icon: '#8E3A59', selectedBg: '#F5E6EA', selectedText: '#5A1A32',
      pageBg: '#FDF8F4', surface: W, surfaceRaised: W, border: '#EADBD5', textPrimary: '#3D2C2E', textSecondary: '#6B5557',
    },
    dark: {
      navigationBg: '#2A0F1A', navigationText: '#F5E6EA', activeNavBg: '#D9B977', activeNavText: '#2A0F1A', hoverBg: '#4A1D2F', hoverText: W, accent: '#D9B977',
      headerBg: '#1A1215', headerText: '#E8A9BE',
      buttonBg: '#E8A9BE', buttonText: '#2A0F1A', link: '#E8A9BE', icon: '#D98AA6', selectedBg: '#3D1A28', selectedText: '#F2C9D6',
      pageBg: '#140E11', surface: '#1D1519', surfaceRaised: '#261C21', border: '#3B2A31', textPrimary: '#F2E9EC', textSecondary: '#C4B5BA',
    },
  },
  {
    id: 'sapphire-elegance', name: 'Sapphire Elegance', tagline: 'Premium • Royal • Modern', badge: 'Recommended',
    light: {
      navigationBg: '#1F3F8F', navigationText: W, activeNavBg: '#DCE6F7', activeNavText: '#13285E', hoverBg: '#2D52A8', hoverText: W, accent: '#9DB4D8',
      headerBg: '#F8FAFD', headerText: '#1F3F8F',
      buttonBg: '#2148A8', buttonText: W, link: '#1F4BB0', icon: '#2E5BC0', selectedBg: '#E3ECFA', selectedText: '#16357F',
      pageBg: '#F5F8FC', surface: W, surfaceRaised: W, border: '#D6E0EF', textPrimary: '#1E2A3E', textSecondary: '#4F5D73',
    },
    dark: {
      navigationBg: '#0E1E45', navigationText: '#E6EDFA', activeNavBg: '#3A5BA8', activeNavText: W, hoverBg: '#1A3268', hoverText: W, accent: '#A9C1E8',
      headerBg: '#0D1424', headerText: '#9DBBF2',
      buttonBg: '#8DB0F0', buttonText: '#0B1A3A', link: '#9DBBF2', icon: '#8DB0F0', selectedBg: '#1B2D55', selectedText: '#C9DAF8',
      pageBg: '#0A0F1A', surface: '#121A2A', surfaceRaised: '#1A2336', border: '#2A3650', textPrimary: '#E8EDF6', textSecondary: '#AEB9CC',
    },
  },
  {
    id: 'turquoise-royale', name: 'Turquoise Royale', tagline: 'Fresh • Vibrant • Sophisticated',
    light: {
      navigationBg: '#0F6E73', navigationText: W, activeNavBg: '#E6D3A3', activeNavText: '#08393C', hoverBg: '#0B5C60', hoverText: W, accent: '#D8C08A',
      headerBg: '#F2FBFA', headerText: '#0B5A5E',
      buttonBg: '#0F6E73', buttonText: W, link: '#0B6A6F', icon: '#0E7A80', selectedBg: '#DDF3F1', selectedText: '#0A5559',
      pageBg: '#F4FAF9', surface: W, surfaceRaised: W, border: '#CFE6E3', textPrimary: '#1C2F30', textSecondary: '#4D6566',
    },
    dark: {
      navigationBg: '#07393C', navigationText: '#E2F5F4', activeNavBg: '#E0CB98', activeNavText: '#07393C', hoverBg: '#0E5357', hoverText: W, accent: '#E0CB98',
      headerBg: '#0B1617', headerText: '#6FD3CF',
      buttonBg: '#5CCBC6', buttonText: '#052A2C', link: '#6FD3CF', icon: '#5CCBC6', selectedBg: '#123A3C', selectedText: '#B5EAE7',
      pageBg: '#081112', surface: '#0F1B1C', surfaceRaised: '#162425', border: '#23393A', textPrimary: '#E4F2F1', textSecondary: '#A7C2C0',
    },
  },
  {
    id: 'lavender-romance', name: 'Lavender Romance', tagline: 'Romantic • Soft • Contemporary', badge: 'Romantic pick',
    light: {
      navigationBg: '#5B3F8C', navigationText: W, activeNavBg: '#E6DDF5', activeNavText: '#3A2563', hoverBg: '#6E52A1', hoverText: W, accent: '#C9BEDF',
      headerBg: '#FAF7FD', headerText: '#4E347C',
      buttonBg: '#6345A0', buttonText: W, link: '#5A3D94', icon: '#7155AB', selectedBg: '#EEE7F8', selectedText: '#49307A',
      pageBg: '#F9F6FC', surface: W, surfaceRaised: W, border: '#E2D9EE', textPrimary: '#2D2340', textSecondary: '#605373',
    },
    dark: {
      navigationBg: '#2A1C45', navigationText: '#EEE6FA', activeNavBg: '#5A4290', activeNavText: W, hoverBg: '#3A2862', hoverText: W, accent: '#CFC4E6',
      headerBg: '#151020', headerText: '#C7B2F0',
      buttonBg: '#BBA3EE', buttonText: '#24163D', link: '#C7B2F0', icon: '#B39AE8', selectedBg: '#2E2147', selectedText: '#DCCFF6',
      pageBg: '#0F0B16', surface: '#18121F', surfaceRaised: '#211A2A', border: '#352A44', textPrimary: '#EEE8F7', textSecondary: '#BCB0D0',
    },
  },
  {
    id: 'blush-celebration', name: 'Blush Celebration', tagline: 'Romantic • Delicate • Feminine',
    light: {
      navigationBg: '#A3385F', navigationText: W, activeNavBg: '#F7D9E1', activeNavText: '#6E1F3E', hoverBg: '#8C2E51', hoverText: W, accent: '#F0C4B6',
      headerBg: '#FFF5F7', headerText: '#8E2E52',
      buttonBg: '#A3385F', buttonText: W, link: '#9A3359', icon: '#A83E66', selectedBg: '#FBE4EA', selectedText: '#7D2848',
      pageBg: '#FFF8F9', surface: W, surfaceRaised: W, border: '#F0D5DC', textPrimary: '#3A2229', textSecondary: '#6E5058',
    },
    dark: {
      navigationBg: '#4A1529', navigationText: '#FBE4EA', activeNavBg: '#E2B2A3', activeNavText: '#4A1529', hoverBg: '#6A2240', hoverText: W, accent: '#E2B2A3',
      headerBg: '#1B1014', headerText: '#F2A7C0',
      buttonBg: '#F09BB8', buttonText: '#3A0F20', link: '#F2A7C0', icon: '#EC8FAF', selectedBg: '#3F1A28', selectedText: '#F8CEDC',
      pageBg: '#130B0E', surface: '#1D1317', surfaceRaised: '#271A20', border: '#3E2A32', textPrimary: '#F7E9EE', textSecondary: '#CDB2BB',
    },
  },
  {
    id: 'emerald-luxe', name: 'Emerald Luxe', tagline: 'Rich • Traditional • Exclusive',
    light: {
      navigationBg: '#145C45', navigationText: W, activeNavBg: '#CDB06A', activeNavText: '#0B2F22', hoverBg: '#1D7357', hoverText: W, accent: '#CDB06A',
      headerBg: '#F4F9F5', headerText: '#11503C',
      buttonBg: '#146B50', buttonText: W, link: '#12614A', icon: '#1A7A5B', selectedBg: '#DFF0E7', selectedText: '#0F4D39',
      pageBg: '#F6FAF7', surface: W, surfaceRaised: W, border: '#D4E6DB', textPrimary: '#1E2E27', textSecondary: '#4F6559',
    },
    dark: {
      navigationBg: '#0A3326', navigationText: '#E3F3EA', activeNavBg: '#D4B972', activeNavText: '#0A3326', hoverBg: '#10493A', hoverText: W, accent: '#D4B972',
      headerBg: '#0B1511', headerText: '#7FD3AE',
      buttonBg: '#6CCB9F', buttonText: '#062A1E', link: '#7FD3AE', icon: '#6CCB9F', selectedBg: '#133A2D', selectedText: '#BDEBD4',
      pageBg: '#08100D', surface: '#0F1A16', surfaceRaised: '#16231E', border: '#233A31', textPrimary: '#E5F1EB', textSecondary: '#A9C2B6',
    },
  },
  {
    id: 'midnight-sapphire', name: 'Midnight Sapphire', tagline: 'Corporate-premium • Clean • Timeless',
    light: {
      navigationBg: '#1B2A44', navigationText: W, activeNavBg: '#DCE4F0', activeNavText: '#142035', hoverBg: '#2B3D5C', hoverText: W, accent: '#A9B9D0',
      headerBg: '#F7F9FC', headerText: '#1B2A44',
      buttonBg: '#233B66', buttonText: W, link: '#2A4A80', icon: '#3A5785', selectedBg: '#E4EAF3', selectedText: '#1E3256',
      pageBg: '#F5F7FA', surface: W, surfaceRaised: W, border: '#D9E0EA', textPrimary: '#1F2633', textSecondary: '#525E70',
    },
    dark: {
      navigationBg: '#0B1322', navigationText: '#E3E9F3', activeNavBg: '#34496E', activeNavText: W, hoverBg: '#18243A', hoverText: W, accent: '#B6C4D8',
      headerBg: '#0C111B', headerText: '#A9BEDF',
      buttonBg: '#9FB6DC', buttonText: '#0B1322', link: '#A9BEDF', icon: '#93ABD4', selectedBg: '#1A263B', selectedText: '#CAD7EC',
      pageBg: '#090D14', surface: '#111722', surfaceRaised: '#19202D', border: '#2A3344', textPrimary: '#E6EAF1', textSecondary: '#AAB4C4',
    },
  },
  {
    id: 'champagne-luxe', name: 'Champagne Luxe', tagline: 'Minimal • Luxury • Understated',
    light: {
      navigationBg: '#6B5B4E', navigationText: W, activeNavBg: '#EADFC8', activeNavText: '#3F3228', hoverBg: '#5A4B3F', hoverText: W, accent: '#D9C49A',
      headerBg: '#FBF6EC', headerText: '#5A4B3F',
      buttonBg: '#6B5B4E', buttonText: W, link: '#66543F', icon: '#7A6656', selectedBg: '#F1E8D8', selectedText: '#54453A',
      pageBg: '#FBF8F2', surface: W, surfaceRaised: W, border: '#E7DCCB', textPrimary: '#3A3029', textSecondary: '#6A5D52',
    },
    dark: {
      navigationBg: '#2E2620', navigationText: '#F3EBDD', activeNavBg: '#CDB487', activeNavText: '#2E2620', hoverBg: '#43382F', hoverText: W, accent: '#CDB487',
      headerBg: '#17130F', headerText: '#DCC6A0',
      buttonBg: '#D6BE94', buttonText: '#2A221B', link: '#DCC6A0', icon: '#CFB78F', selectedBg: '#362D25', selectedText: '#EADBC0',
      pageBg: '#110E0B', surface: '#1A1612', surfaceRaised: '#231E19', border: '#3A322A', textPrimary: '#F1EBE2', textSecondary: '#C4B8A8',
    },
  },
  {
    id: 'peacock-heritage', name: 'Peacock Heritage', tagline: 'Distinctive • Cultural • Vibrant',
    light: {
      navigationBg: '#0B5E86', navigationText: W, activeNavBg: '#3CC8C4', activeNavText: '#04303F', hoverBg: '#084C6D', hoverText: W, accent: '#3CC8C4',
      headerBg: '#F3F9FC', headerText: '#0A4F71',
      buttonBg: '#0B6390', buttonText: W, link: '#0A5B83', icon: '#0D6E9C', selectedBg: '#DCEFF7', selectedText: '#084868',
      pageBg: '#F5FAFC', surface: W, surfaceRaised: W, border: '#D1E5EE', textPrimary: '#1B2C35', textSecondary: '#4C6370',
    },
    dark: {
      navigationBg: '#06324A', navigationText: '#E0F1F8', activeNavBg: '#4FD1CC', activeNavText: '#06324A', hoverBg: '#0B4A6B', hoverText: W, accent: '#4FD1CC',
      headerBg: '#091319', headerText: '#7CCBEA',
      buttonBg: '#6DC2E6', buttonText: '#052436', link: '#7CCBEA', icon: '#6DC2E6', selectedBg: '#10354A', selectedText: '#BCE4F4',
      pageBg: '#070F14', surface: '#0E1A21', surfaceRaised: '#15222B', border: '#233745', textPrimary: '#E3EFF5', textSecondary: '#A7BFCC',
    },
  },
  {
    id: 'obsidian-silver', name: 'Obsidian Silver', tagline: 'Bold • Modern • Premium',
    light: {
      navigationBg: '#2E3138', navigationText: W, activeNavBg: '#E3E6EA', activeNavText: '#1F2227', hoverBg: '#41454E', hoverText: W, accent: '#B8BEC7',
      headerBg: '#F7F8F9', headerText: '#2E3138',
      buttonBg: '#33373F', buttonText: W, link: '#3B4049', icon: '#555B66', selectedBg: '#ECEEF1', selectedText: '#2A2D33',
      pageBg: '#F6F7F8', surface: W, surfaceRaised: W, border: '#DDE0E4', textPrimary: '#1F2227', textSecondary: '#555A63',
    },
    dark: {
      navigationBg: '#121316', navigationText: '#ECEEF1', activeNavBg: '#C3C9D2', activeNavText: '#121316', hoverBg: '#2E3136', hoverText: W, accent: '#C3C9D2',
      headerBg: '#0E0F11', headerText: '#D5DAE1',
      buttonBg: '#D0D5DD', buttonText: '#15171A', link: '#D5DAE1', icon: '#B5BCC6', selectedBg: '#25272C', selectedText: '#DDE1E7',
      pageBg: '#0B0C0D', surface: '#151618', surfaceRaised: '#1D1F22', border: '#2F3236', textPrimary: '#ECEEF1', textSecondary: '#B1B6BE',
    },
  },
  // ── Classic collection (light colours as originally specified; dark designed per hue) ──
  {
    id: 'royal-plum', name: 'Royal Plum', tagline: 'Regal • Warm • Timeless',
    light: {
      navigationBg: '#48213D', navigationText: W, activeNavBg: '#C5A16A', activeNavText: '#30152A', hoverBg: '#603451', hoverText: W, accent: '#C5A16A',
      headerBg: '#FBF7F2', headerText: '#48213D',
      buttonBg: '#48213D', buttonText: W, link: '#48213D', icon: '#603451', selectedBg: '#EDE9EC', selectedText: '#48213D',
      pageBg: '#FBF7F2', surface: W, surfaceRaised: W, border: '#E2D9D9', textPrimary: '#351D2E', textSecondary: '#6F5267',
    },
    dark: {
      navigationBg: '#2A1324', navigationText: '#F5E5F1', activeNavBg: '#D1B58A', activeNavText: '#2A1324', hoverBg: '#4B2540', hoverText: W, accent: '#D1B58A',
      headerBg: '#181016', headerText: '#E6B3D7',
      buttonBg: '#E0A3CF', buttonText: '#2E0F25', link: '#E6B3D7', icon: '#D897C6', selectedBg: '#3C2034', selectedText: '#EECDE5',
      pageBg: '#120C11', surface: '#1B1319', surfaceRaised: '#251B22', border: '#41303C', textPrimary: '#F1EAEF', textSecondary: '#C5B5C0',
    },
  },
  {
    id: 'rosewood-elegance', name: 'Rosewood Elegance', tagline: 'Graceful • Warm • Romantic',
    light: {
      navigationBg: '#713747', navigationText: W, activeNavBg: '#E4C1BC', activeNavText: '#49212D', hoverBg: '#864D5C', hoverText: W, accent: '#D5A6A0',
      headerBg: '#FFF7F5', headerText: '#713747',
      buttonBg: '#713747', buttonText: W, link: '#713747', icon: '#864D5C', selectedBg: '#F1EBED', selectedText: '#713747',
      pageBg: '#FFF7F5', surface: W, surfaceRaised: W, border: '#EBDCDD', textPrimary: '#351D23', textSecondary: '#6F525A',
    },
    dark: {
      navigationBg: '#29141A', navigationText: '#F5E5EA', activeNavBg: '#CD958E', activeNavText: '#29141A', hoverBg: '#4A2730', hoverText: W, accent: '#CD958E',
      headerBg: '#181013', headerText: '#E6B3C1',
      buttonBg: '#E0A3B4', buttonText: '#2E0F18', link: '#E6B3C1', icon: '#D897A9', selectedBg: '#3C2028', selectedText: '#EECDD6',
      pageBg: '#120C0E', surface: '#1B1315', surfaceRaised: '#251B1E', border: '#413034', textPrimary: '#F1EAEC', textSecondary: '#C5B5B9',
    },
  },
  {
    id: 'emerald-heritage', name: 'Emerald Heritage', tagline: 'Classic • Rich • Heritage',
    light: {
      navigationBg: '#174D40', navigationText: W, activeNavBg: '#C6A15B', activeNavText: '#173B31', hoverBg: '#276554', hoverText: W, accent: '#C6A15B',
      headerBg: '#F8F7EF', headerText: '#174D40',
      buttonBg: '#174D40', buttonText: W, link: '#174D40', icon: '#276554', selectedBg: '#E8EDEC', selectedText: '#174D40',
      pageBg: '#F8F7EF', surface: W, surfaceRaised: W, border: '#D9DFD6', textPrimary: '#1D352F', textSecondary: '#526F68',
    },
    dark: {
      navigationBg: '#0E2F27', navigationText: '#E5F5F1', activeNavBg: '#D5BA86', activeNavText: '#0E2F27', hoverBg: '#1D5346', hoverText: W, accent: '#D5BA86',
      headerBg: '#101817', headerText: '#B3E6D9',
      buttonBg: '#A3E0D2', buttonText: '#0F2E27', link: '#B3E6D9', icon: '#97D8C8', selectedBg: '#203C35', selectedText: '#CDEEE6',
      pageBg: '#0C1211', surface: '#131B19', surfaceRaised: '#1B2523', border: '#30413C', textPrimary: '#EAF1EF', textSecondary: '#B5C5C1',
    },
  },
  {
    id: 'peacock-teal', name: 'Peacock Teal', tagline: 'Cultural • Calm • Distinctive',
    light: {
      navigationBg: '#14545A', navigationText: W, activeNavBg: '#C5A15B', activeNavText: '#173C40', hoverBg: '#246B71', hoverText: W, accent: '#C5A15B',
      headerBg: '#F5FAF8', headerText: '#14545A',
      buttonBg: '#14545A', buttonText: W, link: '#14545A', icon: '#246B71', selectedBg: '#E8EEEF', selectedText: '#14545A',
      pageBg: '#F5FAF8', surface: W, surfaceRaised: W, border: '#D6E3E2', textPrimary: '#1D3335', textSecondary: '#526D6F',
    },
    dark: {
      navigationBg: '#0E2D2F', navigationText: '#E5F4F5', activeNavBg: '#D4BA86', activeNavText: '#0E2D2F', hoverBg: '#1C4F54', hoverText: W, accent: '#D4BA86',
      headerBg: '#101818', headerText: '#B3E1E6',
      buttonBg: '#A3DBE0', buttonText: '#0F2B2E', link: '#B3E1E6', icon: '#97D2D8', selectedBg: '#20393C', selectedText: '#CDECEE',
      pageBg: '#0C1212', surface: '#131A1B', surfaceRaised: '#1B2425', border: '#303F41', textPrimary: '#EAF0F1', textSecondary: '#B5C3C5',
    },
  },
  {
    id: 'terracotta-grace', name: 'Terracotta Grace', tagline: 'Earthy • Warm • Festive',
    light: {
      navigationBg: '#813F2C', navigationText: W, activeNavBg: '#D5A16E', activeNavText: '#482719', hoverBg: '#98553F', hoverText: W, accent: '#D5A16E',
      headerBg: '#FFF8F0', headerText: '#813F2C',
      buttonBg: '#813F2C', buttonText: W, link: '#813F2C', icon: '#98553F', selectedBg: '#F2ECEA', selectedText: '#813F2C',
      pageBg: '#FFF8F0', surface: W, surfaceRaised: W, border: '#EDDED5', textPrimary: '#35221D', textSecondary: '#6F5952',
    },
    dark: {
      navigationBg: '#2E1610', navigationText: '#F5E9E5', activeNavBg: '#DAAD81', activeNavText: '#2E1610', hoverBg: '#512A1F', hoverText: W, accent: '#DAAD81',
      headerBg: '#181210', headerText: '#E6BEB3',
      buttonBg: '#E0B1A3', buttonText: '#2E160F', link: '#E6BEB3', icon: '#D8A697', selectedBg: '#3C2620', selectedText: '#EED5CD',
      pageBg: '#120E0C', surface: '#1B1513', surfaceRaised: '#251D1B', border: '#413330', textPrimary: '#F1EBEA', textSecondary: '#C5B8B5',
    },
  },
  {
    id: 'midnight-royal', name: 'Midnight Royal', tagline: 'Composed • Royal • Refined',
    light: {
      navigationBg: '#24364B', navigationText: W, activeNavBg: '#D1B06C', activeNavText: '#253248', hoverBg: '#364B64', hoverText: W, accent: '#D1B06C',
      headerBg: '#F7F8FA', headerText: '#24364B',
      buttonBg: '#24364B', buttonText: W, link: '#24364B', icon: '#364B64', selectedBg: '#E9EBED', selectedText: '#24364B',
      pageBg: '#F7F8FA', surface: W, surfaceRaised: W, border: '#D9DDE2', textPrimary: '#1D2835', textSecondary: '#52606F',
    },
    dark: {
      navigationBg: '#141E29', navigationText: '#E5EDF5', activeNavBg: '#D8BC83', activeNavText: '#141E29', hoverBg: '#26374A', hoverText: W, accent: '#D8BC83',
      headerBg: '#101418', headerText: '#B3CAE6',
      buttonBg: '#A3BFE0', buttonText: '#0F1D2E', link: '#B3CAE6', icon: '#97B5D8', selectedBg: '#202D3C', selectedText: '#CDDDEE',
      pageBg: '#0C0F12', surface: '#13171B', surfaceRaised: '#1B1F25', border: '#303741', textPrimary: '#EAEDF1', textSecondary: '#B5BCC5',
    },
  },
  {
    id: 'mocha-champagne', name: 'Mocha Champagne', tagline: 'Cosy • Understated • Luxe',
    light: {
      navigationBg: '#594235', navigationText: W, activeNavBg: '#C7A477', activeNavText: '#39271D', hoverBg: '#735846', hoverText: W, accent: '#C7A477',
      headerBg: '#FAF6F0', headerText: '#594235',
      buttonBg: '#594235', buttonText: W, link: '#594235', icon: '#735846', selectedBg: '#EEECEB', selectedText: '#594235',
      pageBg: '#FAF6F0', surface: W, surfaceRaised: W, border: '#E3DDD6', textPrimary: '#33261E', textSecondary: '#6F5D52',
    },
    dark: {
      navigationBg: '#261C17', navigationText: '#F5EBE5', activeNavBg: '#CFB28B', activeNavText: '#261C17', hoverBg: '#45352B', hoverText: W, accent: '#CFB28B',
      headerBg: '#181310', headerText: '#E6C5B3',
      buttonBg: '#E0B9A3', buttonText: '#2E1A0F', link: '#E6C5B3', icon: '#D8AF97', selectedBg: '#3C2A20', selectedText: '#EED9CD',
      pageBg: '#120E0C', surface: '#1B1613', surfaceRaised: '#251E1B', border: '#413630', textPrimary: '#F1ECEA', textSecondary: '#C5BAB5',
    },
  },
];

export const NAVIGATION_THEME_IDS: readonly NavigationThemeId[] = NAVIGATION_THEMES.map((t) => t.id);

/**
 * Retired id → successor. Empty today (every id ever stored is still a theme); when a theme
 * is retired, map it here AND in suhana-api LEGACY_NAVIGATION_THEME_MAP (+ a remap migration).
 */
export const LEGACY_THEME_ID_MAP: Readonly<Record<string, NavigationThemeId>> = {};

export const isNavigationThemeId = (v: unknown): v is NavigationThemeId =>
  typeof v === 'string' && (NAVIGATION_THEME_IDS as readonly string[]).includes(v);

/** Current id for any stored value: approved ids pass, legacy ids map, anything else → default. */
export function normalizeNavigationThemeId(v: unknown): NavigationThemeId {
  if (isNavigationThemeId(v)) return v;
  if (typeof v === 'string' && LEGACY_THEME_ID_MAP[v]) return LEGACY_THEME_ID_MAP[v];
  return DEFAULT_NAVIGATION_THEME_ID;
}

/** The theme for an id (legacy ids map; unknown ids resolve to the default). */
export function getNavigationTheme(id: string | null | undefined): NavigationTheme {
  const nid = normalizeNavigationThemeId(id);
  return NAVIGATION_THEMES.find((t) => t.id === nid)!;
}

export function paletteFor(theme: NavigationTheme, mode: ResolvedAppearance): ThemeModePalette {
  return mode === 'dark' ? theme.dark : theme.light;
}

/** Every foreground/background pair a palette uses, with the WCAG minimum it must meet. */
export function themeContrastPairs(theme: NavigationTheme): { name: string; fg: string; bg: string; min: number }[] {
  const pairs: { name: string; fg: string; bg: string; min: number }[] = [];
  for (const mode of ['light', 'dark'] as const) {
    const p = paletteFor(theme, mode);
    const add = (name: string, fg: string, bg: string, min = 4.5) => pairs.push({ name: `${mode}: ${name}`, fg, bg, min });
    add('navigation text / navigation bg', p.navigationText, p.navigationBg);
    add('active text / active bg', p.activeNavText, p.activeNavBg);
    add('hover text / hover bg', p.hoverText, p.hoverBg);
    add('accent / navigation bg (non-text)', p.accent, p.navigationBg, 3);
    add('header text / header bg', p.headerText, p.headerBg);
    add('button text / button bg', p.buttonText, p.buttonBg);
    add('link / surface', p.link, p.surface);
    add('link / page', p.link, p.pageBg);
    add('link / raised surface', p.link, p.surfaceRaised);
    add('icon / surface (non-text)', p.icon, p.surface, 3);
    add('selected text / selected bg', p.selectedText, p.selectedBg);
    add('text / surface', p.textPrimary, p.surface, 7);
    add('secondary text / surface', p.textSecondary, p.surface);
    add('secondary text / page', p.textSecondary, p.pageBg);
    add('secondary text / raised surface', p.textSecondary, p.surfaceRaised);
    // Brand fills and gradients sit under white text (legacy styles hard-code white).
    add('white / navigation bg (gradient end)', '#FFFFFF', p.navigationBg);
    add('white / hover bg (gradient start, brand fill)', '#FFFFFF', p.hoverBg);
    if (mode === 'light') add('white / button bg (brand fill)', '#FFFFFF', p.buttonBg);
  }
  return pairs;
}

export { contrast };
