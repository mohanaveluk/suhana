import { Injectable, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { ApiService } from '../../services/api.service';
import { SafetyTip, FALLBACK_TIPS } from './safety-tips.model';

/**
 * Some stored tips repeat the title as their text. Use the short description
 * then, or the built-in tip with the same title, or no text (the title alone).
 * Same rule as the mobile app's `SupportApi.tipText`.
 */
export function withAdviceText(tip: SafetyTip & { shortDescription?: string }): SafetyTip {
  const norm = (s?: string | null) => (s ?? '').trim().toLowerCase();
  const useful = (s?: string | null) => !!norm(s) && norm(s) !== norm(tip.title);
  if (useful(tip.content)) return tip;
  const content = useful(tip.shortDescription)
    ? tip.shortDescription!.trim()
    : FALLBACK_TIPS.find(f => norm(f.title) === norm(tip.title))?.content ?? '';
  return { ...tip, content };
}

@Injectable({ providedIn: 'root' })
export class SafetyTipsService {
  private readonly api = inject(ApiService);

  readonly tips      = signal<SafetyTip[]>([]);
  readonly isLoading = signal(false);
  readonly error     = signal<string | null>(null);

  async loadTips(): Promise<void> {
    if (this.tips().length > 0) return;
    this.isLoading.set(true);
    this.error.set(null);
    try {
      const res  = await firstValueFrom(this.api.getSafetyTips());
      const list: SafetyTip[] = res?.data ?? res ?? [];
      this.tips.set(list.length > 0 ? list.map(withAdviceText) : FALLBACK_TIPS);
    } catch {
      this.tips.set(FALLBACK_TIPS);
    } finally {
      this.isLoading.set(false);
    }
  }
}
