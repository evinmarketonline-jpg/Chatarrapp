import type { Timestamp } from 'firebase/firestore';
import type { MaterialCategory } from '../types/models';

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

export function formatUsd(amount: number): string {
  const value = Number.isFinite(amount) ? amount : 0;
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
}

export function formatBs(amount: number): string {
  const value = Number.isFinite(amount) ? amount : 0;
  return `Bs ${new Intl.NumberFormat('es-VE', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value)}`;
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
