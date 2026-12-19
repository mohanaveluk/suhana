import { Injectable, PLATFORM_ID, computed, inject, signal } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { ApiService } from '../../services/api.service';
import {
  AstrologyKind, AstrologyLanguage, AstrologyTerm, AstrologyTerms, FALLBACK_ASTROLOGY_TERMS,
} from './astrology.model';

const STORAGE_KEY = 'aurora_astrology_language_v1';
/** The member's own mother tongue, remembered so other pages can default to it. */
const TONGUE_KEY = 'aurora_astrology_mother_tongue_v1';

/**
 * Rashi / Nakshatra / Manglik names in the member's language. Loads the list once
 * (English-only fallback if the API fails) and remembers the chosen language on
 * this browser. Stored profile values are never translated — only how they read.
 */
@Injectable({ providedIn: 'root' })
export class AstrologyService {
  private readonly api = inject(ApiService);
  private readonly browser = isPlatformBrowser(inject(PLATFORM_ID));

  readonly terms = signal<AstrologyTerms>(FALLBACK_ASTROLOGY_TERMS);
  private readonly chosen = signal<string | null>(this.read(STORAGE_KEY));
  private readonly motherTongue = signal(this.read(TONGUE_KEY) ?? '');
  private requested = false;

  readonly languages = computed<AstrologyLanguage[]>(() => this.terms().languages);

  /** The member's pick, else the language of their mother tongue, else English. */
  readonly language = computed(() => {
    const langs = this.languages();
    const chosen = this.chosen();
    if (chosen === 'en' || (chosen && langs.some((l) => l.code === chosen))) return chosen;
    const tongue = this.motherTongue().trim().toLowerCase();
    return langs.find((l) => tongue && l.motherTongues.includes(tongue))?.code ?? 'en';
  });

  /** Call from any page that shows these names. Fetches once, browser only. */
  load(): void {
    if (this.requested || !this.browser) return;
    this.requested = true;
    this.api.getAstrologyTerms().subscribe({
      next: (t) => this.terms.set({
        languages: t?.languages ?? [],
        rashi: t?.rashi?.length ? t.rashi : FALLBACK_ASTROLOGY_TERMS.rashi,
        nakshatra: t?.nakshatra?.length ? t.nakshatra : FALLBACK_ASTROLOGY_TERMS.nakshatra,
        manglik: t?.manglik?.length ? t.manglik : FALLBACK_ASTROLOGY_TERMS.manglik,
      }),
      error: () => { /* keep the English list */ },
    });
  }

  /** Lets the member's own mother tongue pick the default language. */
  useMotherTongue(motherTongue: string | null | undefined): void {
    this.motherTongue.set(motherTongue ?? '');
    this.write(TONGUE_KEY, motherTongue ?? '');
  }

  choose(code: string): void {
    this.chosen.set(code);
    this.write(STORAGE_KEY, code);
  }

  list(kind: AstrologyKind): AstrologyTerm[] {
    return this.terms()[kind];
  }

  find(kind: AstrologyKind, value: string | null | undefined): AstrologyTerm | undefined {
    const v = (value ?? '').trim().toLowerCase();
    return v ? this.list(kind).find((t) => t.value.toLowerCase() === v) : undefined;
  }

  /** "Makara · மகரம்" in Tamil; the stored value itself in English or when unknown. */
  display(kind: AstrologyKind, value: string | null | undefined): string {
    const v = value ?? '';
    const name = this.find(kind, v)?.names?.[this.language()]?.native;
    return name ? `${v} · ${name}` : v;
  }

  /** Second line in a dropdown: meaning, then the native name and its spelling. */
  subtitle(term: AstrologyTerm): string {
    const n = term.names?.[this.language()];
    const native = n?.native ? (n.latin && n.latin !== term.value ? `${n.native} (${n.latin})` : n.native) : '';
    return [term.english ?? '', native].filter(Boolean).join(' · ');
  }

  /** Entries matching what the member typed, in any language or spelling. */
  filter(kind: AstrologyKind, query: string): AstrologyTerm[] {
    const q = query.trim().toLowerCase();
    if (!q) return this.list(kind);
    return this.list(kind).filter((t) =>
      [t.value, t.english ?? '', ...Object.values(t.names ?? {}).flatMap((n) => [n.native, n.latin])]
        .join(' ').toLowerCase().includes(q));
  }

  private read(key: string): string | null {
    if (!this.browser) return null;
    try { return localStorage.getItem(key); } catch { return null; }
  }

  private write(key: string, value: string): void {
    if (!this.browser) return;
    try { localStorage.setItem(key, value); } catch { /* storage blocked */ }
  }
}
