import React from 'react';
import type { DisplayCurrency } from '../types/models';
import { getRateForCurrency, type ExchangeRatesMap } from '../lib/format';

interface CurrencySwitchBarProps {
  value: DisplayCurrency;
  rates: ExchangeRatesMap;
  onChange: (next: DisplayCurrency) => void;
  onMissingRate?: (code: 'eur' | 'usdt') => void;
  label?: string;
}

const ITEMS: Array<{ code: DisplayCurrency; label: string; activeClass: string }> = [
  { code: 'BS', label: 'Bs', activeClass: 'bg-[#C2410C] text-white shadow-sm' },
  { code: 'USD', label: 'USD', activeClass: 'bg-emerald-700 text-white shadow-sm' },
  { code: 'EUR', label: 'EUR', activeClass: 'bg-blue-700 text-white shadow-sm' },
  { code: 'USDT', label: 'USDT', activeClass: 'bg-teal-700 text-white shadow-sm' },
];

export const CurrencySwitchBar: React.FC<CurrencySwitchBarProps> = ({
  value,
  rates,
  onChange,
  onMissingRate,
  label = 'Balances:',
}) => {
  return (
    <div className="inline-flex items-center gap-1 p-1 bg-slate-200/80 rounded-lg max-w-full overflow-x-auto">
      {label && (
        <span className="hidden sm:inline text-[11px] font-semibold text-slate-600 pl-2 pr-1 whitespace-nowrap">
          {label}
        </span>
      )}
      {ITEMS.map((item) => {
        const active = value === item.code;
        const missing = item.code !== 'BS' && getRateForCurrency(item.code, rates) <= 0;
        return (
          <button
            key={item.code}
            type="button"
            onClick={() => {
              if (missing) {
                onMissingRate?.(item.code === 'EUR' ? 'eur' : 'usdt');
                return;
              }
              onChange(item.code);
            }}
            title={
              missing
                ? `Configurar tasa de ${item.label}`
                : item.code === 'BS'
                ? 'Bolívares (moneda fija principal)'
                : `Expresar balances en ${item.label}`
            }
            className={`min-h-[34px] px-2.5 py-1 rounded-md text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
              active
                ? item.activeClass
                : missing
                ? 'text-slate-400 hover:text-slate-700 hover:bg-white/60'
                : 'text-slate-700 hover:bg-white'
            }`}
          >
            {item.label}
            {item.code === 'BS' && !active ? ' ★' : ''}
          </button>
        );
      })}
    </div>
  );
};
