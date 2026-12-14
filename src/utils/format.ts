import { DEMO_PROMO_CODES } from '../data/seedData';
import { MeasurementUnit } from '../types';

export function formatNaira(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  return `₦${safe.toLocaleString('en-NG')}`;
}

export function formatRelativeTime(isoString: string, nowMs: number = Date.now()): string {
  const then = new Date(isoString).getTime();
  if (Number.isNaN(then)) return 'Recently';
  const diffSec = Math.max(0, Math.floor((nowMs - then) / 1000));
  if (diffSec < 60) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 7) return `${diffDay}d ago`;
  return new Date(isoString).toLocaleDateString('en-NG', {
    day: 'numeric',
    month: 'short',
  });
}

export function formatShortDate(isoString: string): string {
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return isoString;
  return d.toLocaleDateString('en-NG', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function calculateDeliveryFee(
  method: 'Home delivery' | 'Market pickup',
  area: string,
  subtotal: number
): number {
  if (method === 'Market pickup' || subtotal === 0) return 0;
  if (subtotal >= 45000) return 800; // Reduced bulk delivery fee
  const areaLower = area.toLowerCase();
  if (areaLower.includes('marian') || areaLower.includes('state housing')) return 1200;
  if (areaLower.includes('watt') || areaLower.includes('calabar south')) return 1300;
  if (areaLower.includes('ikot ansa') || areaLower.includes('parliamentary')) return 1400;
  if (areaLower.includes('8 miles') || areaLower.includes('tinapa')) return 1800;
  return 1500;
}

export function applyPromoCode(
  code: string,
  subtotal: number
): { valid: boolean; discount: number; label: string; normalizedCode: string } {
  const normalizedCode = code.trim().toUpperCase();
  if (!normalizedCode) {
    return { valid: false, discount: 0, label: '', normalizedCode: '' };
  }
  const found = DEMO_PROMO_CODES[normalizedCode];
  if (!found) {
    return { valid: false, discount: 0, label: 'Invalid demo promo code', normalizedCode };
  }
  const discount = Math.round((subtotal * found.percent) / 100);
  return { valid: true, discount, label: found.label, normalizedCode };
}

export function normalizeUnit(unit: MeasurementUnit): string {
  return unit.trim().toLowerCase();
}

export function areUnitsComparable(a: MeasurementUnit, b: MeasurementUnit): boolean {
  return normalizeUnit(a) === normalizeUnit(b);
}
