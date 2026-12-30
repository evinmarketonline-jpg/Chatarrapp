import React, { useMemo, useState } from 'react';
import {
  Calendar,
  CheckCircle2,
  ClipboardCheck,
  Eye,
  Printer,
  Trash2,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  formatBs,
  formatCurrencyValue,
  formatDateTime,
  formatKg,
} from '../lib/format';
import { CurrencySwitchBar } from './CurrencySwitchBar';
import type { RateFocusField } from './ExchangeRatesModal';
import {
  buildDailyClosureSnapshot,
  getDateKey,
  removeDailyClosure,
  saveDailyClosure,
} from '../lib/repository';
import {
  LIMITS,
  PAYMENT_METHOD_LABELS,
  type DailyClosure,
} from '../types/models';
import { DailyCloseTicketModal } from './DailyCloseTicketModal';

function formatDisplayDate(dateKey: string): string {
  const parts = dateKey.split('-');
  if (parts.length !== 3) return dateKey;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

export const DailyCloseView: React.FC<{ onRequestRate?: (focus: RateFocusField) => void }> = ({
  onRequestRate,
}) => {
  const {
    settings,
    transactions,
    expenses,
    closures,
    activeAccessProfile,
    isAdminProfile,
    balanceCurrency,
    setBalanceCurrency,
    currencyRates,
    showToast,
  } = useApp();

  const [selectedDate, setSelectedDate] = useState<string>(() => getDateKey(new Date()));
  const [countedBsInput, setCountedBsInput] = useState('');
  const [countedUsdInput, setCountedUsdInput] = useState('');
  const [notes, setNotes] = useState('');
  const [ticketClosure, setTicketClosure] = useState<DailyClosure | null>(null);

  const hasCounted = countedBsInput.trim() !== '' || countedUsdInput.trim() !== '';
  const parsedCountedBs = hasCounted ? Math.max(0, parseFloat(countedBsInput) || 0) : undefined;
  const parsedCountedUsd = hasCounted ? Math.max(0, parseFloat(countedUsdInput) || 0) : undefined;

  const liveSnapshot = useMemo(() => {
    return buildDailyClosureSnapshot({
      dateKey: selectedDate,
      settings,
      transactions,
      expenses,
      closedBy: activeAccessProfile?.name || 'Operador',
      isPartial: true,
      countedCashBs: parsedCountedBs,
      countedCashUsd: parsedCountedUsd,
      notes,
    });
  }, [
    selectedDate,
    settings,
    transactions,
    expenses,
    activeAccessProfile,
    parsedCountedBs,
    parsedCountedUsd,
    notes,
  ]);

  const existingClosureForDate = useMemo(
    () => closures.find((c) => c.dateKey === selectedDate) || null,
    [closures, selectedDate]
  );

  const handlePrintPartial = () => {
    setTicketClosure(liveSnapshot);
  };

  const handleConfirmClose = () => {
    try {
      const zDraft = buildDailyClosureSnapshot({
        dateKey: selectedDate,
        settings,
        transactions,
        expenses,
        closedBy: activeAccessProfile?.name || 'Operador',
        isPartial: false,
        countedCashBs: parsedCountedBs,
        countedCashUsd: parsedCountedUsd,
        notes,
      });
      const saved = saveDailyClosure(zDraft);
      setCountedBsInput('');
      setCountedUsdInput('');
      setNotes('');
      setTicketClosure(saved);
      showToast(`Cierre diario ${saved.closureNumber} registrado.`);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'No se pudo registrar el cierre diario.',
        'error'
      );
    }
  };

  const handleDeleteClosure = (closure: DailyClosure) => {
    if (!isAdminProfile) {
      showToast('Solo el perfil Admin puede eliminar un cierre registrado.', 'error');
      return;
    }
    removeDailyClosure(closure.id);
    showToast(`Cierre ${closure.closureNumber} eliminado.`);
  };

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-[#0F172A] text-white flex items-center justify-center shrink-0">
            <ClipboardCheck className="w-5 h-5" />
          </div>
          <div>
            <h2 className="font-display text-2xl font-bold text-slate-900 leading-none">
              Cierre Diario de Transacciones
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              Genera el reporte Z del día y envíalo directo a tu tickera de 80 mm o 110 mm.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <CurrencySwitchBar
            value={balanceCurrency}
            rates={currencyRates}
            onChange={(next) => setBalanceCurrency(next, true)}
            onMissingRate={(focus) => onRequestRate?.(focus)}
          />
          <label className="flex items-center gap-2 bg-slate-50 border border-slate-300 rounded-lg px-3 min-h-[44px] shrink-0">
            <Calendar className="w-4 h-4 text-slate-500" />
            <span className="text-xs font-semibold text-slate-700">Fecha:</span>
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value || getDateKey())}
              className="bg-transparent font-mono text-sm font-bold text-slate-900 focus:outline-none"
            />
          </label>
        </div>
      </div>

      {existingClosureForDate && (
        <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-900">
          <span>
            Ya existe el cierre <strong>{existingClosureForDate.closureNumber}</strong> para el{' '}
            <strong>{formatDisplayDate(selectedDate)}</strong> (emitido por{' '}
            {existingClosureForDate.closedBy}).
          </span>
          <button
            type="button"
            onClick={() => setTicketClosure(existingClosureForDate)}
            className="min-h-[34px] px-3 rounded-lg bg-amber-800 text-white font-semibold hover:bg-amber-900"
          >
            Reimprimir {existingClosureForDate.closureNumber}
          </button>
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs font-medium text-slate-500">
            Compras ({liveSnapshot.purchasesCount})
          </div>
          <div className="font-mono tabular-nums text-xl font-bold text-[#C2410C] mt-1">
            {formatCurrencyValue(liveSnapshot.purchasesBs, balanceCurrency, currencyRates)}
          </div>
          <div className="text-[11px] font-mono tabular-nums text-slate-500 mt-0.5">
            {balanceCurrency !== 'BS' ? `${formatBs(liveSnapshot.purchasesBs)} · ` : ''}
            {formatKg(liveSnapshot.purchasesKg)}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs font-medium text-slate-500">
            Ventas ({liveSnapshot.salesCount})
          </div>
          <div className="font-mono tabular-nums text-xl font-bold text-emerald-700 mt-1">
            {formatCurrencyValue(liveSnapshot.salesBs, balanceCurrency, currencyRates)}
          </div>
          <div className="text-[11px] font-mono tabular-nums text-slate-500 mt-0.5">
            {balanceCurrency !== 'BS' ? `${formatBs(liveSnapshot.salesBs)} · ` : ''}
            {formatKg(liveSnapshot.salesKg)}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs font-medium text-slate-500">
            Gastos ({liveSnapshot.expensesCount})
          </div>
          <div className="font-mono tabular-nums text-xl font-bold text-slate-900 mt-1">
            {formatCurrencyValue(liveSnapshot.expensesBs, balanceCurrency, currencyRates)}
          </div>
          {balanceCurrency !== 'BS' && (
            <div className="text-[11px] font-mono tabular-nums text-slate-500 mt-0.5">
              {formatBs(liveSnapshot.expensesBs)}
            </div>
          )}
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs font-medium text-slate-500">Ganancia neta</div>
          <div
            className={`font-mono tabular-nums text-xl font-bold mt-1 ${
              liveSnapshot.netProfitBs >= 0 ? 'text-emerald-700' : 'text-red-700'
            }`}
          >
            {formatCurrencyValue(liveSnapshot.netProfitBs, balanceCurrency, currencyRates)}
          </div>
          {balanceCurrency !== 'BS' && (
            <div className="text-[11px] font-mono tabular-nums text-slate-500 mt-0.5">
              {formatBs(liveSnapshot.netProfitBs)}
            </div>
          )}
        </div>

        <div className="bg-[#0F172A] text-white rounded-xl p-4">
          <div className="text-xs font-medium text-slate-300">Efectivo esperado</div>
          <div className="font-mono tabular-nums text-xl font-bold text-orange-400 mt-1">
            {formatCurrencyValue(liveSnapshot.expectedDrawerBs, balanceCurrency, currencyRates)}
          </div>
          {balanceCurrency !== 'BS' && (
            <div className="text-[11px] font-mono tabular-nums text-slate-300 mt-0.5">
              {formatBs(liveSnapshot.expectedDrawerBs)}
            </div>
          )}
        </div>
      </div>

      {/* Breakdown + Action Panel */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left: Payment & Materials Breakdown */}
        <div className="lg:col-span-7 space-y-4">
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
            <h3 className="font-display text-xl font-bold text-slate-900">
              Desglose por método de pago
            </h3>
            {liveSnapshot.paymentBreakdown.length === 0 ? (
              <p className="text-xs text-slate-500 py-4 text-center border border-dashed border-slate-200 rounded-lg">
                No hay transacciones completadas en la fecha seleccionada.
              </p>
            ) : (
              <div className="divide-y divide-slate-100 text-sm">
                {liveSnapshot.paymentBreakdown.map((row) => (
                  <div key={row.method} className="py-2.5 flex items-center justify-between gap-3">
                    <div>
                      <div className="font-semibold text-slate-900">
                        {PAYMENT_METHOD_LABELS[row.method]}
                      </div>
                      <div className="text-xs text-slate-500 font-mono">
                        {row.count} {row.count === 1 ? 'boleta' : 'boletas'}
                      </div>
                    </div>
                    <div className="text-right font-mono tabular-nums text-xs space-y-0.5">
                      {row.purchasesBs > 0 && (
                        <div className="text-[#C2410C] font-semibold">
                          Comp: {formatBs(row.purchasesBs)}
                          {balanceCurrency !== 'BS'
                            ? ` (${formatCurrencyValue(row.purchasesBs, balanceCurrency, currencyRates)})`
                            : ''}
                        </div>
                      )}
                      {row.salesBs > 0 && (
                        <div className="text-emerald-700 font-semibold">
                          Vent: {formatBs(row.salesBs)}
                          {balanceCurrency !== 'BS'
                            ? ` (${formatCurrencyValue(row.salesBs, balanceCurrency, currencyRates)})`
                            : ''}
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
            <h3 className="font-display text-xl font-bold text-slate-900">
              Materiales movidos en el día
            </h3>
            {liveSnapshot.materialBreakdown.length === 0 ? (
              <p className="text-xs text-slate-500 py-4 text-center border border-dashed border-slate-200 rounded-lg">
                Sin pesajes registrados para esta fecha.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500">
                      <th className="py-2 pr-2">Material</th>
                      <th className="py-2 px-2 text-right">Comprado</th>
                      <th className="py-2 pl-2 text-right">Vendido</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
                    {liveSnapshot.materialBreakdown.map((m) => (
                      <tr key={m.materialName}>
                        <td className="py-2 pr-2 font-sans font-semibold text-slate-900">
                          {m.materialName}
                        </td>
                        <td className="py-2 px-2 text-right text-[#C2410C]">
                          {m.boughtKg > 0 ? (
                            <>
                              <div>{formatKg(m.boughtKg)}</div>
                              <div className="text-[11px] text-slate-500">
                                {formatBs(m.boughtBs)}
                                {balanceCurrency !== 'BS'
                                  ? ` · ${formatCurrencyValue(m.boughtBs, balanceCurrency, currencyRates)}`
                                  : ''}
                              </div>
                            </>
                          ) : (
                            '—'
                          )}
                        </td>
                        <td className="py-2 pl-2 text-right text-emerald-700">
                          {m.soldKg > 0 ? (
                            <>
                              <div>{formatKg(m.soldKg)}</div>
                              <div className="text-[11px] text-slate-500">
                                {formatBs(m.soldBs)}
                                {balanceCurrency !== 'BS'
                                  ? ` · ${formatCurrencyValue(m.soldBs, balanceCurrency, currencyRates)}`
                                  : ''}
                              </div>
                            </>
                          ) : (
                            '—'
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>

        {/* Right: Cash Count & Print Actions */}
        <aside className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div>
            <h3 className="font-display text-2xl font-bold text-slate-900">
              Arqueo y emisión de ticket
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Opcional: indica el efectivo físico contado en caja para calcular sobrante o faltante.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="text-xs font-semibold text-slate-700">Contado en Bs</span>
              <input
                type="number"
                inputMode="decimal"
                step="any"
                min="0"
                value={countedBsInput}
                onChange={(e) => setCountedBsInput(e.target.value)}
                placeholder="0.00"
                className="mt-1 w-full min-h-[44px] rounded-lg border border-slate-300 px-3 font-mono text-sm font-bold"
              />
            </label>
            <label className="block">
              <span className="text-xs font-semibold text-slate-700">Contado en USD ($)</span>
              <input
                type="number"
                inputMode="decimal"
                step="any"
                min="0"
                value={countedUsdInput}
                onChange={(e) => setCountedUsdInput(e.target.value)}
                placeholder="0.00"
                className="mt-1 w-full min-h-[44px] rounded-lg border border-slate-300 px-3 font-mono text-sm font-bold"
              />
            </label>
          </div>

          {hasCounted && liveSnapshot.differenceBs !== undefined && (
            <div
              className={`p-3 rounded-lg border text-xs font-mono tabular-nums flex items-center justify-between ${
                liveSnapshot.differenceBs === 0
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  : liveSnapshot.differenceBs > 0
                  ? 'bg-blue-50 border-blue-200 text-blue-800'
                  : 'bg-red-50 border-red-200 text-red-800'
              }`}
            >
              <span className="font-sans font-semibold">
                {liveSnapshot.differenceBs === 0
                  ? 'Cuadre exacto'
                  : liveSnapshot.differenceBs > 0
                  ? 'Sobrante en caja'
                  : 'Faltante en caja'}
              </span>
              <span className="font-bold text-right">
                {formatBs(liveSnapshot.differenceBs)}
                {balanceCurrency !== 'BS' && (
                  <>
                    <br />
                    {formatCurrencyValue(liveSnapshot.differenceBs, balanceCurrency, currencyRates)}
                  </>
                )}
              </span>
            </div>
          )}

          <label className="block">
            <span className="text-xs font-semibold text-slate-700">Observaciones del cierre</span>
            <input
              type="text"
              maxLength={LIMITS.notes}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Ej: Turno completo, sin novedades"
              className="mt-1 w-full min-h-[44px] rounded-lg border border-slate-300 px-3 text-sm"
            />
          </label>

          <div className="space-y-2.5 pt-1">
            <button
              type="button"
              onClick={handleConfirmClose}
              className="w-full min-h-[50px] inline-flex items-center justify-center gap-2 rounded-lg bg-[#C2410C] px-4 py-3 text-sm font-bold text-white hover:bg-orange-800 transition-colors"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>Registrar cierre diario (Z) e imprimir</span>
            </button>

            <button
              type="button"
              onClick={handlePrintPartial}
              className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-900 hover:bg-slate-50 transition-colors"
            >
              <Printer className="w-4 h-4" />
              <span>Imprimir corte parcial (X) sin cerrar</span>
            </button>
          </div>
        </aside>
      </div>

      {/* History Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
          <h3 className="font-display text-xl font-bold text-slate-900">
            Historial de cierres diarios ({closures.length})
          </h3>
        </div>
        {closures.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            Aún no has registrado cierres diarios en este equipo.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4">Reporte Z</th>
                  <th className="py-3 px-4">Fecha cerrada</th>
                  <th className="py-3 px-4">Responsable</th>
                  <th className="py-3 px-4 text-right">Compras</th>
                  <th className="py-3 px-4 text-right">Ventas</th>
                  <th className="py-3 px-4 text-right">Ganancia Neta</th>
                  <th className="py-3 px-4 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {closures.map((c) => (
                  <tr key={c.id} className="hover:bg-slate-50">
                    <td className="py-3 px-4 whitespace-nowrap">
                      <div className="font-mono font-bold text-slate-900">{c.closureNumber}</div>
                      <div className="text-[11px] text-slate-500">{formatDateTime(c.createdAt)}</div>
                    </td>
                    <td className="py-3 px-4 font-mono text-xs font-semibold whitespace-nowrap">
                      {formatDisplayDate(c.dateKey)}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-700">{c.closedBy}</td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-xs whitespace-nowrap">
                      <div className="font-bold text-[#C2410C]">{formatBs(c.purchasesBs)}</div>
                      {balanceCurrency !== 'BS' && (
                        <div className="text-slate-500">
                          {formatCurrencyValue(c.purchasesBs, balanceCurrency, currencyRates)}
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-xs whitespace-nowrap">
                      <div className="font-bold text-emerald-700">{formatBs(c.salesBs)}</div>
                      {balanceCurrency !== 'BS' && (
                        <div className="text-slate-500">
                          {formatCurrencyValue(c.salesBs, balanceCurrency, currencyRates)}
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-xs whitespace-nowrap">
                      <div className="font-bold text-slate-900">{formatBs(c.netProfitBs)}</div>
                      {balanceCurrency !== 'BS' && (
                        <div className="text-slate-500">
                          {formatCurrencyValue(c.netProfitBs, balanceCurrency, currencyRates)}
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setTicketClosure(c)}
                          className="min-h-[36px] inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-900 hover:bg-slate-100"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>Imprimir</span>
                        </button>
                        {isAdminProfile && (
                          <button
                            type="button"
                            onClick={() => handleDeleteClosure(c)}
                            aria-label={`Eliminar ${c.closureNumber}`}
                            className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-lg border border-slate-200 text-slate-500 hover:text-red-700 hover:bg-red-50"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {ticketClosure && (
        <DailyCloseTicketModal
          closure={ticketClosure}
          settings={settings}
          onClose={() => setTicketClosure(null)}
        />
      )}
    </div>
  );
};
