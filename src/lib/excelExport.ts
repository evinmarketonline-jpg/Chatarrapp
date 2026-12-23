import * as XLSX from 'xlsx';
import { formatDateTime, round2, round3, toDateObj } from './format';
import {
  PAYMENT_METHOD_LABELS,
  type BusinessSettings,
  type Expense,
  type Transaction,
} from '../types/models';

export type ExportPeriod = 'hoy' | 'semana' | 'mes';

export const EXPORT_PERIOD_META: Record<
  ExportPeriod,
  { label: string; fileSlug: string; description: string }
> = {
  hoy: {
    label: 'Diario (Hoy)',
    fileSlug: 'diario',
    description: 'Movimientos de hoy desde las 00:00',
  },
  semana: {
    label: 'Semanal (7 días)',
    fileSlug: 'semanal',
    description: 'Últimos 7 días',
  },
  mes: {
    label: 'Mensual (30 días)',
    fileSlug: 'mensual',
    description: 'Últimos 30 días',
  },
};

export function getPeriodCutoff(period: ExportPeriod, now: Date = new Date()): Date {
  const cutoff = new Date(now);
  if (period === 'hoy') {
    cutoff.setHours(0, 0, 0, 0);
  } else if (period === 'semana') {
    cutoff.setDate(now.getDate() - 7);
    cutoff.setHours(0, 0, 0, 0);
  } else {
    cutoff.setDate(now.getDate() - 30);
    cutoff.setHours(0, 0, 0, 0);
  }
  return cutoff;
}

function toIsoDayKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function formatDayLabel(d: Date): string {
  return new Intl.DateTimeFormat('es-VE', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(d);
}

function sanitizeFilenamePart(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 32);
}

export interface FinancialExcelPayload {
  period: ExportPeriod;
  settings: BusinessSettings | null;
  transactions: Transaction[];
  expenses: Expense[];
}

export function exportFinancialSummaryToExcel({
  period,
  settings,
  transactions,
  expenses,
}: FinancialExcelPayload): { fileName: string; txCount: number; expCount: number } {
  const now = new Date();
  const cutoff = getPeriodCutoff(period, now);
  const rate = settings?.exchangeRateBsPerUsd || 90;
  const businessName = settings?.businessName?.trim() || 'ChatarraApp';
  const meta = EXPORT_PERIOD_META[period];

  const periodTxs = transactions
    .filter((tx) => tx.status === 'completada' && toDateObj(tx.createdAt) >= cutoff)
    .sort((a, b) => toDateObj(a.createdAt).getTime() - toDateObj(b.createdAt).getTime());

  const periodExpensesAll = expenses
    .filter((exp) => toDateObj(exp.createdAt) >= cutoff)
    .sort((a, b) => toDateObj(a.createdAt).getTime() - toDateObj(b.createdAt).getTime());

  let purchasesUsd = 0;
  let purchasesCount = 0;
  let boughtKg = 0;
  let salesUsd = 0;
  let salesCount = 0;
  let soldKg = 0;
  let grossProfitUsd = 0;
  let expensesUsd = 0;
  let expensesCount = 0;
  let cashInUsd = 0;

  const dailyMap: Record<
    string,
    {
      dateLabel: string;
      comprasUsd: number;
      ventasUsd: number;
      gananciaBrutaUsd: number;
      gastosUsd: number;
    }
  > = {};

  const ensureDay = (d: Date) => {
    const key = toIsoDayKey(d);
    if (!dailyMap[key]) {
      dailyMap[key] = {
        dateLabel: formatDayLabel(d),
        comprasUsd: 0,
        ventasUsd: 0,
        gananciaBrutaUsd: 0,
        gastosUsd: 0,
      };
    }
    return dailyMap[key];
  };

  for (const tx of periodTxs) {
    const d = toDateObj(tx.createdAt);
    const day = ensureDay(d);
    if (tx.type === 'compra') {
      purchasesUsd += tx.totalUsd;
      boughtKg += tx.totalNetKg;
      purchasesCount += 1;
      day.comprasUsd += tx.totalUsd;
    } else {
      salesUsd += tx.totalUsd;
      grossProfitUsd += tx.profitUsd;
      soldKg += tx.totalNetKg;
      salesCount += 1;
      day.ventasUsd += tx.totalUsd;
      day.gananciaBrutaUsd += tx.profitUsd;
    }
  }

  for (const exp of periodExpensesAll) {
    const d = toDateObj(exp.createdAt);
    if (exp.flowType === 'gasto') {
      expensesUsd += exp.amountUsd;
      expensesCount += 1;
      ensureDay(d).gastosUsd += exp.amountUsd;
    } else {
      cashInUsd += exp.amountUsd;
    }
  }

  const netProfitUsd = round2(grossProfitUsd - expensesUsd);
  const wb = XLSX.utils.book_new();

  // Sheet 1: Resumen
  const summaryRows: (string | number)[][] = [
    [businessName.toUpperCase()],
    ['RESUMEN FINANCIERO - ' + meta.label.toUpperCase()],
    [],
    ['Datos de la empresa', 'Valor'],
    ['Nombre comercial', businessName],
    ['RIF / Documento', settings?.rif || '-'],
    ['Teléfono', settings?.phone || '-'],
    ['Dirección', settings?.address || '-'],
    [],
    ['Parámetros del reporte', 'Valor'],
    ['Período', meta.label],
    ['Desde', formatDayLabel(cutoff)],
    ['Hasta', formatDayLabel(now)],
    ['Generado el', formatDateTime(now)],
    ['Tasa de cambio actual (Bs / $)', round2(rate)],
    [],
    ['Concepto', 'Monto (Bs)', 'Monto ($)', 'Detalle'],
    [
      'Invertido en compras',
      round2(purchasesUsd * rate),
      round2(purchasesUsd),
      `${purchasesCount} boleta(s) · ${round3(boughtKg)} kg`,
    ],
    [
      'Total vendido',
      round2(salesUsd * rate),
      round2(salesUsd),
      `${salesCount} despacho(s) · ${round3(soldKg)} kg`,
    ],
    [
      'Ganancia bruta en ventas',
      round2(grossProfitUsd * rate),
      round2(grossProfitUsd),
      'Ventas menos costo promedio',
    ],
    [
      'Gastos operativos',
      round2(expensesUsd * rate),
      round2(expensesUsd),
      `${expensesCount} gasto(s)`,
    ],
    [
      'Ganancia neta real',
      round2(netProfitUsd * rate),
      netProfitUsd,
      'Ganancia bruta menos gastos',
    ],
    [],
    [
      'Ingresos adicionales a caja chica',
      round2(cashInUsd * rate),
      round2(cashInUsd),
      'Informativo (no suma a ganancia)',
    ],
  ];

  const wsSummary = XLSX.utils.aoa_to_sheet(summaryRows);
  wsSummary['!cols'] = [{ wch: 32 }, { wch: 18 }, { wch: 16 }, { wch: 34 }];
  XLSX.utils.book_append_sheet(wb, wsSummary, 'Resumen');

  // Sheet 2: Movimiento por Día
  const dailyHeader = [
    'Fecha',
    'Compras (Bs)',
    'Compras ($)',
    'Ventas (Bs)',
    'Ventas ($)',
    'Ganancia Bruta (Bs)',
    'Ganancia Bruta ($)',
    'Gastos (Bs)',
    'Gastos ($)',
    'Ganancia Neta (Bs)',
    'Ganancia Neta ($)',
  ];
  const dailyEntries = Object.entries(dailyMap).sort(([a], [b]) => a.localeCompare(b));
  const dailyRows: (string | number)[][] = [dailyHeader];

  if (dailyEntries.length === 0) {
    dailyRows.push(['Sin movimientos en el período', 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
  } else {
    for (const [, day] of dailyEntries) {
      const netDayUsd = day.gananciaBrutaUsd - day.gastosUsd;
      dailyRows.push([
        day.dateLabel,
        round2(day.comprasUsd * rate),
        round2(day.comprasUsd),
        round2(day.ventasUsd * rate),
        round2(day.ventasUsd),
        round2(day.gananciaBrutaUsd * rate),
        round2(day.gananciaBrutaUsd),
        round2(day.gastosUsd * rate),
        round2(day.gastosUsd),
        round2(netDayUsd * rate),
        round2(netDayUsd),
      ]);
    }
    dailyRows.push([
      'TOTAL',
      round2(purchasesUsd * rate),
      round2(purchasesUsd),
      round2(salesUsd * rate),
      round2(salesUsd),
      round2(grossProfitUsd * rate),
      round2(grossProfitUsd),
      round2(expensesUsd * rate),
      round2(expensesUsd),
      round2(netProfitUsd * rate),
      netProfitUsd,
    ]);
  }

  const wsDaily = XLSX.utils.aoa_to_sheet(dailyRows);
  wsDaily['!cols'] = [
    { wch: 14 },
    { wch: 15 },
    { wch: 14 },
    { wch: 15 },
    { wch: 14 },
    { wch: 18 },
    { wch: 17 },
    { wch: 14 },
    { wch: 13 },
    { wch: 18 },
    { wch: 17 },
  ];
  XLSX.utils.book_append_sheet(wb, wsDaily, 'Por Día');

  // Sheet 3: Transacciones
  const txHeader = [
    'Fecha y Hora',
    'N° Recibo',
    'Tipo',
    'Proveedor / Cliente',
    'RIF / Doc',
    'Método de Pago',
    'Peso Neto (kg)',
    'Total (Bs)',
    'Total ($)',
    'Costo (Bs)',
    'Costo ($)',
    'Ganancia (Bs)',
    'Ganancia ($)',
    'Tasa (Bs/$)',
    'Notas',
  ];
  const txRows: (string | number)[][] = [txHeader];

  for (const tx of periodTxs) {
    const txRate = tx.exchangeRate || rate;
    txRows.push([
      formatDateTime(tx.createdAt),
      tx.receiptNumber,
      tx.type === 'compra' ? 'Compra' : 'Venta',
      tx.contactName || '-',
      tx.contactDocument || '-',
      PAYMENT_METHOD_LABELS[tx.paymentMethod] || tx.paymentMethod,
      round3(tx.totalNetKg),
      round2(tx.totalUsd * rate),
      round2(tx.totalUsd),
      round2(tx.totalCostUsd * rate),
      round2(tx.totalCostUsd),
      round2(tx.profitUsd * rate),
      round2(tx.profitUsd),
      round2(txRate),
      tx.notes || '',
    ]);
  }

  const wsTx = XLSX.utils.aoa_to_sheet(txRows);
  wsTx['!cols'] = [
    { wch: 20 },
    { wch: 12 },
    { wch: 10 },
    { wch: 26 },
    { wch: 15 },
    { wch: 16 },
    { wch: 14 },
    { wch: 15 },
    { wch: 13 },
    { wch: 15 },
    { wch: 13 },
    { wch: 15 },
    { wch: 13 },
    { wch: 12 },
    { wch: 26 },
  ];
  XLSX.utils.book_append_sheet(wb, wsTx, 'Transacciones');

  // Sheet 4: Gastos y Caja
  const expHeader = [
    'Fecha y Hora',
    'Tipo Movimiento',
    'Categoría',
    'Descripción',
    'Moneda Pagada',
    'Monto (Bs)',
    'Monto ($)',
    'Tasa (Bs/$)',
  ];
  const expRows: (string | number)[][] = [expHeader];

  for (const exp of periodExpensesAll) {
    expRows.push([
      formatDateTime(exp.createdAt),
      exp.flowType === 'gasto' ? 'Gasto operativo' : 'Ingreso a caja',
      exp.category,
      exp.description,
      exp.currencyPaid === 'BS' ? 'Bolívares (Bs)' : 'Dólares ($)',
      round2(exp.amountUsd * rate),
      round2(exp.amountUsd),
      round2(exp.exchangeRate || rate),
    ]);
  }

  const wsExp = XLSX.utils.aoa_to_sheet(expRows);
  wsExp['!cols'] = [
    { wch: 20 },
    { wch: 18 },
    { wch: 18 },
    { wch: 34 },
    { wch: 16 },
    { wch: 15 },
    { wch: 13 },
    { wch: 12 },
  ];
  XLSX.utils.book_append_sheet(wb, wsExp, 'Gastos y Caja');

  const dateTag = toIsoDayKey(now);
  const nameTag = sanitizeFilenamePart(businessName) || 'ChatarraApp';
  const fileName = `${nameTag}_Resumen_${meta.fileSlug}_${dateTag}.xlsx`;

  XLSX.writeFile(wb, fileName);

  return {
    fileName,
    txCount: periodTxs.length,
    expCount: periodExpensesAll.length,
  };
}
