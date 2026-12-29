import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import html2canvas from 'html2canvas';
import { jsPDF } from 'jspdf';
import { Download, FileText, MessageCircle, Printer, SlidersHorizontal, X } from 'lucide-react';
import { formatBs, formatDateTime, formatKg, formatUsd } from '../lib/format';
import {
  PAPER_SPECS,
  THERMAL_WIDTHS,
  getDividerBorderClass,
  getLogoSizeClass,
  loadTicketConfig,
  printThermalTicket,
  resetTicketConfig,
  subscribeTicketConfig,
  updateTicketConfig,
  type TicketConfig,
} from '../lib/ticketConfig';
import { TicketConfigPanel } from './TicketConfigPanel';
import {
  PAYMENT_METHOD_LABELS,
  type BusinessSettings,
  type DailyClosure,
} from '../types/models';
import { useApp } from '../context/AppContext';

interface DailyCloseTicketModalProps {
  closure: DailyClosure;
  settings: BusinessSettings;
  onClose: () => void;
}

function formatClosureDate(dateKey: string): string {
  const parts = dateKey.split('-');
  if (parts.length !== 3) return dateKey;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

interface ClosureSheetProps {
  closure: DailyClosure;
  settings: BusinessSettings;
  companyLogo: string | null;
  config: TicketConfig;
  copyLabel?: string;
  isPrintCopy?: boolean;
  hasPageBreak?: boolean;
}

const ClosureSheet: React.FC<ClosureSheetProps> = ({
  closure,
  settings,
  companyLogo,
  config,
  copyLabel,
  isPrintCopy = false,
  hasPageBreak = false,
}) => {
  const isNarrow = config.paperWidth === '58mm';
  const isWide = config.paperWidth === '110mm';
  const spec = PAPER_SPECS[config.paperWidth];
  const dividerClass = getDividerBorderClass(config.dividerStyle);
  const alignClass = config.headerAlign === 'left' ? 'text-left' : 'text-center';
  const logoAlignClass = config.headerAlign === 'left' ? '' : 'mx-auto';
  const fontScaleClass =
    config.fontScale === 'compact'
      ? 'ticket-font-compact'
      : config.fontScale === 'large'
      ? 'ticket-font-large'
      : '';

  const paddingClass = isNarrow ? 'p-3' : isWide ? 'p-6' : 'p-4';
  const titleSizeClass = isNarrow ? 'text-xl' : isWide ? 'text-4xl' : 'text-3xl';
  const bodySizeClass = isNarrow ? 'text-[10px]' : 'text-xs';
  const metaSmallClass = isNarrow ? 'text-[9px]' : isWide ? 'text-xs' : 'text-[11px]';

  return (
    <div
      data-paper-width={config.paperWidth}
      className={`${
        isPrintCopy
          ? `printable-ticket-copy ${hasPageBreak ? 'printable-ticket-copy-break' : ''}`
          : `mx-auto border border-slate-300 ${spec.previewMaxWidthClass} ${paddingClass}`
      } bg-white text-slate-900 transition-all ${fontScaleClass}`}
    >
      {copyLabel && (
        <div className="text-center text-[9px] font-mono font-bold tracking-widest uppercase pb-1 text-slate-600">
          {copyLabel}
        </div>
      )}

      {/* Company Header */}
      <div className={`${alignClass} pb-3 border-b ${dividerClass} border-slate-400`}>
        {config.showLogo && companyLogo && (
          <img
            src={companyLogo}
            alt={settings.businessName}
            className={`${logoAlignClass} mb-2 object-contain receipt-logo ${
              config.highContrast ? 'ticket-logo-bw' : ''
            } ${getLogoSizeClass(config.logoSize, config.paperWidth)}`}
          />
        )}
        <div className={`font-display font-bold tracking-tight leading-tight ${titleSizeClass}`}>
          {settings.businessName}
        </div>
        {config.headerNote.trim() && (
          <div className={`${metaSmallClass} text-slate-700 mt-0.5 font-medium`}>
            {config.headerNote.trim()}
          </div>
        )}
        {config.showRif && settings.rif && (
          <div className={`${metaSmallClass} font-mono text-slate-600 mt-0.5`}>
            RIF/Doc: {settings.rif}
          </div>
        )}
        {config.showAddress && settings.address && (
          <div className={`${metaSmallClass} text-slate-600`}>{settings.address}</div>
        )}
        {config.showPhone && settings.phone && (
          <div className={`${metaSmallClass} text-slate-600`}>Tel: {settings.phone}</div>
        )}
      </div>

      {/* Report Meta */}
      <div className={`py-2.5 border-b ${dividerClass} border-slate-400 ${bodySizeClass} space-y-1`}>
        <div className={`text-center font-display font-bold tracking-wide ${isNarrow ? 'text-lg' : 'text-xl'}`}>
          {closure.isPartial ? 'CORTE PARCIAL (X)' : 'CIERRE DIARIO (Z)'}
        </div>
        <div className="flex justify-between gap-2 font-mono">
          <span className="text-slate-600">N° Reporte</span>
          <span className="font-bold">{closure.closureNumber}</span>
        </div>
        <div className="flex justify-between gap-2 font-mono">
          <span className="text-slate-600">Fecha cerrada</span>
          <span className="font-bold">{formatClosureDate(closure.dateKey)}</span>
        </div>
        {config.showDateTime && (
          <div className="flex justify-between gap-2 font-mono">
            <span className="text-slate-600">Emitido</span>
            <span className="text-right">{formatDateTime(closure.createdAt)}</span>
          </div>
        )}
        <div className="flex justify-between gap-2">
          <span className="text-slate-600">Responsable</span>
          <span className="font-semibold text-right break-words">{closure.closedBy}</span>
        </div>
        {config.showExchangeRate && (
          <div className="flex justify-between gap-2 font-mono">
            <span className="text-slate-600">Tasa</span>
            <span className="font-bold">Bs {closure.exchangeRate.toFixed(2)} / $</span>
          </div>
        )}
      </div>

      {/* Financial Summary */}
      <div className={`py-2.5 border-b ${dividerClass} border-slate-400 ${bodySizeClass} space-y-1.5`}>
        <div className={`font-bold ${metaSmallClass} uppercase tracking-wider text-slate-700`}>
          Resumen de operaciones
        </div>

        <div className="flex justify-between gap-2">
          <div>
            <div className="font-semibold">Compras ({closure.purchasesCount})</div>
            <div className={`${metaSmallClass} font-mono text-slate-500`}>
              {formatKg(closure.purchasesKg)}
            </div>
          </div>
          <div className="text-right font-mono tabular-nums">
            <div className="font-bold">{formatBs(closure.purchasesBs)}</div>
            {config.showUnitPriceUsd && (
              <div className={`${metaSmallClass} text-slate-600`}>{formatUsd(closure.purchasesUsd)}</div>
            )}
          </div>
        </div>

        <div className="flex justify-between gap-2">
          <div>
            <div className="font-semibold">Ventas ({closure.salesCount})</div>
            <div className={`${metaSmallClass} font-mono text-slate-500`}>
              {formatKg(closure.salesKg)}
            </div>
          </div>
          <div className="text-right font-mono tabular-nums">
            <div className="font-bold">{formatBs(closure.salesBs)}</div>
            {config.showUnitPriceUsd && (
              <div className={`${metaSmallClass} text-slate-600`}>{formatUsd(closure.salesUsd)}</div>
            )}
          </div>
        </div>

        <div className="flex justify-between gap-2">
          <span className="font-semibold">Gastos ({closure.expensesCount})</span>
          <div className="text-right font-mono tabular-nums">
            <div className="font-bold">{formatBs(closure.expensesBs)}</div>
            {config.showUnitPriceUsd && (
              <div className={`${metaSmallClass} text-slate-600`}>{formatUsd(closure.expensesUsd)}</div>
            )}
          </div>
        </div>

        <div className="flex justify-between gap-2">
          <span className="text-slate-700">Ingresos caja</span>
          <div className="text-right font-mono tabular-nums">
            <div className="font-semibold">{formatBs(closure.cashInBs)}</div>
            {config.showUnitPriceUsd && (
              <div className={`${metaSmallClass} text-slate-600`}>{formatUsd(closure.cashInUsd)}</div>
            )}
          </div>
        </div>

        {closure.voidedCount > 0 && (
          <div className={`flex justify-between font-mono ${metaSmallClass} text-slate-700`}>
            <span>Boletas anuladas</span>
            <span className="font-bold">{closure.voidedCount}</span>
          </div>
        )}

        <div className={`pt-2 border-t ${dividerClass} border-slate-400 flex justify-between items-baseline gap-2`}>
          <span className={`font-display font-bold ${isNarrow ? 'text-base' : 'text-lg'}`}>
            GANANCIA NETA
          </span>
          <div className="text-right font-mono tabular-nums">
            <div className={`${isNarrow ? 'text-xs' : 'text-base'} font-bold`}>
              {formatBs(closure.netProfitBs)}
            </div>
            {config.showUnitPriceUsd && (
              <div className={`${metaSmallClass} font-semibold text-slate-700`}>
                {formatUsd(closure.netProfitUsd)}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Payment Method Breakdown */}
      {config.showPaymentMethod && closure.paymentBreakdown.length > 0 && (
        <div className={`py-2.5 border-b ${dividerClass} border-slate-400 ${bodySizeClass} space-y-1.5`}>
          <div className={`font-bold ${metaSmallClass} uppercase tracking-wider text-slate-700`}>
            Por método de pago
          </div>
          {closure.paymentBreakdown.map((row) => (
            <div key={row.method} className={`space-y-0.5 ${metaSmallClass}`}>
              <div className="flex justify-between font-semibold">
                <span>{PAYMENT_METHOD_LABELS[row.method]}</span>
                <span className="font-mono">{row.count} mov.</span>
              </div>
              {row.purchasesUsd > 0 && (
                <div className="flex justify-between gap-1 font-mono text-slate-600 pl-2">
                  <span>Comp</span>
                  <span className="text-right">
                    {formatBs(row.purchasesBs)}
                    {config.showUnitPriceUsd ? ` (${formatUsd(row.purchasesUsd)})` : ''}
                  </span>
                </div>
              )}
              {row.salesUsd > 0 && (
                <div className="flex justify-between gap-1 font-mono text-slate-600 pl-2">
                  <span>Vent</span>
                  <span className="text-right">
                    {formatBs(row.salesBs)}
                    {config.showUnitPriceUsd ? ` (${formatUsd(row.salesUsd)})` : ''}
                  </span>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Material Breakdown */}
      {closure.materialBreakdown.length > 0 && (
        <div className={`py-2.5 border-b ${dividerClass} border-slate-400 ${bodySizeClass} space-y-1.5`}>
          <div className={`font-bold ${metaSmallClass} uppercase tracking-wider text-slate-700`}>
            Materiales movidos
          </div>
          {closure.materialBreakdown.map((row) => (
            <div
              key={row.materialName}
              className={`${metaSmallClass} border-b border-slate-100 pb-1 last:border-b-0 last:pb-0`}
            >
              <div className="font-semibold break-words">{row.materialName}</div>
              {row.boughtKg > 0 && (
                <div className="flex justify-between gap-1 font-mono text-slate-600">
                  <span>C: {formatKg(row.boughtKg)}</span>
                  <span className="text-right">
                    {formatBs(row.boughtBs)}
                    {config.showUnitPriceUsd ? ` · ${formatUsd(row.boughtUsd)}` : ''}
                  </span>
                </div>
              )}
              {row.soldKg > 0 && (
                <div className="flex justify-between gap-1 font-mono text-slate-600">
                  <span>V: {formatKg(row.soldKg)}</span>
                  <span className="text-right">
                    {formatBs(row.soldBs)}
                    {config.showUnitPriceUsd ? ` · ${formatUsd(row.soldUsd)}` : ''}
                  </span>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Cash Drawer Reconciliation */}
      <div className={`py-2.5 border-b ${dividerClass} border-slate-400 ${bodySizeClass} space-y-1`}>
        <div className={`font-bold ${metaSmallClass} uppercase tracking-wider text-slate-700`}>
          Arqueo de caja
        </div>
        <div className={`flex justify-between gap-1 font-mono ${metaSmallClass}`}>
          <span className="text-slate-600">Fondo inicial</span>
          <span className="text-right">
            {formatBs(closure.openingCashBs)}
            {config.showUnitPriceUsd ? ` + ${formatUsd(closure.openingCashUsd)}` : ''}
          </span>
        </div>
        <div className="flex justify-between gap-1 font-mono font-bold">
          <span>Esperado</span>
          <span className="text-right">
            {formatBs(closure.expectedDrawerBs)}
            {config.showUnitPriceUsd && (
              <>
                <br />
                <span className={`${metaSmallClass} font-semibold text-slate-600`}>
                  {formatUsd(closure.expectedDrawerUsd)}
                </span>
              </>
            )}
          </span>
        </div>
        {(closure.countedCashBs !== undefined || closure.countedCashUsd !== undefined) && (
          <>
            <div className={`flex justify-between gap-1 font-mono ${metaSmallClass}`}>
              <span className="text-slate-600">Contado</span>
              <span className="text-right">
                {formatBs(closure.countedCashBs || 0)}
                {config.showUnitPriceUsd ? ` + ${formatUsd(closure.countedCashUsd || 0)}` : ''}
              </span>
            </div>
            <div className={`flex justify-between gap-1 font-mono font-bold pt-1 border-t ${dividerClass} border-slate-300`}>
              <span>
                {(closure.differenceUsd || 0) === 0
                  ? 'Cuadre exacto'
                  : (closure.differenceUsd || 0) > 0
                  ? 'Sobrante'
                  : 'Faltante'}
              </span>
              <span className="text-right">
                {formatBs(closure.differenceBs || 0)}
                {config.showUnitPriceUsd ? ` (${formatUsd(closure.differenceUsd || 0)})` : ''}
              </span>
            </div>
          </>
        )}
      </div>

      {config.showNotes && closure.notes && (
        <div className={`py-2 ${metaSmallClass} border-b ${dividerClass} border-slate-400 break-words`}>
          <strong>Nota:</strong> {closure.notes}
        </div>
      )}

      {config.showSignatureLine && (
        <div className={`pt-6 text-center ${metaSmallClass} text-slate-600`}>
          <div className={`border-t border-slate-500 mx-auto pt-1 ${isNarrow ? 'w-32' : 'w-44'}`}>
            Firma responsable
          </div>
        </div>
      )}

      {(config.footerText.trim() || config.showFooterCredit) && (
        <div className={`pt-3 text-center ${metaSmallClass} text-slate-500 space-y-0.5`}>
          {config.footerText.trim() && (
            <div className="font-semibold text-slate-700">{config.footerText.trim()}</div>
          )}
          {config.showFooterCredit && <div>ChatarraApp · Cierre local</div>}
        </div>
      )}
    </div>
  );
};

export const DailyCloseTicketModal: React.FC<DailyCloseTicketModalProps> = ({
  closure,
  settings,
  onClose,
}) => {
  const { companyLogo } = useApp();
  const ticketRef = useRef<HTMLDivElement>(null);
  const [config, setConfig] = useState<TicketConfig>(() => loadTicketConfig());
  const [showConfig, setShowConfig] = useState(false);
  const [exporting, setExporting] = useState<'png' | 'pdf' | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    return subscribeTicketConfig((next) => setConfig(next));
  }, []);

  const handleConfigChange = (patch: Partial<TicketConfig>) => {
    setConfig(updateTicketConfig(patch));
  };

  const handleResetConfig = () => {
    setConfig(resetTicketConfig());
  };

  const handlePrint = () => {
    printThermalTicket(config);
  };

  const paperWidth = config.paperWidth;
  const spec = PAPER_SPECS[paperWidth];

  const whatsappText = useMemo(() => {
    const lines = [
      `*${settings.businessName}*`,
      `*${closure.isPartial ? 'CORTE PARCIAL (X)' : 'CIERRE DIARIO (Z)'} #${closure.closureNumber}*`,
      `Fecha cerrada: ${formatClosureDate(closure.dateKey)}`,
      `Emitido: ${formatDateTime(closure.createdAt)}`,
      `Responsable: ${closure.closedBy}`,
      `Tasa: Bs ${closure.exchangeRate.toFixed(2)} / $`,
      '--------------------------------',
      `Compras (${closure.purchasesCount} bol. · ${formatKg(closure.purchasesKg)}): ${formatBs(closure.purchasesBs)} (${formatUsd(closure.purchasesUsd)})`,
      `Ventas (${closure.salesCount} desp. · ${formatKg(closure.salesKg)}): ${formatBs(closure.salesBs)} (${formatUsd(closure.salesUsd)})`,
      `Anuladas: ${closure.voidedCount}`,
      `Gastos (${closure.expensesCount}): ${formatBs(closure.expensesBs)} (${formatUsd(closure.expensesUsd)})`,
      `Ingresos a caja: ${formatBs(closure.cashInBs)} (${formatUsd(closure.cashInUsd)})`,
      '--------------------------------',
      `*GANANCIA NETA: ${formatBs(closure.netProfitBs)} (${formatUsd(closure.netProfitUsd)})*`,
      `Efectivo esperado en caja: ${formatBs(closure.expectedDrawerBs)} (${formatUsd(closure.expectedDrawerUsd)})`,
      closure.countedCashBs !== undefined || closure.countedCashUsd !== undefined
        ? `Efectivo contado: ${formatBs(closure.countedCashBs || 0)} + ${formatUsd(closure.countedCashUsd || 0)}`
        : '',
      closure.differenceBs !== undefined && closure.differenceUsd !== undefined
        ? `Diferencia arqueo: ${formatBs(closure.differenceBs)} (${formatUsd(closure.differenceUsd)})`
        : '',
      closure.notes ? `Nota: ${closure.notes}` : '',
    ].filter(Boolean);
    return lines.join('\n');
  }, [settings.businessName, closure]);

  const waHref = useMemo(() => {
    return `https://wa.me/?text=${encodeURIComponent(whatsappText)}`;
  }, [whatsappText]);

  const captureCanvas = async (): Promise<HTMLCanvasElement> => {
    if (!ticketRef.current) throw new Error('Ticket no disponible');
    return html2canvas(ticketRef.current, {
      scale: 2.5,
      backgroundColor: '#FFFFFF',
      useCORS: true,
    });
  };

  const handleDownloadPng = async () => {
    setExporting('png');
    setFeedback(null);
    try {
      const canvas = await captureCanvas();
      const link = document.createElement('a');
      link.download = `ChatarraApp-Cierre-${closure.closureNumber}-${paperWidth}.png`;
      link.href = canvas.toDataURL('image/png');
      link.click();
      setFeedback(`Imagen PNG (${paperWidth}) descargada.`);
    } catch {
      setFeedback('No se pudo generar la imagen.');
    } finally {
      setExporting(null);
    }
  };

  const handleDownloadPdf = async () => {
    setExporting('pdf');
    setFeedback(null);
    try {
      const canvas = await captureCanvas();
      const imgData = canvas.toDataURL('image/png');
      const pdfWidth = spec.widthMm;
      const minHeight = pdfWidth === 58 ? 110 : pdfWidth === 110 ? 150 : 140;
      const pdfHeight = Math.max(minHeight, (canvas.height * pdfWidth) / canvas.width);
      const pdf = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: [pdfWidth, pdfHeight],
      });
      pdf.addImage(imgData, 'PNG', 0, 0, pdfWidth, pdfHeight);
      pdf.save(`ChatarraApp-Cierre-${closure.closureNumber}-${paperWidth}.pdf`);
      setFeedback(`PDF (${paperWidth}) descargado.`);
    } catch {
      setFeedback('No se pudo generar el PDF.');
    } finally {
      setExporting(null);
    }
  };

  const printStack = (
    <div id="printable-ticket-stack" className="hidden print:block">
      {Array.from({ length: config.copies }).map((_, idx) => (
        <ClosureSheet
          key={idx}
          closure={closure}
          settings={settings}
          companyLogo={companyLogo}
          config={config}
          isPrintCopy
          hasPageBreak={idx < config.copies - 1}
          copyLabel={
            config.copies > 1 ? (idx === 0 ? 'ORIGINAL' : `COPIA ${idx}`) : undefined
          }
        />
      ))}
    </div>
  );

  return (
    <>
      <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/65 p-0 sm:p-4 overflow-y-auto print:hidden">
        <div className="w-full max-w-xl bg-[#F4F5F7] sm:rounded-xl border border-slate-300 max-h-[94vh] flex flex-col overflow-hidden">
          <div className="flex items-center justify-between px-4 py-3 bg-white border-b border-slate-200 shrink-0">
            <div>
              <h2 className="font-display text-2xl font-bold text-slate-900 leading-none">
                {closure.isPartial ? 'Corte Parcial (X)' : 'Ticket de Cierre Diario'}
              </h2>
              <p className="text-xs text-slate-600 mt-1 font-mono tabular-nums">
                {closure.closureNumber} · {formatClosureDate(closure.dateKey)}
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar ticket"
              className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-lg hover:bg-slate-100 text-slate-700"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Paper Width Selector + Configure Toggle */}
          <div className="px-3 sm:px-4 py-2.5 bg-slate-100 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-1 p-0.5 bg-white border border-slate-300 rounded-lg">
              {THERMAL_WIDTHS.map((w) => (
                <button
                  key={w}
                  type="button"
                  onClick={() => handleConfigChange({ paperWidth: w })}
                  className={`min-h-[34px] px-2.5 sm:px-3 py-1 rounded-md text-xs font-mono font-bold transition-colors whitespace-nowrap ${
                    paperWidth === w
                      ? 'bg-[#0F172A] text-white'
                      : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  {PAPER_SPECS[w].label}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setShowConfig((prev) => !prev)}
              className={`min-h-[36px] px-3 inline-flex items-center gap-1.5 rounded-lg border text-xs font-bold transition-colors whitespace-nowrap ${
                showConfig
                  ? 'bg-[#C2410C] border-[#C2410C] text-white'
                  : 'bg-white border-slate-300 text-slate-800 hover:bg-slate-50'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>{showConfig ? 'Ocultar ajustes' : 'Configurar ticket'}</span>
            </button>
          </div>

          {/* Printable Ticket Preview */}
          <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
            {showConfig && (
              <div className="rounded-xl bg-slate-100 border border-slate-300 p-3.5">
                <TicketConfigPanel
                  config={config}
                  onChange={handleConfigChange}
                  onReset={handleResetConfig}
                  mode="closure"
                  compact
                />
              </div>
            )}

            <div ref={ticketRef}>
              <ClosureSheet
                closure={closure}
                settings={settings}
                companyLogo={companyLogo}
                config={config}
              />
            </div>

            {feedback && (
              <p className="text-center text-xs font-semibold text-emerald-700">{feedback}</p>
            )}
          </div>

          {/* Actions */}
          <div className="p-4 bg-white border-t border-slate-200 space-y-2 shrink-0">
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={handlePrint}
                className="min-h-[46px] inline-flex items-center justify-center gap-2 rounded-lg bg-[#0F172A] px-3 py-2.5 text-sm font-bold text-white hover:bg-slate-800 transition-colors"
              >
                <Printer className="w-4 h-4 shrink-0" />
                <span>
                  Imprimir {spec.shortLabel}
                  {config.copies > 1 ? ` ×${config.copies}` : ''}
                </span>
              </button>
              <a
                href={waHref}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[46px] inline-flex items-center justify-center gap-2 rounded-lg bg-[#047857] px-3 py-2.5 text-sm font-bold text-white hover:bg-emerald-800 transition-colors"
              >
                <MessageCircle className="w-4 h-4 shrink-0" />
                <span>WhatsApp</span>
              </a>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={exporting !== null}
                onClick={handleDownloadPng}
                className="min-h-[42px] inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-900 hover:bg-slate-50 disabled:opacity-60"
              >
                <Download className="w-4 h-4 shrink-0" />
                <span>{exporting === 'png' ? '...' : 'Descargar imagen'}</span>
              </button>
              <button
                type="button"
                disabled={exporting !== null}
                onClick={handleDownloadPdf}
                className="min-h-[42px] inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-900 hover:bg-slate-50 disabled:opacity-60"
              >
                <FileText className="w-4 h-4 shrink-0" />
                <span>{exporting === 'pdf' ? '...' : `PDF ${spec.shortLabel}`}</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {typeof document !== 'undefined' && createPortal(printStack, document.body)}
    </>
  );
};
