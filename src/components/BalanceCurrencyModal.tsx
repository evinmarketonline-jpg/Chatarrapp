import React from 'react';
import { Banknote, Check, Coins, DollarSign, Euro, Pencil, X } from 'lucide-react';
import type { DisplayCurrency } from '../types/models';
import type { ExchangeRatesMap } from '../lib/format';
import type { RateFocusField } from './ExchangeRatesModal';

interface BalanceCurrencyModalProps {
  open: boolean;
  selected: DisplayCurrency;
  rates: ExchangeRatesMap;
  onSelect: (currency: DisplayCurrency) => void;
  onConfigureRate: (focus: RateFocusField) => void;
  onClose: () => void;
  isFirstPrompt?: boolean;
}

const CURRENCY_OPTIONS: Array<{
  code: DisplayCurrency;
  title: string;
  subtitle: string;
  badge?: string;
  accent: string;
  iconBg: string;
  iconColor: string;
  Icon: React.FC<{ className?: string }>;
}> = [
  {
    code: 'BS',
    title: 'Bolívar Venezolano (Bs)',
    subtitle: 'Moneda fija principal con 2 decimales exactos.',
    badge: 'Principal',
    accent: 'border-[#C2410C] bg-orange-50/70',
    iconBg: 'bg-orange-100 border-orange-200',
    iconColor: 'text-[#C2410C]',
    Icon: Banknote,
  },
  {
    code: 'USD',
    title: 'Dólar (USD)',
    subtitle: 'Expresar balances convertidos desde Bolívares.',
    badge: 'Secundaria',
    accent: 'border-emerald-600 bg-emerald-50/60',
    iconBg: 'bg-emerald-100 border-emerald-200',
    iconColor: 'text-emerald-700',
    Icon: DollarSign,
  },
  {
    code: 'EUR',
    title: 'Euro (EUR)',
    subtitle: 'Expresar balances convertidos desde Bolívares.',
    badge: 'Secundaria',
    accent: 'border-blue-600 bg-blue-50/60',
    iconBg: 'bg-blue-100 border-blue-200',
    iconColor: 'text-blue-700',
    Icon: Euro,
  },
  {
    code: 'USDT',
    title: 'USDT',
    subtitle: 'Expresar balances convertidos desde Bolívares.',
    badge: 'Secundaria',
    accent: 'border-teal-600 bg-teal-50/60',
    iconBg: 'bg-teal-100 border-teal-200',
    iconColor: 'text-teal-700',
    Icon: Coins,
  },
];

export const BalanceCurrencyModal: React.FC<BalanceCurrencyModalProps> = ({
  open,
  selected,
  rates,
  onSelect,
  onConfigureRate,
  onClose,
  isFirstPrompt = false,
}) => {
  if (!open) return null;

  const getRateText = (code: DisplayCurrency) => {
    if (code === 'BS') return 'Base fija (2 decimales)';
    if (code === 'USD') return `Tasa: Bs ${rates.usd.toFixed(2)} / $`;
    if (code === 'EUR') return rates.eur > 0 ? `Tasa: Bs ${rates.eur.toFixed(2)} / €` : 'Tasa sin ajustar';
    return rates.usdt > 0 ? `Tasa: Bs ${rates.usdt.toFixed(2)} / USDT` : 'Tasa sin ajustar';
  };

  const isMissingRate = (code: DisplayCurrency) =>
    (code === 'EUR' && rates.eur <= 0) || (code === 'USDT' && rates.usdt <= 0);

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="balance-currency-title"
    >
      <div className="w-full max-w-md bg-white text-slate-900 rounded-2xl border border-slate-200 shadow-2xl overflow-hidden">
        <div className="px-5 py-4 bg-[#0F172A] text-white flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <Banknote className="w-5 h-5 text-orange-400 shrink-0" />
            <h3
              id="balance-currency-title"
              className="font-display text-2xl font-bold leading-none truncate"
            >
              Moneda de balances
            </h3>
          </div>
          {!isFirstPrompt && (
            <button
              type="button"
              aria-label="Cerrar"
              onClick={onClose}
              className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-lg hover:bg-slate-800 shrink-0"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>

        <div className="p-5 space-y-4">
          <p className="text-xs text-slate-600 leading-relaxed">
            <strong>¿En qué moneda deseas expresar tus balances?</strong> El{' '}
            <strong>Bolívar Venezolano (Bs)</strong> se mantiene siempre como moneda fija principal
            con <strong>2 decimales exactos</strong>. Puedes cambiar esta vista cuando lo necesites.
          </p>

          <div className="space-y-2.5">
            {CURRENCY_OPTIONS.map((opt) => {
              const Icon = opt.Icon;
              const active = selected === opt.code;
              const missing = isMissingRate(opt.code);
              return (
                <div
                  key={opt.code}
                  className={`rounded-xl border-2 p-3 flex items-center justify-between gap-3 transition-colors ${
                    active
                      ? opt.accent
                      : 'border-slate-200 bg-white hover:border-slate-300'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      if (missing) {
                        onConfigureRate(opt.code === 'EUR' ? 'eur' : 'usdt');
                        return;
                      }
                      onSelect(opt.code);
                      onClose();
                    }}
                    className="flex-1 flex items-center gap-3 text-left min-w-0"
                  >
                    <div
                      className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${opt.iconBg}`}
                    >
                      <Icon className={`w-5 h-5 ${opt.iconColor}`} />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-bold text-slate-900 truncate">
                          {opt.title}
                        </span>
                        {opt.badge && (
                          <span
                            className={`text-[10px] font-bold px-1.5 py-0.5 rounded uppercase tracking-wide ${
                              opt.code === 'BS'
                                ? 'bg-orange-100 text-[#C2410C]'
                                : 'bg-slate-100 text-slate-600'
                            }`}
                          >
                            {opt.badge}
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] font-mono tabular-nums text-slate-600 mt-0.5">
                        {getRateText(opt.code)}
                      </div>
                    </div>
                  </button>

                  {missing ? (
                    <button
                      type="button"
                      onClick={() => onConfigureRate(opt.code === 'EUR' ? 'eur' : 'usdt')}
                      className="min-h-[36px] px-2.5 rounded-lg bg-slate-900 hover:bg-slate-700 text-[11px] font-bold text-white inline-flex items-center gap-1 shrink-0"
                    >
                      <Pencil className="w-3 h-3" />
                      <span>Fijar tasa</span>
                    </button>
                  ) : active ? (
                    <span className="w-7 h-7 rounded-full bg-[#0F172A] text-white flex items-center justify-center shrink-0">
                      <Check className="w-4 h-4" />
                    </span>
                  ) : null}
                </div>
              );
            })}
          </div>

          <div className="flex items-center justify-between gap-2 pt-1">
            <button
              type="button"
              onClick={() => onConfigureRate('usd')}
              className="text-xs font-semibold text-slate-600 hover:text-slate-900 underline underline-offset-2"
            >
              Ajustar tasas USD / EUR / USDT
            </button>
            <button
              type="button"
              onClick={() => {
                onSelect(selected);
                onClose();
              }}
              className="min-h-[42px] px-5 rounded-xl bg-[#C2410C] hover:bg-orange-800 text-xs font-bold text-white"
            >
              {isFirstPrompt ? 'Continuar en ' + (selected === 'BS' ? 'Bs' : selected) : 'Listo'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
