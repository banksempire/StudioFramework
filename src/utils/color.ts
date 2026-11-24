export interface Rgb {
  r: number;
  g: number;
  b: number;
}

export interface Hsv {
  h: number;
  s: number;
  v: number;
}

const HEX6 = /^#[0-9a-fA-F]{6}$/;
const HEX8 = /^#[0-9a-fA-F]{8}$/;

function hex6ToRgb(hex: string): Rgb {
  return {
    r: parseInt(hex.slice(1, 3), 16),
    g: parseInt(hex.slice(3, 5), 16),
    b: parseInt(hex.slice(5, 7), 16),
  };
}

export function parseHex(hex: string): (Rgb & { a: number }) | null {
  const v = hex.trim();
  if (HEX6.test(v)) return { ...hex6ToRgb(v), a: 1 };
  if (HEX8.test(v)) return { ...hex6ToRgb(v.slice(0, 7)), a: parseInt(v.slice(7), 16) / 255 };
  return null;
}

export function rgbToHex({ r, g, b }: Rgb): string {
  return `#${[r, g, b]
    .map((c) =>
      Math.round(Math.min(255, Math.max(0, c)))
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')}`;
}

export function toColorHex(rgb: Rgb, a: number): string {
  const base = rgbToHex(rgb);
  if (a >= 1) return base;
  const alpha = Math.round(Math.min(1, Math.max(0, a)) * 255)
    .toString(16)
    .padStart(2, '0');
  return `${base}${alpha}`;
}

export function rgbToHsv({ r, g, b }: Rgb): Hsv {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const d = max - min;
  let h = 0;
  if (d > 0) {
    if (max === rn) h = ((gn - bn) / d) % 6;
    else if (max === gn) h = (bn - rn) / d + 2;
    else h = (rn - gn) / d + 4;
    h *= 60;
    if (h < 0) h += 360;
  }
  return { h, s: max === 0 ? 0 : d / max, v: max };
}

export function hsvToRgb({ h, s, v }: Hsv): Rgb {
  const c = v * s;
  const hp = ((((h % 360) + 360) % 360) / 60) % 6;
  const x = c * (1 - Math.abs((hp % 2) - 1));
  const seg = Math.floor(hp);
  const part: [number, number, number] =
    seg === 0
      ? [c, x, 0]
      : seg === 1
        ? [x, c, 0]
        : seg === 2
          ? [0, c, x]
          : seg === 3
            ? [0, x, c]
            : seg === 4
              ? [x, 0, c]
              : [c, 0, x];
  const m = v - c;
  return {
    r: Math.round((part[0] + m) * 255),
    g: Math.round((part[1] + m) * 255),
    b: Math.round((part[2] + m) * 255),
  };
}

const CONTRAST_DARK = '#1a1a1a';
const CONTRAST_LIGHT = '#ffffff';
const CONTRAST_BACKDROP: Rgb = { r: 16, g: 20, b: 24 };

function srgbLuminance({ r, g, b }: Rgb): number {
  const lin = (v: number) => {
    const c = v / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

function contrastRatio(a: number, b: number): number {
  const hi = Math.max(a, b) + 0.05;
  const lo = Math.min(a, b) + 0.05;
  return hi / lo;
}

export function contrastText(color: string, backdrop: Rgb = CONTRAST_BACKDROP): string {
  const parsed = parseHex(color);
  if (!parsed) return CONTRAST_LIGHT;
  const a = parsed.a;
  const blended: Rgb = {
    r: Math.round(parsed.r * a + backdrop.r * (1 - a)),
    g: Math.round(parsed.g * a + backdrop.g * (1 - a)),
    b: Math.round(parsed.b * a + backdrop.b * (1 - a)),
  };
  const lum = srgbLuminance(blended);
  const dark = contrastRatio(lum, srgbLuminance(hex6ToRgb(CONTRAST_DARK)));
  const light = contrastRatio(lum, srgbLuminance({ r: 255, g: 255, b: 255 }));
  return dark >= light ? CONTRAST_DARK : CONTRAST_LIGHT;
}
