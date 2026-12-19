// Mirrors suhana-api `shared/astrology/astrology-terms.ts` (GET /v1/lookup/astrology-terms).
// `value` is what profiles store and what matching uses; the names are display only.

export type AstrologyKind = 'rashi' | 'nakshatra' | 'manglik';

export interface AstrologyLanguage {
  code: string;
  name: string;
  nativeName: string;
  motherTongues: string[];
}

export interface AstrologyTermName {
  native: string;
  latin: string;
}

export interface AstrologyTerm {
  value: string;
  english?: string;
  names?: Record<string, AstrologyTermName>;
}

export interface AstrologyTerms {
  languages: AstrologyLanguage[];
  rashi: AstrologyTerm[];
  nakshatra: AstrologyTerm[];
  manglik: AstrologyTerm[];
}

const RASHIS = ['Mesha', 'Vrishabha', 'Mithuna', 'Karka', 'Simha', 'Kanya', 'Tula', 'Vrishchika', 'Dhanu', 'Makara', 'Kumbha', 'Meena'];
const NAKSHATRAS = [
  'Ashwini', 'Bharani', 'Krittika', 'Rohini', 'Mrigashira', 'Ardra', 'Punarvasu', 'Pushya', 'Ashlesha',
  'Magha', 'Purva Phalguni', 'Uttara Phalguni', 'Hasta', 'Chitra', 'Swati', 'Vishakha', 'Anuradha',
  'Jyeshtha', 'Moola', 'Purva Ashadha', 'Uttara Ashadha', 'Shravana', 'Dhanishtha', 'Shatabhisha',
  'Purva Bhadrapada', 'Uttara Bhadrapada', 'Revati',
];
const MANGLIK = ['Manglik', 'Non-Manglik', 'Partial Manglik', 'Unknown'];

/** English only — used until (or if) the API answers. */
export const FALLBACK_ASTROLOGY_TERMS: AstrologyTerms = {
  languages: [],
  rashi: RASHIS.map((value) => ({ value })),
  nakshatra: NAKSHATRAS.map((value) => ({ value })),
  manglik: MANGLIK.map((value) => ({ value })),
};

/** A language an AI report can be read in (`reportLanguage.languages`). */
export interface ReportLanguageOption {
  code: string;
  name: string;
  nativeName: string;
}

/**
 * Which language an AI report came back in — the `reportLanguage` block next to
 * `birthDateMatchInfo` (GET /matches/user/:id) and `horoscopeReport` (GET /matches/userx/:id).
 * Mirrors suhana-api `ReportTranslationService.info`. Reports are written in English and
 * translated by AI; scores are copied, never translated.
 */
export interface ReportLanguageInfo {
  /** The language the report text is in. */
  language: string;
  /** The language asked for; differs from `language` only when translating failed. */
  requested: string;
  translated: boolean;
  /** "Translated by AI. Scores are the same in every language." */
  note: string | null;
  languages: ReportLanguageOption[];
}

export const ENGLISH_REPORT_LANGUAGE: ReportLanguageOption = { code: 'en', name: 'English', nativeName: 'English' };
