import type { Timestamp } from 'firebase/firestore';
import type { Material, MaterialCategory } from '../types/models';

export const MATERIAL_IMAGES: Record<string, string> = {
  copper: '/src/assets/images/mat_copper_1797952426029.jpg',
  aluminum: '/src/assets/images/mat_aluminum_1797952425347.jpg',
  iron: '/src/assets/images/mat_iron_1797952424850.jpg',
};

export const SIGNIN_HERO_IMAGE = '/src/assets/images/signin_yard_hero_1797952424838.jpg';

export const ADMIN_EMAIL = 'evinmarketonline@gmail.com';

export function makeSafeId(prefix: string): string {
  const random =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 14)
      : Math.random().toString(36).slice(2, 12) + Date.now().toString(36);
  return `${prefix}-${random}`;
}

export function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

export function round3(n: number): number {
  return Math.round((n + Number.EPSILON) * 1000) / 1000;
}

export interface ExchangeRatesMap {
  usd: number;
  eur: number;
  usdt: number;
}

export function formatUsd(amount: number): string {
  const value = round2(Number.isFinite(amount) ? amount : 0);
  const safe = Object.is(value, -0) ? 0 : value;
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(safe);
}

export function formatBs(amount: number): string {
  const value = round2(Number.isFinite(amount) ? amount : 0);
  const safe = Object.is(value, -0) ? 0 : value;
  return `Bs ${new Intl.NumberFormat('es-VE', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(safe)}`;
}

export function formatEur(amount: number): string {
  const value = round2(Number.isFinite(amount) ? amount : 0);
  const safe = Object.is(value, -0) ? 0 : value;
  return `€ ${new Intl.NumberFormat('es-VE', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(safe)}`;
}

export function formatUsdt(amount: number): string {
  const value = round2(Number.isFinite(amount) ? amount : 0);
  const safe = Object.is(value, -0) ? 0 : value;
  return `${new Intl.NumberFormat('es-VE', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(safe)} USDT`;
}

export function getRateForCurrency(
  currency: 'BS' | 'USD' | 'EUR' | 'USDT',
  rates: ExchangeRatesMap
): number {
  switch (currency) {
    case 'BS':
      return 1;
    case 'USD':
      return rates.usd > 0 ? rates.usd : 0;
    case 'EUR':
      return rates.eur > 0 ? rates.eur : 0;
    case 'USDT':
      return rates.usdt > 0 ? rates.usdt : 0;
  }
}

export function convertCurrency(
  amount: number,
  from: 'BS' | 'USD' | 'EUR' | 'USDT',
  to: 'BS' | 'USD' | 'EUR' | 'USDT',
  rates: ExchangeRatesMap
): number {
  const safeAmount = Number.isFinite(amount) ? amount : 0;
  if (from === to) return round2(safeAmount);
  const fromRate = getRateForCurrency(from, rates);
  const toRate = getRateForCurrency(to, rates);
  if (fromRate <= 0 || toRate <= 0) return 0;
  const amountBs = from === 'BS' ? safeAmount : safeAmount * fromRate;
  return to === 'BS' ? round2(amountBs) : round2(amountBs / toRate);
}

export function formatCurrencyValue(
  amountBs: number,
  currency: 'BS' | 'USD' | 'EUR' | 'USDT',
  rates: ExchangeRatesMap
): string {
  if (currency === 'BS') return formatBs(amountBs);
  const rate = getRateForCurrency(currency, rates);
  if (rate <= 0) return 'Sin tasa';
  const converted = amountBs / rate;
  if (currency === 'USD') return formatUsd(converted);
  if (currency === 'EUR') return formatEur(converted);
  return formatUsdt(converted);
}

export function formatSecondaryEquivalents(
  amountBs: number,
  rates: ExchangeRatesMap,
  options?: { exclude?: 'BS' | 'USD' | 'EUR' | 'USDT'; limit?: number }
): string {
  const parts: string[] = [];
  const order: Array<'USD' | 'EUR' | 'USDT'> = ['USD', 'EUR', 'USDT'];
  for (const code of order) {
    if (options?.exclude === code) continue;
    if (getRateForCurrency(code, rates) > 0) {
      parts.push(formatCurrencyValue(amountBs, code, rates));
    }
    if (options?.limit && parts.length >= options.limit) break;
  }
  return parts.join(' · ');
}

export function getMaterialBuyPriceBs(mat: Material, fallbackRate = 90): number {
  if (typeof mat.buyPriceBs === 'number' && Number.isFinite(mat.buyPriceBs)) {
    return round2(mat.buyPriceBs);
  }
  return round2((mat.buyPriceUsd || 0) * (fallbackRate > 0 ? fallbackRate : 90));
}

export function getMaterialSellPriceBs(mat: Material, fallbackRate = 90): number {
  if (typeof mat.sellPriceBs === 'number' && Number.isFinite(mat.sellPriceBs)) {
    return round2(mat.sellPriceBs);
  }
  return round2((mat.sellPriceUsd || 0) * (fallbackRate > 0 ? fallbackRate : 90));
}

export function getMaterialAvgCostBs(mat: Material, fallbackRate = 90): number {
  if (typeof mat.avgCostBs === 'number' && Number.isFinite(mat.avgCostBs)) {
    return round2(mat.avgCostBs);
  }
  return round2((mat.avgCostUsd || mat.buyPriceUsd || 0) * (fallbackRate > 0 ? fallbackRate : 90));
}

export function formatKg(kg: number): string {
  const value = Number.isFinite(kg) ? kg : 0;
  return `${new Intl.NumberFormat('es-VE', {
    minimumFractionDigits: value % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(value)} kg`;
}

export function formatTonsOrKg(kg: number): string {
  if (Math.abs(kg) >= 1000) {
    return `${new Intl.NumberFormat('es-VE', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(kg / 1000)} t`;
  }
  return formatKg(kg);
}

export function formatReceiptNumber(num: number, type: 'compra' | 'venta'): string {
  const prefix = type === 'compra' ? 'C' : 'V';
  return `${prefix}-${String(Math.max(1, Math.floor(num))).padStart(6, '0')}`;
}

export function toDateObj(value?: Timestamp | Date | string | number | null): Date {
  if (!value) return new Date();
  if (value instanceof Date) return value;
  if (typeof value === 'string' || typeof value === 'number') {
    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime()) ? new Date() : parsed;
  }
  if (typeof (value as Timestamp).toDate === 'function') {
    return (value as Timestamp).toDate();
  }
  return new Date();
}

export function formatDateTime(value?: Timestamp | Date | string | number | null): string {
  const d = toDateObj(value);
  return new Intl.DateTimeFormat('es-VE', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  }).format(d);
}

export function formatShortDate(value?: Timestamp | Date | string | number | null): string {
  const d = toDateObj(value);
  return new Intl.DateTimeFormat('es-VE', {
    day: '2-digit',
    month: 'short',
  }).format(d);
}

export interface StarterMaterialSeed {
  id: string;
  name: string;
  category: MaterialCategory;
  buyPriceUsd: number;
  sellPriceUsd: number;
  imageKey?: string;
}

export const STARTER_MATERIALS: StarterMaterialSeed[] = [
  { id: 'cobre-primera', name: 'Cobre de Primera', category: 'No ferroso', buyPriceUsd: 7.2, sellPriceUsd: 8.6, imageKey: 'copper' },
  { id: 'cobre-quemado', name: 'Cobre Quemado', category: 'No ferroso', buyPriceUsd: 6.3, sellPriceUsd: 7.6, imageKey: 'copper' },
  { id: 'bronce', name: 'Bronce / Latón', category: 'No ferroso', buyPriceUsd: 4.5, sellPriceUsd: 5.5, imageKey: 'copper' },
  { id: 'aluminio-perfil', name: 'Aluminio Perfil', category: 'No ferroso', buyPriceUsd: 1.45, sellPriceUsd: 1.9, imageKey: 'aluminum' },
  { id: 'aluminio-lata', name: 'Aluminio Lata', category: 'No ferroso', buyPriceUsd: 1.1, sellPriceUsd: 1.45, imageKey: 'aluminum' },
  { id: 'hierro-pesado', name: 'Hierro Pesado', category: 'Ferroso', buyPriceUsd: 0.22, sellPriceUsd: 0.31, imageKey: 'iron' },
  { id: 'acero-inox', name: 'Acero Inoxidable', category: 'Ferroso', buyPriceUsd: 1.15, sellPriceUsd: 1.5, imageKey: 'iron' },
  { id: 'baterias', name: 'Baterías (Plomo)', category: 'Baterías', buyPriceUsd: 0.85, sellPriceUsd: 1.15 },
  { id: 'plastico-pet', name: 'Plástico PET', category: 'Plástico', buyPriceUsd: 0.25, sellPriceUsd: 0.4 },
  { id: 'carton', name: 'Cartón Corrugado', category: 'Cartón', buyPriceUsd: 0.1, sellPriceUsd: 0.17 },
];

export function sanitizePhoneForWhatsApp(phone?: string): string {
  if (!phone) return '';
  const digits = phone.replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('0') && digits.length === 11) {
    return `58${digits.slice(1)}`;
  }
  return digits;
}
