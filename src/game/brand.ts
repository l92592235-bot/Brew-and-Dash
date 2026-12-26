import type { BrandConfig, BrandPalette, ThemeKind } from './types.ts';

export const DEFAULT_BRAND: BrandConfig = {
  brandName: 'Roast & Ritual',
  couponCode: 'COFFEE20',
  accentColor: '#9A582F',
  theme: 'coffee',
  shopUrl: null,
};

export const BURGER_DEMO_BRAND: BrandConfig = {
  brandName: 'Copper Grill',
  couponCode: 'SMASH25',
  accentColor: '#C84426',
  theme: 'burger',
  shopUrl: null,
};

export const GAME_DURATION_SECONDS = 30;

export function sanitizeHexColor(input: unknown, fallback = DEFAULT_BRAND.accentColor): string {
  if (typeof input !== 'string') return fallback;
  const trimmed = input.trim();
  const hex = trimmed.startsWith('#') ? trimmed.slice(1) : trimmed;
  if (/^[0-9a-fA-F]{3}$/.test(hex)) {
    const r = hex[0] + hex[0];
    const g = hex[1] + hex[1];
    const b = hex[2] + hex[2];
    return `#${r}${g}${b}`.toUpperCase();
  }
  if (/^[0-9a-fA-F]{6}$/.test(hex)) {
    return `#${hex}`.toUpperCase();
  }
  return fallback;
}

export function sanitizeText(input: unknown, fallback: string, maxLen: number): string {
  if (typeof input !== 'string') return fallback;
  const cleaned = input.replace(/[\u0000-\u001F\u007F]/g, '').trim();
  if (!cleaned) return fallback;
  return cleaned.slice(0, maxLen);
}

export function sanitizeShopUrl(input: unknown): string | null {
  if (typeof input !== 'string') return null;
  const trimmed = input.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export function detectThemeFromName(brandName: string): ThemeKind {
  const lower = brandName.toLowerCase();
  const burgerKeywords = [
    'burger',
    'grill',
    'patty',
    'smash',
    'buns',
    'fry',
    'fries',
    'diner',
    'steak',
    'bbq',
    'shack',
    'melt',
    'kitchen',
    'taco',
    'pizza',
    'wing',
    'chicken',
    'hotdog',
    'sandwich',
  ];
  return burgerKeywords.some((kw) => lower.includes(kw)) ? 'burger' : 'coffee';
}

export function parseTheme(input: unknown, brandName: string): ThemeKind {
  if (typeof input === 'string') {
    const t = input.trim().toLowerCase();
    if (t === 'burger' || t === 'food' || t === 'restaurant' || t === 'diner') return 'burger';
    if (t === 'coffee' || t === 'cafe' || t === 'bakery' || t === 'roaster') return 'coffee';
  }
  return detectThemeFromName(brandName);
}

export function readBrandFromUrl(): BrandConfig {
  if (typeof window === 'undefined') return DEFAULT_BRAND;
  const params = new URLSearchParams(window.location.search);

  const rawBrand = params.get('brand') ?? params.get('brandName');
  const rawCoupon = params.get('coupon') ?? params.get('couponCode') ?? params.get('code');
  const rawColor = params.get('color') ?? params.get('accentColor') ?? params.get('accent');
  const rawTheme = params.get('theme');
  const rawShopUrl = params.get('shopUrl') ?? params.get('url');

  const brandName = sanitizeText(rawBrand, DEFAULT_BRAND.brandName, 36);
  const couponCode = sanitizeText(rawCoupon, DEFAULT_BRAND.couponCode, 20).toUpperCase();
  const accentColor = sanitizeHexColor(rawColor, DEFAULT_BRAND.accentColor);
  const theme = parseTheme(rawTheme, brandName);
  const shopUrl = sanitizeShopUrl(rawShopUrl);

  return { brandName, couponCode, accentColor, theme, shopUrl };
}

export interface BrandMessagePayload {
  type: 'UPDATE_BRAND';
  brandName?: string;
  couponCode?: string;
  accentColor?: string;
  theme?: ThemeKind;
  shopUrl?: string;
}

export function parseBrandMessage(data: unknown, current: BrandConfig): BrandConfig | null {
  if (!data || typeof data !== 'object') return null;
  const msg = data as Record<string, unknown>;
  if (msg.type !== 'UPDATE_BRAND') return null;

  const hasBrandName = typeof msg.brandName === 'string' && msg.brandName.trim().length > 0;
  const brandName = hasBrandName ? sanitizeText(msg.brandName, current.brandName, 36) : current.brandName;
  const couponCode =
    typeof msg.couponCode === 'string' && msg.couponCode.trim().length > 0
      ? sanitizeText(msg.couponCode, current.couponCode, 20).toUpperCase()
      : current.couponCode;
  const accentColor =
    typeof msg.accentColor === 'string' && msg.accentColor.trim().length > 0
      ? sanitizeHexColor(msg.accentColor, current.accentColor)
      : current.accentColor;

  let theme = current.theme;
  if (typeof msg.theme === 'string') {
    theme = parseTheme(msg.theme, brandName);
  } else if (hasBrandName) {
    theme = detectThemeFromName(brandName);
  }

  const shopUrl =
    msg.shopUrl !== undefined ? sanitizeShopUrl(msg.shopUrl) : current.shopUrl;

  return { brandName, couponCode, accentColor, theme, shopUrl };
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = sanitizeHexColor(hex).slice(1);
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
  return (
    '#' +
    [clamp(r), clamp(g), clamp(b)]
      .map((v) => v.toString(16).padStart(2, '0'))
      .join('')
      .toUpperCase()
  );
}

export function mixHex(hexA: string, hexB: string, ratio: number): string {
  const [r1, g1, b1] = hexToRgb(hexA);
  const [r2, g2, b2] = hexToRgb(hexB);
  const t = Math.max(0, Math.min(1, ratio));
  return rgbToHex(r1 + (r2 - r1) * t, g1 + (g2 - g1) * t, b1 + (b2 - b1) * t);
}

function relativeLuminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex).map((channel) => {
    const c = channel / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function deriveBrandPalette(accentHex: string): BrandPalette {
  const base = sanitizeHexColor(accentHex);
  const lum = relativeLuminance(base);
  const onAccent = lum > 0.42 ? '#1E1510' : '#FFFBF5';
  return {
    base,
    dark: mixHex(base, '#1A110C', 0.28),
    deep: mixHex(base, '#160E0A', 0.48),
    light: mixHex(base, '#FFF6E8', 0.28),
    soft: mixHex(base, '#FFF8ED', 0.82),
    onAccent,
  };
}

export function getBestScoreKey(brandName: string): string {
  const slug = brandName.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 32) || 'default';
  return `brew-dash-best:${slug}`;
}

export function readBestScore(brandName: string): number {
  try {
    const raw = window.localStorage.getItem(getBestScoreKey(brandName));
    const parsed = raw ? parseInt(raw, 10) : 0;
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
  } catch {
    return 0;
  }
}

export function writeBestScore(brandName: string, score: number): void {
  try {
    window.localStorage.setItem(getBestScoreKey(brandName), String(Math.floor(score)));
  } catch {
    // Ignore storage quota or private mode failures
  }
}
