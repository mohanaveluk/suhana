/** Tiny colour helpers for the theme config (hex only; no dependencies). */

export type Hex = `#${string}`;

function parse(hex: string): [number, number, number] {
  const h = hex.replace('#', '');
  const full = h.length === 3 ? h.split('').map((c) => c + c).join('') : h;
  return [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16)) as [number, number, number];
}

function toHex(rgb: number[]): Hex {
  return `#${rgb.map((v) => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, '0')).join('').toUpperCase()}` as Hex;
}

/** `weight` of `a` mixed with `b` (sRGB), like CSS `color-mix(in srgb, a weight%, b)`. */
export function mix(a: string, b: string, weight: number): Hex {
  const x = parse(a);
  const y = parse(b);
  return toHex(x.map((v, i) => v * weight + y[i] * (1 - weight)));
}

/** WCAG 2.x relative luminance. */
export function luminance(hex: string): number {
  const [r, g, b] = parse(hex).map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** WCAG contrast ratio (1–21). */
export function contrast(a: string, b: string): number {
  const la = luminance(a);
  const lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

/**
 * Lightens `base` towards white just enough to reach `min` contrast against every
 * colour in `against` — used to turn a dark brand colour into a readable text/accent
 * colour on dark-mode surfaces while keeping its hue.
 */
export function lightenUntil(base: string, against: readonly string[], min = 4.5): Hex {
  for (let w = 1; w >= 0; w -= 0.02) {
    const c = mix(base, '#FFFFFF', w);
    if (against.every((bg) => contrast(c, bg) >= min)) return c;
  }
  return '#FFFFFF';
}

// ── HSL (keeps a colour's hue and vibrancy when lightening, unlike mixing with white) ──
function toHsl(hex: string): [number, number, number] {
  const [r, g, b] = parse(hex).map((v) => v / 255);
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  const h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h / 6, s, l];
}

function fromHsl(h: number, s: number, l: number): Hex {
  const f = (n: number) => {
    const k = (n + h * 12) % 12;
    const a = s * Math.min(l, 1 - l);
    return 255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)));
  };
  return toHex([f(0), f(8), f(4)]);
}

/**
 * Raises `base`'s HSL lightness (saturation capped at `maxSat`) until it reaches `min`
 * contrast against every colour in `against`. For brand text on dark surfaces.
 */
export function lightenHslUntil(base: string, against: readonly string[], min = 4.5, maxSat = 0.6): Hex {
  const [h, s, l0] = toHsl(base);
  for (let l = l0; l <= 1.0001; l += 0.01) {
    const c = fromHsl(h, Math.min(s, maxSat), Math.min(l, 1));
    if (against.every((bg) => contrast(c, bg) >= min)) return c;
  }
  return '#FFFFFF';
}

/**
 * The lightest HSL tone of `base` (lightness raised by at most `maxStep`, saturation capped)
 * that still keeps `min` contrast with `fg` — e.g. a brighter brand tone that white text
 * can still sit on (gradient ends, icons).
 */
export function lightestWithContrast(base: string, fg: string, min = 4.5, maxStep = 0.2, maxSat = 0.5): Hex {
  const [h, s, l0] = toHsl(base);
  let best: Hex = base as Hex;
  for (let l = l0; l <= Math.min(1, l0 + maxStep); l += 0.01) {
    const c = fromHsl(h, Math.min(s, maxSat), l);
    if (contrast(c, fg) >= min) best = c;
    else break;
  }
  return contrast(best, fg) >= min ? best : (base as Hex);
}
