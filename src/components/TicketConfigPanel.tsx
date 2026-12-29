import React from 'react';
import { RotateCcw } from 'lucide-react';
import {
  THERMAL_WIDTHS,
  type TicketConfig,
  type TicketDividerStyle,
  type TicketFontScale,
  type TicketHeaderAlign,
  type TicketLogoSize,
} from '../lib/ticketConfig';

interface TicketConfigPanelProps {
  config: TicketConfig;
  onChange: (patch: Partial<TicketConfig>) => void;
  onReset: () => void;
  mode?: 'receipt' | 'closure' | 'admin';
  compact?: boolean;
}

const TOGGLE_ITEMS: Array<{
  key: keyof Pick<
    TicketConfig,
    | 'showLogo'
    | 'showRif'
    | 'showAddress'
    | 'showPhone'
    | 'showDateTime'
    | 'showContactDocument'
    | 'showContactPhone'
    | 'showExchangeRate'
    | 'showGrossTareDetail'
    | 'showUnitPriceUsd'
    | 'showPaymentMethod'
    | 'showNotes'
    | 'showSignatureLine'
    | 'showFooterCredit'
    | 'highContrast'
  >;
  label: string;
  scope: 'both' | 'receipt';
}> = [
  { key: 'showLogo', label: 'Logo', scope: 'both' },
  { key: 'showRif', label: 'RIF / Doc', scope: 'both' },
  { key: 'showAddress', label: 'Dirección', scope: 'both' },
  { key: 'showPhone', label: 'Tel. empresa', scope: 'both' },
  { key: 'showDateTime', label: 'Fecha / hora', scope: 'both' },
  { key: 'showExchangeRate', label: 'Tasa del día', scope: 'both' },
  { key: 'showContactDocument', label: 'Doc. cliente', scope: 'receipt' },
  { key: 'showContactPhone', label: 'Tel. cliente', scope: 'receipt' },
  { key: 'showGrossTareDetail', label: 'Bruto / Tara', scope: 'receipt' },
  { key: 'showUnitPriceUsd', label: 'Equiv. USD ($)', scope: 'both' },
  { key: 'showPaymentMethod', label: 'Método pago', scope: 'both' },
  { key: 'showNotes', label: 'Notas', scope: 'both' },
  { key: 'showSignatureLine', label: 'Línea de firma', scope: 'both' },
  { key: 'showFooterCredit', label: 'Pie ChatarraApp', scope: 'both' },
  { key: 'highContrast', label: 'Alto contraste B/N', scope: 'both' },
];

export const TicketConfigPanel: React.FC<TicketConfigPanelProps> = ({
  config,
  onChange,
  onReset,
  mode = 'admin',
  compact = false,
}) => {
  const visibleToggles =
    mode === 'closure' ? TOGGLE_ITEMS.filter((t) => t.scope === 'both') : TOGGLE_ITEMS;

  return (
    <div className={compact ? 'space-y-3 text-xs' : 'space-y-4 text-xs'}>
      {/* Paper Width */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <span className="font-bold text-slate-800">Ancho de papel térmico</span>
          <button
            type="button"
            onClick={onReset}
            className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 hover:text-[#C2410C] transition-colors"
          >
            <RotateCcw className="w-3 h-3" />
            <span>Restablecer</span>
          </button>
        </div>
        <div className="grid grid-cols-3 gap-1.5">
          {THERMAL_WIDTHS.map((w) => (
            <button
              key={w}
              type="button"
              onClick={() => onChange({ paperWidth: w })}
              className={`min-h-[38px] rounded-lg border font-mono text-xs font-bold transition-colors ${
                config.paperWidth === w
                  ? 'bg-[#0F172A] border-[#0F172A] text-white'
                  : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
              }`}
            >
              {w.replace('mm', ' mm')}
            </button>
          ))}
        </div>
      </div>

      {/* Layout Grid */}
      <div className={`grid ${compact ? 'grid-cols-2' : 'grid-cols-1 sm:grid-cols-2'} gap-3`}>
        <label className="block space-y-1">
          <div className="flex justify-between">
            <span className="font-semibold text-slate-700">Margen de impresión</span>
            <span className="font-mono font-bold text-slate-900">{config.marginMm} mm</span>
          </div>
          <input
            type="range"
            min={0}
            max={8}
            step={1}
            value={config.marginMm}
            onChange={(e) => onChange({ marginMm: Number(e.target.value) })}
            className="w-full accent-[#C2410C]"
          />
        </label>

        <div className="space-y-1">
          <span className="font-semibold text-slate-700 block">Copias al imprimir</span>
          <div className="grid grid-cols-3 gap-1">
            {([1, 2, 3] as const).map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => onChange({ copies: c })}
                className={`min-h-[34px] rounded-md border font-mono text-xs font-bold ${
                  config.copies === c
                    ? 'bg-[#C2410C] border-[#C2410C] text-white'
                    : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
                }`}
              >
                {c}x
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-1">
          <span className="font-semibold text-slate-700 block">Tamaño de letra</span>
          <div className="grid grid-cols-3 gap-1">
            {(
              [
                ['compact', 'Pequeña'],
                ['normal', 'Normal'],
                ['large', 'Grande'],
              ] as Array<[TicketFontScale, string]>
            ).map(([value, label]) => (
              <button
                key={value}
                type="button"
                onClick={() => onChange({ fontScale: value })}
                className={`min-h-[34px] rounded-md border text-[11px] font-semibold ${
                  config.fontScale === value
                    ? 'bg-[#0F172A] border-[#0F172A] text-white'
                    : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-1">
          <span className="font-semibold text-slate-700 block">Separadores</span>
          <div className="grid grid-cols-3 gap-1">
            {(
              [
                ['dashed', 'Guiones'],
                ['solid', 'Sólida'],
                ['dotted', 'Puntos'],
              ] as Array<[TicketDividerStyle, string]>
            ).map(([value, label]) => (
              <button
                key={value}
                type="button"
                onClick={() => onChange({ dividerStyle: value })}
                className={`min-h-[34px] rounded-md border text-[11px] font-semibold ${
                  config.dividerStyle === value
                    ? 'bg-[#0F172A] border-[#0F172A] text-white'
                    : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-1">
          <span className="font-semibold text-slate-700 block">Alineación encabezado</span>
          <div className="grid grid-cols-2 gap-1">
            {(
              [
                ['center', 'Centrado'],
                ['left', 'Izquierda'],
              ] as Array<[TicketHeaderAlign, string]>
            ).map(([value, label]) => (
              <button
                key={value}
                type="button"
                onClick={() => onChange({ headerAlign: value })}
                className={`min-h-[34px] rounded-md border text-[11px] font-semibold ${
                  config.headerAlign === value
                    ? 'bg-[#0F172A] border-[#0F172A] text-white'
                    : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-1">
          <span className="font-semibold text-slate-700 block">Tamaño de logo</span>
          <div className="grid grid-cols-3 gap-1">
            {(
              [
                ['sm', 'Chico'],
                ['md', 'Medio'],
                ['lg', 'Grande'],
              ] as Array<[TicketLogoSize, string]>
            ).map(([value, label]) => (
              <button
                key={value}
                type="button"
                onClick={() => onChange({ logoSize: value })}
                className={`min-h-[34px] rounded-md border text-[11px] font-semibold ${
                  config.logoSize === value
                    ? 'bg-[#0F172A] border-[#0F172A] text-white'
                    : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Visible Fields */}
      <div className="space-y-1.5">
        <span className="font-bold text-slate-800 block">Campos visibles en el ticket</span>
        <div className={`grid ${compact ? 'grid-cols-2' : 'grid-cols-2 sm:grid-cols-3'} gap-1.5`}>
          {visibleToggles.map((item) => (
            <label
              key={item.key}
              className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-2.5 py-2 cursor-pointer hover:bg-slate-50 select-none"
            >
              <input
                type="checkbox"
                checked={config[item.key]}
                onChange={(e) => onChange({ [item.key]: e.target.checked } as Partial<TicketConfig>)}
                className="w-3.5 h-3.5 accent-[#C2410C] shrink-0"
              />
              <span className="text-[11px] font-medium text-slate-800 truncate">{item.label}</span>
            </label>
          ))}
        </div>
      </div>

      {/* Custom Header & Footer Text */}
      <div className={`grid ${compact ? 'grid-cols-1' : 'grid-cols-1 sm:grid-cols-2'} gap-2.5`}>
        <label className="block space-y-1">
          <span className="font-semibold text-slate-700">Lema / subtítulo (opcional)</span>
          <input
            type="text"
            maxLength={120}
            value={config.headerNote}
            onChange={(e) => onChange({ headerNote: e.target.value })}
            placeholder="Ej: Compra y venta de metales"
            className="w-full min-h-[38px] rounded-lg border border-slate-300 bg-white px-2.5 text-xs text-slate-900"
          />
        </label>
        <label className="block space-y-1">
          <span className="font-semibold text-slate-700">Mensaje de pie de ticket</span>
          <input
            type="text"
            maxLength={180}
            value={config.footerText}
            onChange={(e) => onChange({ footerText: e.target.value })}
            placeholder="Ej: ¡Gracias por su preferencia!"
            className="w-full min-h-[38px] rounded-lg border border-slate-300 bg-white px-2.5 text-xs text-slate-900"
          />
        </label>
      </div>
    </div>
  );
};
