import { Pipe, PipeTransform, inject } from '@angular/core';
import { AstrologyService } from './astrology.service';
import { AstrologyKind } from './astrology.model';

/**
 * `{{ p.horoscope.rashi | astroName:'rashi' }}` → "Makara · மகரம்" in the chosen
 * language. Impure because the language can change while the page is open.
 */
@Pipe({ name: 'astroName', pure: false })
export class AstroNamePipe implements PipeTransform {
  private readonly astro = inject(AstrologyService);

  constructor() {
    this.astro.load();
  }

  transform(value: string | null | undefined, kind: AstrologyKind): string {
    return this.astro.display(kind, value);
  }
}
