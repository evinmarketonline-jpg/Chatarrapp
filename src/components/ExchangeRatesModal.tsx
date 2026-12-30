import React, { useEffect, useState } from 'react';
import { Coins, DollarSign, Euro, X } from 'lucide-react';
import { formatDateTime } from '../lib/format';
import type { DateLike } from '../types/models';

export type RateFocusField = 'usd' | 'eur' | 'usdt';

export interface ExchangeRatesUpdate {
  exchangeRateBsPerUsd: number;
  exchangeRateBsPerEur: number;
  exchangeRateBsPerUsdt: number;
}

interface ExchangeRatesModalProps {
  open: boolean;
  usdRate: number;
  eurRate: number;
  usdtRate: number;
  updatedAt?: DateLike;
  initialFocus?: RateFocusField;
  onClose: () => void;
  onSave: (rates: ExchangeRatesUpdate) => Promise<void>;
}

function parseOptionalRate(raw: string): number | null {
  const cleaned = raw.trim().replace(',', '.');
  if (!cleaned) return 0;
  const parsed = parseFloat(cleaned);
  if (!Number.isFinite(parsed) || parsed < 0 || parsed > 1000000) return null;
  return parsed;
}

export const ExchangeRatesModal: React.FC<ExchangeRatesModalProps> = ({
  open,
  usdRate,
  eurRate,
  usdtRate,
  updatedAt,
  initialFocus = 'usd',
  onClose,
  onSave,
}) => {
  const [usdDraft, setUsdDraft] = useState('');
  const [eurDraft, setEurDraft] = useState('');
  const [usdtDraft, setUsdtDraft] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setUsdDraft(String(usdRate));
    setEurDraft(eurRate > 0 ? String(eurRate) : '');
    setUsdtDraft(usdtRate > 0 ? String(usdtRate) : '');
    setError('');
  }, [open, usdRate, eurRate, usdtRate]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsedUsd = parseFloat(usdDraft.trim().replace(',', '.'));
    if (!Number.isFinite(parsedUsd) || parsedUsd <= 0 || parsedUsd > 1000000) {
      setError('Ingresa un precio válido mayor a 0 para el Dólar (USD).');
      return;
    }

    const parsedEur = parseOptionalRate(eurDraft);
    if (parsedEur === null) {
      setError('Ingresa un valor válido (0 o mayor) para el Euro (EUR).');
      return;
    }

    const parsedUsdt = parseOptionalRate(usdtDraft);
    if (parsedUsdt === null) {
      setError('Ingresa un valor válido (0 o mayor) para el USDT.');
      return;
    }

    setSaving(true);
    setError('');
    try {
      await onSave({
        exchangeRateBsPerUsd: parsedUsd,
        exchangeRateBsPerEur: parsedEur,
        exchangeRateBsPerUsdt: parsedUsdt,
      });
      onClose();
    } catch {
      setError('No se pudieron guardar las tasas de cambio.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="exchange-rates-modal-title"
    >
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-sm bg-white text-slate-900 rounded-2xl border border-slate-200 shadow-2xl overflow-hidden"
      >
        <div className="px-5 py-4 bg-[#0F172A] text-white flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <DollarSign className="w-5 h-5 text-emerald-400 shrink-0" />
            <h3
              id="exchange-rates-modal-title"
              className="font-display text-2xl font-bold leading-none truncate"
            >
              Tasas del día
            </h3>
          </div>
          <button
            type="button"
            aria-label="Cerrar"
            onClick={onClose}
            className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-lg hover:bg-slate-800 shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <p className="text-xs text-slate-600 leading-relaxed">
            Estos valores se mantienen fijos en este equipo hasta que hagas un nuevo ajuste.
            {updatedAt && (
              <span className="block text-[11px] text-slate-500 mt-1">
                Último ajuste: {formatDateTime(updatedAt)}
              </span>
            )}
          </p>

          <label className="block">
            <span className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
              <DollarSign className="w-3.5 h-3.5 text-emerald-600" />
              <span>Dólar — USD (Bs / $) *</span>
            </span>
            <input
              type="text"
              inputMode="decimal"
              required
              autoFocus={initialFocus === 'usd'}
              value={usdDraft}
              onChange={(e) => {
                setError('');
                setUsdDraft(e.target.value);
              }}
              placeholder="Ej: 90.00"
              className="mt-1 w-full min-h-[48px] rounded-xl border border-slate-300 px-3 font-mono tabular-nums text-xl font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
            />
          </label>

          <label className="block">
            <span className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
              <Euro className="w-3.5 h-3.5 text-blue-600" />
              <span>Euro — EUR (Bs / €)</span>
            </span>
            <input
              type="text"
              inputMode="decimal"
              autoFocus={initialFocus === 'eur'}
              value={eurDraft}
              onChange={(e) => {
                setError('');
                setEurDraft(e.target.value);
              }}
              placeholder="Opcional · Ej: 98.50"
              className="mt-1 w-full min-h-[48px] rounded-xl border border-slate-300 px-3 font-mono tabular-nums text-xl font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </label>

          <label className="block">
            <span className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
              <Coins className="w-3.5 h-3.5 text-teal-600" />
              <span>USDT (Bs / USDT)</span>
            </span>
            <input
              type="text"
              inputMode="decimal"
              autoFocus={initialFocus === 'usdt'}
              value={usdtDraft}
              onChange={(e) => {
                setError('');
                setUsdtDraft(e.target.value);
              }}
              placeholder="Opcional · Ej: 92.00"
              className="mt-1 w-full min-h-[48px] rounded-xl border border-slate-300 px-3 font-mono tabular-nums text-xl font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </label>

          {error && (
            <div className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-xs font-semibold text-red-700 text-center">
              {error}
            </div>
          )}

          <div className="grid grid-cols-2 gap-2.5 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[46px] rounded-xl border border-slate-300 text-sm font-semibold text-slate-700 hover:bg-slate-100"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="min-h-[46px] rounded-xl bg-emerald-600 text-sm font-bold text-white hover:bg-emerald-700 disabled:opacity-60"
            >
              {saving ? 'Guardando...' : 'Guardar tasas'}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
};
