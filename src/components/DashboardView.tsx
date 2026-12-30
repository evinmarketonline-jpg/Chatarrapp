import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Building2, ChevronDown, Download, FileSpreadsheet, ImagePlus, Lock, Printer, RotateCcw, Save, Trash2, Upload, Users } from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  formatBs,
  formatCurrencyValue,
  formatSecondaryEquivalents,
  formatShortDate,
  formatTonsOrKg,
  getRateForCurrency,
  round2,
  toDateObj,
} from '../lib/format';
import {
  EXPORT_PERIOD_META,
  exportFinancialSummaryToExcel,
  getPeriodCutoff,
  type ExportPeriod,
} from '../lib/excelExport';
import { exportLocalBackup, importLocalBackup } from '../lib/repository';
import {
  loadTicketConfig,
  resetTicketConfig,
  subscribeTicketConfig,
  updateTicketConfig,
  type TicketConfig,
} from '../lib/ticketConfig';
import { AccessProfilesManager } from './AccessProfilesManager';
import { CurrencySwitchBar } from './CurrencySwitchBar';
import { DatabaseResetModal } from './DatabaseResetModal';
import type { RateFocusField } from './ExchangeRatesModal';
import { TicketConfigPanel } from './TicketConfigPanel';
import { LIMITS } from '../types/models';

type AdminTab = 'resumen' | 'empresa' | 'perfiles';

function resizeLogoFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('No se pudo leer el archivo.'));
    reader.onload = () => {
      const src = typeof reader.result === 'string' ? reader.result : '';
      if (!src) {
        reject(new Error('Archivo inválido.'));
        return;
      }
      const img = new Image();
      img.onerror = () => reject(new Error('Formato de imagen no compatible.'));
      img.onload = () => {
        const maxDim = 280;
        let width = img.width || maxDim;
        let height = img.height || maxDim;
        if (width > maxDim || height > maxDim) {
          const ratio = Math.min(maxDim / width, maxDim / height);
          width = Math.max(1, Math.round(width * ratio));
          height = Math.max(1, Math.round(height * ratio));
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('No se pudo procesar la imagen.'));
          return;
        }
        ctx.clearRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/png'));
      };
      img.src = src;
    };
    reader.readAsDataURL(file);
  });
}

export const DashboardView: React.FC<{ onRequestRate?: (focus: RateFocusField) => void }> = ({
  onRequestRate,
}) => {
  const {
    settings,
    transactions,
    expenses,
    saveSettings,
    companyLogo,
    saveCompanyLogo,
    activeAccessProfile,
    isAdminProfile,
    adminResetDatabase,
    balanceCurrency,
    setBalanceCurrency,
    currencyRates,
    showToast,
  } = useApp();
  const [tab, setTab] = useState<AdminTab>('resumen');
  const [period, setPeriod] = useState<ExportPeriod>('mes');
  const [exportMenuOpen, setExportMenuOpen] = useState(false);
  const exportMenuRef = useRef<HTMLDivElement>(null);
  const rate = settings?.exchangeRateBsPerUsd || 90;

  useEffect(() => {
    if (!isAdminProfile && tab !== 'resumen') {
      setTab('resumen');
    }
  }, [isAdminProfile, tab]);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const backupInputRef = useRef<HTMLInputElement>(null);
  const [resetModalOpen, setResetModalOpen] = useState(false);
  const [ticketConfig, setTicketConfig] = useState<TicketConfig>(() => loadTicketConfig());

  useEffect(() => {
    return subscribeTicketConfig((next) => setTicketConfig(next));
  }, []);

  const handleExportBackup = () => {
    try {
      const bundle = exportLocalBackup();
      const blob = new Blob([JSON.stringify(bundle, null, 2)], {
        type: 'application/json',
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      const day = new Date().toISOString().slice(0, 10);
      a.href = url;
      a.download = `ChatarraApp-Respaldo-${day}.json`;
      a.click();
      URL.revokeObjectURL(url);
      showToast('Respaldo local descargado.');
    } catch {
      showToast('No se pudo generar el respaldo.', 'error');
    }
  };
  const [bizName, setBizName] = useState(settings?.businessName || '');
  const [rif, setRif] = useState(settings?.rif || '');
  const [phone, setPhone] = useState(settings?.phone || '');
  const [address, setAddress] = useState(settings?.address || '');
  const [rateInput, setRateInput] = useState(String(settings?.exchangeRateBsPerUsd || 90));
  const [eurRateInput, setEurRateInput] = useState(
    settings?.exchangeRateBsPerEur && settings.exchangeRateBsPerEur > 0
      ? String(settings.exchangeRateBsPerEur)
      : ''
  );
  const [usdtRateInput, setUsdtRateInput] = useState(
    settings?.exchangeRateBsPerUsdt && settings.exchangeRateBsPerUsdt > 0
      ? String(settings.exchangeRateBsPerUsdt)
      : ''
  );
  const [savingConfig, setSavingConfig] = useState(false);
  const [processingLogo, setProcessingLogo] = useState(false);

  useEffect(() => {
    if (!exportMenuOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (exportMenuRef.current && !exportMenuRef.current.contains(e.target as Node)) {
        setExportMenuOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setExportMenuOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [exportMenuOpen]);

  useEffect(() => {
    if (!settings) return;
    setBizName(settings.businessName || '');
    setRif(settings.rif || '');
    setPhone(settings.phone || '');
    setAddress(settings.address || '');
    setRateInput(String(settings.exchangeRateBsPerUsd || 90));
    setEurRateInput(
      settings.exchangeRateBsPerEur && settings.exchangeRateBsPerEur > 0
        ? String(settings.exchangeRateBsPerEur)
        : ''
    );
    setUsdtRateInput(
      settings.exchangeRateBsPerUsdt && settings.exchangeRateBsPerUsdt > 0
        ? String(settings.exchangeRateBsPerUsdt)
        : ''
    );
  }, [settings]);

  const metrics = useMemo(() => {
    const cutoff = getPeriodCutoff(period);

    let purchasesBs = 0;
    let salesBs = 0;
    let grossProfitBs = 0;
    let boughtKg = 0;
    let soldKg = 0;
    let expensesBs = 0;

    const bucketMap: Record<
      string,
      { label: string; comprasBs: number; ventasBs: number; gastosBs: number }
    > = {};

    const ensureBucket = (d: Date) => {
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      if (!bucketMap[key]) {
        bucketMap[key] = { label: formatShortDate(d), comprasBs: 0, ventasBs: 0, gastosBs: 0 };
      }
      return bucketMap[key];
    };

    for (const tx of transactions) {
      if (tx.status !== 'completada') continue;
      const d = toDateObj(tx.createdAt);
      if (d < cutoff) continue;
      const b = ensureBucket(d);
      const txRate = tx.exchangeRate || rate;
      const txBs = Number.isFinite(tx.totalBs) && tx.totalBs >= 0 ? tx.totalBs : tx.totalUsd * txRate;
      if (tx.type === 'compra') {
        purchasesBs += txBs;
        boughtKg += tx.totalNetKg;
        b.comprasBs = round2(b.comprasBs + txBs);
      } else {
        salesBs += txBs;
        grossProfitBs += tx.profitUsd * txRate;
        soldKg += tx.totalNetKg;
        b.ventasBs = round2(b.ventasBs + txBs);
      }
    }

    for (const exp of expenses) {
      if (exp.flowType !== 'gasto') continue;
      const d = toDateObj(exp.createdAt);
      if (d < cutoff) continue;
      const expBs =
        Number.isFinite(exp.amountBs) && exp.amountBs >= 0
          ? exp.amountBs
          : exp.amountUsd * (exp.exchangeRate || rate);
      expensesBs += expBs;
      const b = ensureBucket(d);
      b.gastosBs = round2(b.gastosBs + expBs);
    }

    const netProfitBs = round2(grossProfitBs - expensesBs);
    const activeFactor =
      balanceCurrency === 'BS' ? 1 : getRateForCurrency(balanceCurrency, currencyRates) || 1;
    const chartData = Object.entries(bucketMap)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([, val]) => ({
        label: val.label,
        comprasBs: val.comprasBs,
        ventasBs: val.ventasBs,
        gastosBs: val.gastosBs,
        compras: round2(val.comprasBs / activeFactor),
        ventas: round2(val.ventasBs / activeFactor),
        gastos: round2(val.gastosBs / activeFactor),
      }));

    return {
      purchasesBs: round2(purchasesBs),
      salesBs: round2(salesBs),
      expensesBs: round2(expensesBs),
      grossProfitBs: round2(grossProfitBs),
      netProfitBs,
      boughtKg,
      soldKg,
      chartData,
    };
  }, [transactions, expenses, period, rate, balanceCurrency, currencyRates]);

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingConfig(true);
    try {
      const parsedEur = parseFloat(eurRateInput.trim().replace(',', '.'));
      const parsedUsdt = parseFloat(usdtRateInput.trim().replace(',', '.'));
      await saveSettings({
        businessName: bizName.trim() || 'ChatarraApp',
        rif: rif.trim(),
        phone: phone.trim(),
        address: address.trim(),
        exchangeRateBsPerUsd: parseFloat(rateInput.trim().replace(',', '.')) || rate,
        exchangeRateBsPerEur: Number.isFinite(parsedEur) && parsedEur >= 0 ? parsedEur : 0,
        exchangeRateBsPerUsdt: Number.isFinite(parsedUsdt) && parsedUsdt >= 0 ? parsedUsdt : 0,
      });
    } finally {
      setSavingConfig(false);
    }
  };

  const handleLogoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      showToast('Selecciona una imagen válida (PNG, JPG, WebP o SVG).', 'error');
      return;
    }
    setProcessingLogo(true);
    try {
      const optimized = await resizeLogoFile(file);
      saveCompanyLogo(optimized);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'No se pudo cargar el logo.', 'error');
    } finally {
      setProcessingLogo(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleExportExcel = (exportPeriod: ExportPeriod) => {
    setExportMenuOpen(false);
    try {
      const result = exportFinancialSummaryToExcel({
        period: exportPeriod,
        settings,
        transactions,
        expenses,
      });
      showToast(
        `Excel ${EXPORT_PERIOD_META[exportPeriod].fileSlug} descargado (${result.txCount} mov., ${result.expCount} gastos).`,
        'success'
      );
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'No se pudo generar el archivo Excel.',
        'error'
      );
    }
  };

  return (
    <div className="space-y-5">
      {/* Sub-navigation inside Panel Administrativo */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
          <button
            type="button"
            onClick={() => setTab('resumen')}
            className={`min-h-[40px] px-4 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
              tab === 'resumen' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Resumen financiero
          </button>
          {isAdminProfile ? (
            <>
              <button
                type="button"
                onClick={() => setTab('empresa')}
                className={`min-h-[40px] px-4 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap inline-flex items-center gap-1.5 ${
                  tab === 'empresa' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Building2 className="w-3.5 h-3.5" />
                <span>Datos de la empresa y logo</span>
              </button>
              <button
                type="button"
                onClick={() => setTab('perfiles')}
                className={`min-h-[40px] px-4 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap inline-flex items-center gap-1.5 ${
                  tab === 'perfiles' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Users className="w-3.5 h-3.5" />
                <span>Perfiles y accesos</span>
              </button>
            </>
          ) : (
            <span className="min-h-[40px] px-3 py-1.5 text-[11px] font-medium text-slate-500 inline-flex items-center gap-1.5 whitespace-nowrap">
              <Lock className="w-3.5 h-3.5" />
              <span>Empresa y logo solo Admin</span>
            </span>
          )}
        </div>

        {tab === 'resumen' && (
          <div className="flex flex-wrap items-center gap-2">
            <CurrencySwitchBar
              value={balanceCurrency}
              rates={currencyRates}
              onChange={(next) => setBalanceCurrency(next, true)}
              onMissingRate={(focus) => onRequestRate?.(focus)}
            />
            <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
              {([
                ['hoy', 'Hoy'],
                ['semana', '7 días'],
                ['mes', '30 días'],
              ] as const).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setPeriod(key)}
                  className={`min-h-[38px] px-4 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                    period === key ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="relative" ref={exportMenuRef}>
              <button
                type="button"
                onClick={() => setExportMenuOpen((prev) => !prev)}
                className="min-h-[44px] inline-flex items-center gap-2 rounded-lg bg-emerald-700 px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-emerald-800 transition-colors whitespace-nowrap"
                aria-expanded={exportMenuOpen}
                aria-haspopup="menu"
              >
                <FileSpreadsheet className="w-4 h-4" />
                <span>Descargar Excel</span>
                <ChevronDown className={`w-3.5 h-3.5 transition-transform ${exportMenuOpen ? 'rotate-180' : ''}`} />
              </button>

              {exportMenuOpen && (
                <div
                  role="menu"
                  className="absolute left-0 sm:left-auto sm:right-0 mt-1.5 w-60 rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl z-30"
                >
                  <div className="px-2.5 py-1.5 text-[11px] font-semibold text-slate-500">
                    Elegir período del reporte (.xlsx)
                  </div>
                  {(['hoy', 'semana', 'mes'] as ExportPeriod[]).map((key) => (
                    <button
                      key={key}
                      type="button"
                      role="menuitem"
                      onClick={() => handleExportExcel(key)}
                      className="w-full min-h-[44px] flex items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left hover:bg-emerald-50 transition-colors"
                    >
                      <div>
                        <div className="text-xs font-bold text-slate-900">
                          {EXPORT_PERIOD_META[key].label}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {EXPORT_PERIOD_META[key].description}
                        </div>
                      </div>
                      <FileSpreadsheet className="w-4 h-4 text-emerald-700 shrink-0" />
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {tab === 'resumen' || !isAdminProfile ? (
        <>
          {/* KPIs */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <div className="text-xs font-medium text-slate-500">Invertido en compras</div>
              <div className="font-mono tabular-nums text-2xl font-bold text-[#C2410C] mt-1">
                {formatCurrencyValue(metrics.purchasesBs, balanceCurrency, currencyRates)}
              </div>
              <div className="text-[11px] font-mono tabular-nums text-slate-500 mt-1">
                {balanceCurrency === 'BS'
                  ? formatSecondaryEquivalents(metrics.purchasesBs, currencyRates)
                  : formatBs(metrics.purchasesBs)}
                {' · '}
                {formatTonsOrKg(metrics.boughtKg)}
              </div>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <div className="text-xs font-medium text-slate-500">Total vendido</div>
              <div className="font-mono tabular-nums text-2xl font-bold text-emerald-700 mt-1">
                {formatCurrencyValue(metrics.salesBs, balanceCurrency, currencyRates)}
              </div>
              <div className="text-[11px] font-mono tabular-nums text-slate-500 mt-1">
                {balanceCurrency === 'BS'
                  ? formatSecondaryEquivalents(metrics.salesBs, currencyRates)
                  : formatBs(metrics.salesBs)}
                {' · '}
                {formatTonsOrKg(metrics.soldKg)}
              </div>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <div className="text-xs font-medium text-slate-500">Gastos operativos</div>
              <div className="font-mono tabular-nums text-2xl font-bold text-slate-900 mt-1">
                {formatCurrencyValue(metrics.expensesBs, balanceCurrency, currencyRates)}
              </div>
              <div className="text-[11px] font-mono tabular-nums text-slate-500 mt-1">
                {balanceCurrency === 'BS'
                  ? formatSecondaryEquivalents(metrics.expensesBs, currencyRates)
                  : formatBs(metrics.expensesBs)}
              </div>
            </div>
            <div className="bg-[#0F172A] text-white rounded-xl p-4">
              <div className="text-xs font-medium text-slate-300">Ganancia neta real</div>
              <div
                className={`font-mono tabular-nums text-2xl font-bold mt-1 ${
                  metrics.netProfitBs >= 0 ? 'text-emerald-400' : 'text-red-400'
                }`}
              >
                {formatCurrencyValue(metrics.netProfitBs, balanceCurrency, currencyRates)}
              </div>
              <div className="text-[11px] font-mono tabular-nums text-slate-300 mt-1">
                {balanceCurrency === 'BS'
                  ? formatSecondaryEquivalents(metrics.netProfitBs, currencyRates)
                  : formatBs(metrics.netProfitBs)}
              </div>
            </div>
          </div>

          {/* Chart */}
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <h3 className="font-display text-2xl font-bold text-slate-900 mb-4">
              Movimiento diario ({balanceCurrency === 'BS' ? 'Bolívares — Base principal' : `${balanceCurrency} · Base Bs`})
            </h3>
            {metrics.chartData.length === 0 ? (
              <div className="h-[280px] flex items-center justify-center text-sm text-slate-500 border border-dashed border-slate-200 rounded-lg">
                Registra compras, ventas o gastos para visualizar el gráfico del período.
              </div>
            ) : (
              <div className="h-[280px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={metrics.chartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis dataKey="label" tick={{ fontSize: 12, fill: '#475569' }} />
                    <YAxis tick={{ fontSize: 12, fill: '#475569' }} />
                    <Tooltip
                      formatter={(value) => {
                        const amount = Number(value ?? 0);
                        const factor =
                          balanceCurrency === 'BS'
                            ? 1
                            : getRateForCurrency(balanceCurrency, currencyRates) || 1;
                        const bsVal = amount * factor;
                        if (balanceCurrency === 'BS') {
                          const eq = formatSecondaryEquivalents(bsVal, currencyRates, { limit: 2 });
                          return eq ? `${formatBs(bsVal)} (${eq})` : formatBs(bsVal);
                        }
                        return `${formatCurrencyValue(bsVal, balanceCurrency, currencyRates)} (${formatBs(bsVal)})`;
                      }}
                      contentStyle={{
                        backgroundColor: '#0F172A',
                        border: 'none',
                        borderRadius: '8px',
                        color: '#F8FAFC',
                        fontSize: '12px',
                      }}
                    />
                    <Bar dataKey="compras" name="Compras" fill="#C2410C" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="ventas" name="Ventas" fill="#047857" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="gastos" name="Gastos" fill="#64748B" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>
        </>
      ) : tab === 'perfiles' ? (
        <AccessProfilesManager />
      ) : (
        /* Dedicated Company Profile & Logo Section (Admin only) */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Form */}
          <form
            onSubmit={handleSaveConfig}
            className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-5"
          >
            <div>
              <h2 className="font-display text-2xl font-bold text-slate-900">
                Datos de la empresa y logo
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Esta información aparece en el encabezado de tus recibos térmicos (58mm, 80mm y 110mm), PDF y barra lateral.
              </p>
            </div>

            {/* Logo Uploader */}
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex flex-col sm:flex-row sm:items-center gap-4">
              <div className="w-24 h-24 rounded-xl bg-white border border-slate-300 flex items-center justify-center overflow-hidden shrink-0">
                {companyLogo ? (
                  <img
                    src={companyLogo}
                    alt="Logo de la empresa"
                    className="w-full h-full object-contain p-1.5"
                  />
                ) : (
                  <Building2 className="w-9 h-9 text-slate-300" />
                )}
              </div>

              <div className="flex-1 space-y-2">
                <div className="text-sm font-semibold text-slate-900">Logo comercial</div>
                <p className="text-xs text-slate-500">
                  Sube tu logo en PNG, JPG, WebP o SVG. Se ajusta automáticamente para imprimirse nítido en papel térmico.
                </p>
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleLogoChange}
                    className="hidden"
                  />
                  <button
                    type="button"
                    disabled={processingLogo}
                    onClick={() => fileInputRef.current?.click()}
                    className="min-h-[42px] inline-flex items-center gap-2 rounded-lg bg-[#0F172A] px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
                  >
                    <ImagePlus className="w-4 h-4" />
                    <span>{processingLogo ? 'Procesando...' : companyLogo ? 'Cambiar logo' : 'Cargar logo'}</span>
                  </button>
                  {companyLogo && (
                    <button
                      type="button"
                      onClick={() => saveCompanyLogo(null)}
                      className="min-h-[42px] inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-white px-3.5 py-2 text-xs font-semibold text-red-700 hover:bg-red-50"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Quitar</span>
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Fields */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="block sm:col-span-2">
                <span className="text-xs font-semibold text-slate-700">Nombre comercial / Razón social *</span>
                <input
                  type="text"
                  required
                  maxLength={LIMITS.businessName}
                  value={bizName}
                  onChange={(e) => setBizName(e.target.value)}
                  placeholder="Ej: Recicladora Central C.A."
                  className="mt-1 w-full min-h-[44px] rounded-lg border border-slate-300 px-3 text-sm"
                />
              </label>
              <label className="block">
                <span className="text-xs font-semibold text-slate-700">RIF / Documento fiscal</span>
                <input
                  type="text"
                  maxLength={LIMITS.rif}
                  value={rif}
                  onChange={(e) => setRif(e.target.value)}
                  placeholder="J-12345678-9"
                  className="mt-1 w-full min-h-[44px] rounded-lg border border-slate-300 px-3 font-mono text-sm"
                />
              </label>
              <label className="block">
                <span className="text-xs font-semibold text-slate-700">Teléfono / WhatsApp</span>
                <input
                  type="tel"
                  maxLength={LIMITS.phone}
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="0414-0000000"
                  className="mt-1 w-full min-h-[44px] rounded-lg border border-slate-300 px-3 font-mono text-sm"
                />
              </label>
              <label className="block sm:col-span-2">
                <span className="text-xs font-semibold text-slate-700">Dirección del patio (para recibos)</span>
                <input
                  type="text"
                  maxLength={LIMITS.address}
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="Av. Industrial, Galpón 4, Ciudad"
                  className="mt-1 w-full min-h-[44px] rounded-lg border border-slate-300 px-3 text-sm"
                />
              </label>
              <div className="sm:col-span-2 grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                <label className="block">
                  <span className="text-xs font-semibold text-slate-700">Dólar — USD (Bs / $) *</span>
                  <input
                    type="text"
                    inputMode="decimal"
                    required
                    value={rateInput}
                    onChange={(e) => setRateInput(e.target.value)}
                    placeholder="Ej: 90.00"
                    className="mt-1 w-full min-h-[44px] rounded-lg border border-slate-300 px-3 font-mono font-bold text-sm"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-semibold text-slate-700">Euro — EUR (Bs / €)</span>
                  <input
                    type="text"
                    inputMode="decimal"
                    value={eurRateInput}
                    onChange={(e) => setEurRateInput(e.target.value)}
                    placeholder="Opcional"
                    className="mt-1 w-full min-h-[44px] rounded-lg border border-slate-300 px-3 font-mono font-bold text-sm"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-semibold text-slate-700">USDT (Bs / USDT)</span>
                  <input
                    type="text"
                    inputMode="decimal"
                    value={usdtRateInput}
                    onChange={(e) => setUsdtRateInput(e.target.value)}
                    placeholder="Opcional"
                    className="mt-1 w-full min-h-[44px] rounded-lg border border-slate-300 px-3 font-mono font-bold text-sm"
                  />
                </label>
              </div>
            </div>

            <button
              type="submit"
              disabled={savingConfig}
              className="w-full sm:w-auto min-h-[48px] inline-flex items-center justify-center gap-2 rounded-lg bg-[#C2410C] px-6 py-2.5 text-sm font-bold text-white hover:bg-orange-800 disabled:opacity-60"
            >
              <Save className="w-4 h-4" />
              <span>{savingConfig ? 'Guardando...' : 'Guardar datos de la empresa'}</span>
            </button>
          </form>

          {/* Live Receipt Header Preview + Local Backup */}
          <aside className="lg:col-span-5 space-y-5">
            <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
              <h3 className="font-display text-xl font-bold text-slate-900">
                Vista previa en recibo térmico
              </h3>
              <div className="mx-auto max-w-[320px] bg-white border border-dashed border-slate-400 p-5 text-center text-slate-900">
                {companyLogo && (
                  <img
                    src={companyLogo}
                    alt="Vista previa logo"
                    className="w-16 h-16 mx-auto mb-2 object-contain grayscale contrast-125"
                  />
                )}
                <div className="font-display text-3xl font-bold tracking-tight leading-tight">
                  {bizName.trim() || 'ChatarraApp'}
                </div>
                {rif.trim() && (
                  <div className="text-[11px] font-mono text-slate-700 mt-1">RIF/Doc: {rif.trim()}</div>
                )}
                {address.trim() && (
                  <div className="text-[11px] text-slate-700">{address.trim()}</div>
                )}
                {phone.trim() && (
                  <div className="text-[11px] text-slate-700">Tel: {phone.trim()}</div>
                )}
                <div className="mt-3 pt-2.5 border-t border-dashed border-slate-300 text-[11px] font-mono text-slate-600 space-y-0.5">
                  <div>
                    USD: Bs {(parseFloat(rateInput.replace(',', '.')) || rate).toFixed(2)} / $
                  </div>
                  {(parseFloat(eurRateInput.replace(',', '.')) > 0 ||
                    parseFloat(usdtRateInput.replace(',', '.')) > 0) && (
                    <div className="text-[10px] text-slate-500">
                      {parseFloat(eurRateInput.replace(',', '.')) > 0 &&
                        `EUR: Bs ${parseFloat(eurRateInput.replace(',', '.')).toFixed(2)}`}
                      {parseFloat(eurRateInput.replace(',', '.')) > 0 &&
                        parseFloat(usdtRateInput.replace(',', '.')) > 0 &&
                        ' · '}
                      {parseFloat(usdtRateInput.replace(',', '.')) > 0 &&
                        `USDT: Bs ${parseFloat(usdtRateInput.replace(',', '.')).toFixed(2)}`}
                    </div>
                  )}
                </div>
              </div>
              <p className="text-xs text-slate-500 text-center">
                El logo se imprime en blanco y negro de alto contraste en rollos de 58 mm, 80 mm y 110 mm.
              </p>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
              <div className="flex items-center gap-2 text-slate-900">
                <Printer className="w-4 h-4 text-[#C2410C] shrink-0" />
                <h3 className="font-display text-xl font-bold leading-none">
                  Configuración del ticket térmico
                </h3>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">
                Personaliza el ancho predeterminado (58, 80 o 110 mm), márgenes, copias, tamaño de letra, campos visibles y textos del ticket. También puedes cambiarlo al momento de imprimir.
              </p>
              <TicketConfigPanel
                config={ticketConfig}
                onChange={(patch) => {
                  setTicketConfig(updateTicketConfig(patch));
                  showToast('Configuración de ticket guardada.');
                }}
                onReset={() => {
                  setTicketConfig(resetTicketConfig());
                  showToast('Configuración de ticket restablecida.');
                }}
                mode="admin"
                compact
              />
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
              <h3 className="font-display text-xl font-bold text-slate-900">
                Respaldo local en este equipo
              </h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                Todos tus datos y configuraciones se guardan localmente en este equipo. Descarga un respaldo periódico para guardarlo en un pendrive o carpeta segura.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={handleExportBackup}
                  className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-lg bg-[#0F172A] px-3 py-2 text-xs font-bold text-white hover:bg-slate-800"
                >
                  <Download className="w-4 h-4" />
                  <span>Exportar respaldo</span>
                </button>
                <input
                  ref={backupInputRef}
                  type="file"
                  accept="application/json,.json"
                  className="hidden"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    try {
                      const text = await file.text();
                      importLocalBackup(text);
                      showToast('Respaldo restaurado correctamente.');
                    } catch (err) {
                      showToast(
                        err instanceof Error ? err.message : 'Archivo de respaldo inválido.',
                        'error'
                      );
                    } finally {
                      if (backupInputRef.current) backupInputRef.current.value = '';
                    }
                  }}
                />
                <button
                  type="button"
                  onClick={() => backupInputRef.current?.click()}
                  className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-900 hover:bg-slate-50"
                >
                  <Upload className="w-4 h-4" />
                  <span>Restaurar archivo</span>
                </button>
              </div>
            </div>

            {isAdminProfile && (
              <div className="bg-red-50 border border-red-200 rounded-xl p-5 space-y-3">
                <div className="flex items-center gap-2 text-red-800">
                  <Lock className="w-4 h-4 shrink-0" />
                  <h3 className="font-display text-xl font-bold leading-none">
                    Reinicio de la base de datos
                  </h3>
                </div>
                <p className="text-xs text-red-800/90 leading-relaxed">
                  Exclusivo para el Administrador registrado. Borra boletas, inventario, contactos,
                  gastos y cierres diarios para iniciar desde cero. Se solicitará tu clave de Admin
                  y confirmación expresa.
                </p>
                <button
                  type="button"
                  onClick={() => setResetModalOpen(true)}
                  className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-lg bg-red-600 hover:bg-red-700 px-3 py-2 text-xs font-bold text-white transition-colors"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>Reiniciar base de datos</span>
                </button>
              </div>
            )}
          </aside>
        </div>
      )}

      {isAdminProfile && (
        <DatabaseResetModal
          open={resetModalOpen}
          adminName={activeAccessProfile?.name || 'Admin'}
          onClose={() => setResetModalOpen(false)}
          onBackupFirst={handleExportBackup}
          onConfirmReset={adminResetDatabase}
        />
      )}
    </div>
  );
};
