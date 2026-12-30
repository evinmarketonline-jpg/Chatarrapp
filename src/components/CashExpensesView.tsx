import React, { useMemo, useState } from 'react';
import { ArrowDownRight, ArrowUpRight, Plus, Trash2, Wallet } from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  formatBs,
  formatCurrencyValue,
  formatDateTime,
  formatUsd,
  round2,
  toDateObj,
} from '../lib/format';
import { CurrencySwitchBar } from './CurrencySwitchBar';
import type { RateFocusField } from './ExchangeRatesModal';
import { createExpense, removeExpense } from '../lib/repository';
import {
  EXPENSE_CATEGORIES,
  LIMITS,
  type CurrencyCode,
  type ExpenseCategory,
  type ExpenseFlowType,
} from '../types/models';

export const CashExpensesView: React.FC<{ onRequestRate?: (focus: RateFocusField) => void }> = ({
  onRequestRate,
}) => {
  const {
    user,
    settings,
    transactions,
    expenses,
    saveSettings,
    balanceCurrency,
    setBalanceCurrency,
    currencyRates,
    showToast,
  } = useApp();
  const rate = settings?.exchangeRateBsPerUsd || 90;

  const [flowType, setFlowType] = useState<ExpenseFlowType>('gasto');
  const [category, setCategory] = useState<ExpenseCategory>('Combustible');
  const [description, setDescription] = useState('');
  const [currencyPaid, setCurrencyPaid] = useState<CurrencyCode>('BS');
  const [amount, setAmount] = useState('');
  const [saving, setSaving] = useState(false);

  const [openUsdInput, setOpenUsdInput] = useState('');
  const [openBsInput, setOpenBsInput] = useState('');
  const [savingOpening, setSavingOpening] = useState(false);

  const cashSummary = useMemo(() => {
    const startOfDay = new Date();
    startOfDay.setHours(0, 0, 0, 0);

    let todayExpensesBs = 0;
    let todayInflowsBs = 0;
    let totalExpensesBs = 0;
    let totalInflowsBs = 0;
    let totalPurchasesCashBs = 0;
    let totalSalesCashBs = 0;

    for (const e of expenses) {
      const d = toDateObj(e.createdAt);
      const isToday = d >= startOfDay;
      const eBs =
        Number.isFinite(e.amountBs) && e.amountBs >= 0
          ? e.amountBs
          : e.amountUsd * (e.exchangeRate || rate);
      if (e.flowType === 'gasto') {
        totalExpensesBs += eBs;
        if (isToday) todayExpensesBs += eBs;
      } else {
        totalInflowsBs += eBs;
        if (isToday) todayInflowsBs += eBs;
      }
    }

    for (const tx of transactions) {
      if (tx.status !== 'completada') continue;
      const txBs =
        Number.isFinite(tx.totalBs) && tx.totalBs >= 0
          ? tx.totalBs
          : tx.totalUsd * (tx.exchangeRate || rate);
      if (tx.type === 'compra') {
        totalPurchasesCashBs += txBs;
      } else {
        totalSalesCashBs += txBs;
      }
    }

    const openingBs = (settings?.cashOpeningBs || 0) + (settings?.cashOpeningUsd || 0) * rate;
    const availableBs = round2(
      openingBs + totalInflowsBs + totalSalesCashBs - totalPurchasesCashBs - totalExpensesBs
    );

    return {
      todayExpensesBs: round2(todayExpensesBs),
      todayInflowsBs: round2(todayInflowsBs),
      availableBs,
      availableUsd: rate > 0 ? round2(availableBs / rate) : 0,
      totalPurchasesCashBs: round2(totalPurchasesCashBs),
      totalExpensesBs: round2(totalExpensesBs),
    };
  }, [expenses, transactions, settings, rate]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    const num = parseFloat(amount);
    if (!Number.isFinite(num) || num <= 0) {
      showToast('Ingresa un monto mayor a 0.', 'error');
      return;
    }
    setSaving(true);
    try {
      await createExpense(user.uid, {
        category,
        description: description.trim() || category,
        flowType,
        currencyPaid,
        amount: num,
        exchangeRate: rate,
      });
      setDescription('');
      setAmount('');
      showToast(flowType === 'gasto' ? 'Gasto registrado.' : 'Ingreso de caja registrado.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveOpening = async () => {
    if (!settings) return;
    setSavingOpening(true);
    try {
      await saveSettings({
        cashOpeningUsd: openUsdInput !== '' ? parseFloat(openUsdInput) || 0 : settings.cashOpeningUsd,
        cashOpeningBs: openBsInput !== '' ? parseFloat(openBsInput) || 0 : settings.cashOpeningBs,
      });
      setOpenUsdInput('');
      setOpenBsInput('');
    } finally {
      setSavingOpening(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Balance Currency Switch */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-medium text-slate-600">
          Base principal fija en <strong>Bolívares (Bs)</strong> con 2 decimales exactos.
        </span>
        <CurrencySwitchBar
          value={balanceCurrency}
          rates={currencyRates}
          onChange={(next) => setBalanceCurrency(next, true)}
          onMissingRate={(focus) => onRequestRate?.(focus)}
        />
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-[#0F172A] text-white rounded-xl p-5">
          <div className="flex items-center gap-2 text-xs text-slate-300">
            <Wallet className="w-4 h-4 text-orange-400" />
            <span>Efectivo estimado en caja</span>
          </div>
          <div className="font-mono tabular-nums text-2xl sm:text-3xl font-bold mt-2 text-white">
            {formatCurrencyValue(cashSummary.availableBs, balanceCurrency, currencyRates)}
          </div>
          {balanceCurrency !== 'BS' && (
            <div className="font-mono tabular-nums text-xs text-orange-300 mt-1">
              {formatBs(cashSummary.availableBs)}
            </div>
          )}
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs text-slate-500 font-medium">Gastos operativos (hoy)</div>
          <div className="font-mono tabular-nums text-2xl sm:text-3xl font-bold text-red-700 mt-2">
            {formatCurrencyValue(cashSummary.todayExpensesBs, balanceCurrency, currencyRates)}
          </div>
          {balanceCurrency !== 'BS' && (
            <div className="font-mono tabular-nums text-xs text-slate-600 mt-1">
              {formatBs(cashSummary.todayExpensesBs)}
            </div>
          )}
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs text-slate-500 font-medium">Reposiciones de caja (hoy)</div>
          <div className="font-mono tabular-nums text-2xl sm:text-3xl font-bold text-emerald-700 mt-2">
            {formatCurrencyValue(cashSummary.todayInflowsBs, balanceCurrency, currencyRates)}
          </div>
          {balanceCurrency !== 'BS' && (
            <div className="font-mono tabular-nums text-xs text-slate-600 mt-1">
              {formatBs(cashSummary.todayInflowsBs)}
            </div>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Form */}
        <div className="lg:col-span-5 space-y-4">
          <form onSubmit={handleAdd} className="bg-white border border-slate-200 rounded-xl p-5 space-y-3.5">
            <h2 className="font-display text-2xl font-bold text-slate-900">Registrar movimiento</h2>

            <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg">
              <button
                type="button"
                onClick={() => setFlowType('gasto')}
                className={`min-h-[40px] rounded-md text-xs font-semibold transition-colors ${
                  flowType === 'gasto' ? 'bg-white text-red-700 shadow-sm' : 'text-slate-600'
                }`}
              >
                Gasto operativo
              </button>
              <button
                type="button"
                onClick={() => {
                  setFlowType('ingreso_caja');
                  setCategory('Caja chica');
                }}
                className={`min-h-[40px] rounded-md text-xs font-semibold transition-colors ${
                  flowType === 'ingreso_caja' ? 'bg-white text-emerald-700 shadow-sm' : 'text-slate-600'
                }`}
              >
                Ingreso a caja
              </button>
            </div>

            <label className="block">
              <span className="text-xs font-semibold text-slate-700">Categoría</span>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as ExpenseCategory)}
                className="mt-1 w-full min-h-[44px] rounded-lg border border-slate-300 bg-white px-3 text-sm"
              >
                {EXPENSE_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </label>

            <label className="block">
              <span className="text-xs font-semibold text-slate-700">Descripción</span>
              <input
                type="text"
                required
                maxLength={LIMITS.expenseDesc}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Ej: 40L de gasoil camión, 100 sacos..."
                className="mt-1 w-full min-h-[44px] rounded-lg border border-slate-300 px-3 text-sm"
              />
            </label>

            <div className="grid grid-cols-2 gap-3">
              <label className="block">
                <span className="text-xs font-semibold text-slate-700">Moneda pagada</span>
                <select
                  value={currencyPaid}
                  onChange={(e) => setCurrencyPaid(e.target.value as CurrencyCode)}
                  className="mt-1 w-full min-h-[44px] rounded-lg border border-slate-300 bg-white px-3 text-sm"
                >
                  <option value="BS">Bolívares (Bs) — Principal</option>
                  <option value="USD">Dólares ($)</option>
                </select>
              </label>
              <label className="block">
                <span className="text-xs font-semibold text-slate-700">
                  Monto ({currencyPaid === 'USD' ? '$' : 'Bs'})
                </span>
                <input
                  type="number"
                  step="any"
                  min="0.01"
                  required
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="0.00"
                  className="mt-1 w-full min-h-[44px] rounded-lg border border-slate-300 px-3 font-mono text-sm font-bold"
                />
              </label>
            </div>

            <button
              type="submit"
              disabled={saving}
              className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 rounded-lg bg-[#C2410C] text-sm font-bold text-white hover:bg-orange-800 disabled:opacity-60"
            >
              <Plus className="w-4 h-4" />
              <span>{saving ? 'Guardando...' : 'Guardar movimiento'}</span>
            </button>
          </form>

          {/* Opening balance */}
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
            <h3 className="font-semibold text-sm text-slate-900">Fondo inicial de caja chica</h3>
            <div className="grid grid-cols-2 gap-3">
              <label className="block">
                <span className="text-xs font-semibold text-slate-700">Inicial Bs (Principal)</span>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={openBsInput}
                  onChange={(e) => setOpenBsInput(e.target.value)}
                  placeholder={Number(settings?.cashOpeningBs || 0).toFixed(2)}
                  className="mt-1 w-full min-h-[42px] rounded-lg border border-slate-300 px-3 font-mono text-sm font-bold text-slate-900"
                />
              </label>
              <label className="block">
                <span className="text-xs text-slate-600">Inicial USD (opcional)</span>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={openUsdInput}
                  onChange={(e) => setOpenUsdInput(e.target.value)}
                  placeholder={Number(settings?.cashOpeningUsd || 0).toFixed(2)}
                  className="mt-1 w-full min-h-[42px] rounded-lg border border-slate-300 px-3 font-mono text-sm"
                />
              </label>
            </div>
            <button
              type="button"
              disabled={savingOpening}
              onClick={handleSaveOpening}
              className="w-full min-h-[42px] rounded-lg border border-slate-300 text-xs font-semibold text-slate-900 hover:bg-slate-50"
            >
              {savingOpening ? 'Guardando...' : 'Actualizar fondo inicial'}
            </button>
          </div>
        </div>

        {/* History */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50">
            <h2 className="font-display text-xl font-bold text-slate-900">Movimientos recientes</h2>
          </div>
          {expenses.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500">
              Aún no has registrado gastos operativos ni ingresos de caja.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {expenses.map((exp) => {
                const isExpense = exp.flowType === 'gasto';
                return (
                  <div key={exp.id} className="px-5 py-3.5 flex items-center justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0">
                      <div
                        className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                          isExpense ? 'bg-red-50 text-red-700' : 'bg-emerald-50 text-emerald-700'
                        }`}
                      >
                        {isExpense ? (
                          <ArrowDownRight className="w-4 h-4" />
                        ) : (
                          <ArrowUpRight className="w-4 h-4" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-slate-900 truncate">
                          {exp.description}
                        </div>
                        <div className="text-xs text-slate-500">
                          {exp.category} · {formatDateTime(exp.createdAt)}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <div className="text-right font-mono tabular-nums">
                        <div
                          className={`text-sm font-bold ${
                            isExpense ? 'text-red-700' : 'text-emerald-700'
                          }`}
                        >
                          {isExpense ? '-' : '+'}
                          {formatBs(exp.amountBs)}
                        </div>
                        {(balanceCurrency !== 'BS' || exp.currencyPaid === 'USD') && (
                          <div className="text-[11px] text-slate-500">
                            {balanceCurrency !== 'BS'
                              ? formatCurrencyValue(exp.amountBs, balanceCurrency, currencyRates)
                              : `Pagado: ${formatUsd(exp.amountUsd)}`}
                          </div>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={async () => {
                          await removeExpense(exp.id);
                          showToast('Movimiento eliminado.');
                        }}
                        aria-label="Eliminar movimiento"
                        className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-lg text-slate-400 hover:text-red-700 hover:bg-red-50"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
