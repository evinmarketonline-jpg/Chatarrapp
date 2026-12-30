import type { Timestamp } from 'firebase/firestore';

export type UserRole = 'admin' | 'operador';

export type MaterialCategory =
  | 'No ferroso'
  | 'Ferroso'
  | 'Baterías'
  | 'Plástico'
  | 'Cartón'
  | 'Otro';

export const MATERIAL_CATEGORIES: MaterialCategory[] = [
  'No ferroso',
  'Ferroso',
  'Baterías',
  'Plástico',
  'Cartón',
  'Otro',
];

export type ContactType = 'proveedor' | 'cliente' | 'ambos';

export type TransactionType = 'compra' | 'venta';
export type TransactionStatus = 'completada' | 'anulada';

export type PaymentMethod =
  | 'efectivo_usd'
  | 'efectivo_bs'
  | 'pago_movil'
  | 'transferencia'
  | 'mixto';

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  efectivo_usd: 'Efectivo ($)',
  efectivo_bs: 'Efectivo (Bs)',
  pago_movil: 'Pago Móvil',
  transferencia: 'Transferencia',
  mixto: 'Pago Mixto',
};

export type ExpenseCategory =
  | 'Transporte'
  | 'Combustible'
  | 'Sacos / Embalaje'
  | 'Mantenimiento'
  | 'Adelanto personal'
  | 'Caja chica'
  | 'Servicios'
  | 'Otro';

export const EXPENSE_CATEGORIES: ExpenseCategory[] = [
  'Transporte',
  'Combustible',
  'Sacos / Embalaje',
  'Mantenimiento',
  'Adelanto personal',
  'Caja chica',
  'Servicios',
  'Otro',
];

export type ExpenseFlowType = 'gasto' | 'ingreso_caja';
export type CurrencyCode = 'USD' | 'BS';
export type DisplayCurrency = 'BS' | 'USD' | 'EUR' | 'USDT';

export const DISPLAY_CURRENCY_META: Record<
  DisplayCurrency,
  { label: string; shortLabel: string; symbol: string; isPrimary?: boolean }
> = {
  BS: { label: 'Bolívares (Bs)', shortLabel: 'Bs', symbol: 'Bs', isPrimary: true },
  USD: { label: 'Dólar (USD)', shortLabel: 'USD', symbol: '$' },
  EUR: { label: 'Euro (EUR)', shortLabel: 'EUR', symbol: '€' },
  USDT: { label: 'USDT', shortLabel: 'USDT', symbol: 'USDT' },
};

export const LIMITS = {
  displayName: 100,
  businessName: 120,
  rif: 40,
  address: 200,
  phone: 40,
  materialName: 80,
  contactName: 120,
  documentId: 40,
  notes: 300,
  expenseDesc: 200,
} as const;

export type DateLike = Timestamp | Date | string | null;

export interface UserProfile {
  id: string;
  displayName: string;
  email: string;
  role: UserRole;
  ownerId: string;
  createdAt?: DateLike;
  updatedAt?: DateLike;
}

export interface BusinessSettings {
  businessName: string;
  rif?: string;
  address?: string;
  phone?: string;
  exchangeRateBsPerUsd: number;
  exchangeRateBsPerEur?: number;
  exchangeRateBsPerUsdt?: number;
  exchangeRateUpdatedAt?: DateLike;
  cashOpeningUsd: number;
  cashOpeningBs: number;
  nextReceiptNumber: number;
  nextClosureNumber?: number;
  ownerId: string;
  updatedAt?: DateLike;
}

export interface Material {
  id: string;
  name: string;
  category: MaterialCategory;
  buyPriceUsd: number;
  sellPriceUsd: number;
  buyPriceBs?: number;
  sellPriceBs?: number;
  stockKg: number;
  avgCostUsd: number;
  avgCostBs?: number;
  active: boolean;
  imageKey?: string;
  ownerId: string;
  createdAt?: DateLike;
  updatedAt?: DateLike;
}

export interface Contact {
  id: string;
  name: string;
  type: ContactType;
  documentId?: string;
  phone?: string;
  address?: string;
  notes?: string;
  ownerId: string;
  createdAt?: DateLike;
  updatedAt?: DateLike;
}

export interface Transaction {
  id: string;
  receiptNumber: string;
  type: TransactionType;
  status: TransactionStatus;
  contactId?: string;
  contactName: string;
  contactDocument?: string;
  contactPhone?: string;
  exchangeRate: number;
  totalNetKg: number;
  totalUsd: number;
  totalBs: number;
  totalCostUsd: number;
  profitUsd: number;
  paymentMethod: PaymentMethod;
  notes?: string;
  itemCount: number;
  ownerId: string;
  createdAt?: DateLike;
  updatedAt?: DateLike;
}

export interface TransactionItem {
  id: string;
  transactionId: string;
  materialId: string;
  materialName: string;
  category?: string;
  grossKg: number;
  tareKg: number;
  netKg: number;
  unitPriceUsd: number;
  unitPriceBs: number;
  unitCostUsd: number;
  subtotalUsd: number;
  subtotalBs: number;
  ownerId: string;
  createdAt?: DateLike;
}

export interface Expense {
  id: string;
  category: ExpenseCategory;
  description: string;
  flowType: ExpenseFlowType;
  currencyPaid: CurrencyCode;
  amountUsd: number;
  amountBs: number;
  exchangeRate: number;
  ownerId: string;
  createdAt?: DateLike;
  updatedAt?: DateLike;
}

export interface DailyClosurePaymentRow {
  method: PaymentMethod;
  count: number;
  purchasesBs: number;
  purchasesUsd: number;
  salesBs: number;
  salesUsd: number;
}

export interface DailyClosureMaterialRow {
  materialName: string;
  boughtKg: number;
  boughtBs: number;
  boughtUsd: number;
  soldKg: number;
  soldBs: number;
  soldUsd: number;
}

export interface DailyClosure {
  id: string;
  closureNumber: string;
  isPartial?: boolean;
  dateKey: string;
  closedBy: string;
  exchangeRate: number;
  openingCashUsd: number;
  openingCashBs: number;
  purchasesCount: number;
  purchasesKg: number;
  purchasesUsd: number;
  purchasesBs: number;
  salesCount: number;
  salesKg: number;
  salesUsd: number;
  salesBs: number;
  voidedCount: number;
  grossProfitUsd: number;
  grossProfitBs: number;
  expensesCount: number;
  expensesUsd: number;
  expensesBs: number;
  cashInUsd: number;
  cashInBs: number;
  netProfitUsd: number;
  netProfitBs: number;
  expectedDrawerUsd: number;
  expectedDrawerBs: number;
  countedCashUsd?: number;
  countedCashBs?: number;
  differenceUsd?: number;
  differenceBs?: number;
  paymentBreakdown: DailyClosurePaymentRow[];
  materialBreakdown: DailyClosureMaterialRow[];
  notes?: string;
  createdAt: string;
}

export interface DraftLineItem {
  localId: string;
  materialId: string;
  materialName: string;
  category: MaterialCategory;
  grossKg: number;
  tareKg: number;
  netKg: number;
  unitPriceUsd: number;
  unitCostUsd: number;
  unitPriceBs?: number;
  unitCostBs?: number;
}

export type AppSection =
  | 'bascula'
  | 'compras'
  | 'ventas'
  | 'recibos'
  | 'cierre'
  | 'inventario'
  | 'materiales'
  | 'contactos'
  | 'caja'
  | 'panel'
  | 'acerca';
