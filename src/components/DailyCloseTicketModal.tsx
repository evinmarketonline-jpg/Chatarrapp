import React, { useMemo, useRef, useState } from 'react';
import html2canvas from 'html2canvas';
import { jsPDF } from 'jspdf';
import { Download, FileText, MessageCircle, Printer, X } from 'lucide-react';
import { formatBs, formatDateTime, formatKg, formatUsd } from '../lib/format';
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

type ThermalWidth = '80mm' | '110mm';
const THERMAL_STORAGE_KEY = 'chatarraapp_thermal_width';

function formatClosureDate(dateKey: string): string {
  const parts = dateKey.split('-');
  if (parts.length !== 3) return dateKey;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

export const DailyCloseTicketModal: React.FC<DailyCloseTicketModalProps> = ({
  closure,
  settings,
  onClose,
}) => {
  const { companyLogo } = useApp();
  const ticketRef = useRef<HTMLDivElement>(null);
  const [paperWidth, setPaperWidth] = useState<ThermalWidth>(() => {
    try {
      const saved = window.localStorage.getItem(THERMAL_STORAGE_KEY);
      return saved === '110mm' ? '110mm' : '80mm';
    } catch {
      return '80mm';
    }
  });
  const [exporting, setExporting] = useState<'png' | 'pdf' | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const isWide = paperWidth === '110mm';

  const handleSelectPaperWidth = (width: ThermalWidth) => {
    setPaperWidth(width);
    try {
      window.localStorage.setItem(THERMAL_STORAGE_KEY, width);
    } catch {
      // Ignore storage errors
    }
  };

  const handlePrint = () => {
    const existingStyle = document.getElementById('thermal-page-style');
    if (existingStyle) existingStyle.remove();
    const style = document.createElement('style');
    style.id = 'thermal-page-style';
    style.textContent = `@media print { @page { size: ${paperWidth} auto; margin: 0mm; } }`;
    document.head.appendChild(style);
    window.print();
  };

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
      link.download = `ChatarraApp-Cierre-${closure.closureNumber}.png`;
      link.href = canvas.toDataURL('image/png');
      link.click();
      setFeedback('Imagen PNG descargada.');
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
      const pdfWidth = paperWidth === '110mm' ? 110 : 80;
      const pdfHeight = Math.max(
        paperWidth === '110mm' ? 150 : 140,
        (canvas.height * pdfWidth) / canvas.width
      );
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

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/65 p-0 sm:p-4 overflow-y-auto">
      <div className="w-full max-w-lg bg-[#F4F5F7] sm:rounded-xl border border-slate-300 max-h-[94vh] flex flex-col overflow-hidden">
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

        {/* Thermal Paper Width Selector */}
        <div className="px-4 py-2.5 bg-slate-100 border-b border-slate-200 flex items-center justify-between gap-2 shrink-0">
          <span className="text-xs font-semibold text-slate-700">Ancho de tickera térmica</span>
          <div className="flex items-center gap-1 p-0.5 bg-white border border-slate-300 rounded-lg">
            {(['80mm', '110mm'] as ThermalWidth[]).map((w) => (
              <button
                key={w}
                type="button"
                onClick={() => handleSelectPaperWidth(w)}
                className={`min-h-[34px] px-3 py-1 rounded-md text-xs font-mono font-bold transition-colors whitespace-nowrap ${
                  paperWidth === w
                    ? 'bg-[#0F172A] text-white'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                {w === '80mm' ? '80 mm' : '110 mm'}
              </button>
            ))}
          </div>
        </div>

        {/* Printable Ticket */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5">
          <div
            id="printable-receipt"
            ref={ticketRef}
            data-paper-width={paperWidth}
            className={`mx-auto bg-white border border-slate-300 text-slate-900 transition-all ${
              isWide ? 'max-w-[440px] p-6' : 'max-w-[320px] p-4'
            }`}
          >
            {/* Company Header */}
            <div className="text-center pb-3 border-b border-dashed border-slate-400">
              {companyLogo && (
                <img
                  src={companyLogo}
                  alt={settings.businessName}
                  className={`mx-auto mb-2 object-contain receipt-logo ${
                    isWide ? 'max-h-20 max-w-[140px]' : 'max-h-16 max-w-[110px]'
                  }`}
                />
              )}
              <div className={`font-display font-bold tracking-tight ${isWide ? 'text-4xl' : 'text-3xl'}`}>
                {settings.businessName}
              </div>
              {settings.rif && (
                <div className="text-[11px] font-mono text-slate-600 mt-0.5">
                  RIF/Doc: {settings.rif}
                </div>
              )}
              {settings.address && (
                <div className="text-[11px] text-slate-600">{settings.address}</div>
              )}
              {settings.phone && (
                <div className="text-[11px] text-slate-600">Tel: {settings.phone}</div>
              )}
            </div>

            {/* Report Meta */}
            <div className="py-2.5 border-b border-dashed border-slate-400 text-xs space-y-1">
              <div className="text-center font-display text-xl font-bold tracking-wide">
                {closure.isPartial ? 'CORTE PARCIAL (X)' : 'CIERRE DIARIO (Z)'}
              </div>
              <div className="flex justify-between font-mono">
                <span className="text-slate-600">N° Reporte</span>
                <span className="font-bold">{closure.closureNumber}</span>
              </div>
              <div className="flex justify-between font-mono">
                <span className="text-slate-600">Fecha cerrada</span>
                <span className="font-bold">{formatClosureDate(closure.dateKey)}</span>
              </div>
              <div className="flex justify-between font-mono">
                <span className="text-slate-600">Emitido</span>
                <span>{formatDateTime(closure.createdAt)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600">Responsable</span>
                <span className="font-semibold">{closure.closedBy}</span>
              </div>
              <div className="flex justify-between font-mono">
                <span className="text-slate-600">Tasa del día</span>
                <span className="font-bold">Bs {closure.exchangeRate.toFixed(2)} / $</span>
              </div>
            </div>

            {/* Financial Summary */}
            <div className="py-2.5 border-b border-dashed border-slate-400 text-xs space-y-2">
              <div className="font-bold text-[11px] uppercase tracking-wider text-slate-700">
                Resumen de operaciones
              </div>

              <div className="flex justify-between gap-2">
                <div>
                  <div className="font-semibold">Compras ({closure.purchasesCount})</div>
                  <div className="text-[10px] font-mono text-slate-500">
                    {formatKg(closure.purchasesKg)}
                  </div>
                </div>
                <div className="text-right font-mono tabular-nums">
                  <div className="font-bold">{formatBs(closure.purchasesBs)}</div>
                  <div className="text-[10px] text-slate-600">{formatUsd(closure.purchasesUsd)}</div>
                </div>
              </div>

              <div className="flex justify-between gap-2">
                <div>
                  <div className="font-semibold">Ventas ({closure.salesCount})</div>
                  <div className="text-[10px] font-mono text-slate-500">
                    {formatKg(closure.salesKg)}
                  </div>
                </div>
                <div className="text-right font-mono tabular-nums">
                  <div className="font-bold">{formatBs(closure.salesBs)}</div>
                  <div className="text-[10px] text-slate-600">{formatUsd(closure.salesUsd)}</div>
                </div>
              </div>

              <div className="flex justify-between gap-2">
                <span className="font-semibold">Gastos operativos ({closure.expensesCount})</span>
                <div className="text-right font-mono tabular-nums">
                  <div className="font-bold">{formatBs(closure.expensesBs)}</div>
                  <div className="text-[10px] text-slate-600">{formatUsd(closure.expensesUsd)}</div>
                </div>
              </div>

              <div className="flex justify-between gap-2">
                <span className="text-slate-700">Ingresos a caja</span>
                <div className="text-right font-mono tabular-nums">
                  <div className="font-semibold">{formatBs(closure.cashInBs)}</div>
                  <div className="text-[10px] text-slate-600">{formatUsd(closure.cashInUsd)}</div>
                </div>
              </div>

              {closure.voidedCount > 0 && (
                <div className="flex justify-between font-mono text-[11px] text-slate-700">
                  <span>Boletas anuladas</span>
                  <span className="font-bold">{closure.voidedCount}</span>
                </div>
              )}

              <div className="pt-2 border-t border-slate-300 flex justify-between items-baseline gap-2">
                <span className="font-display text-lg font-bold">GANANCIA NETA</span>
                <div className="text-right font-mono tabular-nums">
                  <div className="text-base font-bold">{formatBs(closure.netProfitBs)}</div>
                  <div className="text-xs font-semibold text-slate-700">
                    {formatUsd(closure.netProfitUsd)}
                  </div>
                </div>
              </div>
            </div>

            {/* Payment Method Breakdown */}
            {closure.paymentBreakdown.length > 0 && (
              <div className="py-2.5 border-b border-dashed border-slate-400 text-xs space-y-1.5">
                <div className="font-bold text-[11px] uppercase tracking-wider text-slate-700">
                  Por método de pago
                </div>
                {closure.paymentBreakdown.map((row) => (
                  <div key={row.method} className="space-y-0.5 text-[11px]">
                    <div className="flex justify-between font-semibold">
                      <span>{PAYMENT_METHOD_LABELS[row.method]}</span>
                      <span className="font-mono">{row.count} mov.</span>
                    </div>
                    {row.purchasesUsd > 0 && (
                      <div className="flex justify-between font-mono text-slate-600 pl-2">
                        <span>Compras</span>
                        <span>
                          {formatBs(row.purchasesBs)} ({formatUsd(row.purchasesUsd)})
                        </span>
                      </div>
                    )}
                    {row.salesUsd > 0 && (
                      <div className="flex justify-between font-mono text-slate-600 pl-2">
                        <span>Ventas</span>
                        <span>
                          {formatBs(row.salesBs)} ({formatUsd(row.salesUsd)})
                        </span>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}

            {/* Material Breakdown */}
            {closure.materialBreakdown.length > 0 && (
              <div className="py-2.5 border-b border-dashed border-slate-400 text-xs space-y-1.5">
                <div className="font-bold text-[11px] uppercase tracking-wider text-slate-700">
                  Materiales movidos
                </div>
                {closure.materialBreakdown.map((row) => (
                  <div key={row.materialName} className="text-[11px] border-b border-slate-100 pb-1 last:border-b-0 last:pb-0">
                    <div className="font-semibold">{row.materialName}</div>
                    {row.boughtKg > 0 && (
                      <div className="flex justify-between font-mono text-slate-600">
                        <span>Comp: {formatKg(row.boughtKg)}</span>
                        <span>
                          {formatBs(row.boughtBs)} · {formatUsd(row.boughtUsd)}
                        </span>
                      </div>
                    )}
                    {row.soldKg > 0 && (
                      <div className="flex justify-between font-mono text-slate-600">
                        <span>Vent: {formatKg(row.soldKg)}</span>
                        <span>
                          {formatBs(row.soldBs)} · {formatUsd(row.soldUsd)}
                        </span>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}

            {/* Cash Drawer Reconciliation */}
            <div className="py-2.5 border-b border-dashed border-slate-400 text-xs space-y-1">
              <div className="font-bold text-[11px] uppercase tracking-wider text-slate-700">
                Arqueo de caja
              </div>
              <div className="flex justify-between font-mono text-[11px]">
                <span className="text-slate-600">Fondo inicial</span>
                <span>
                  {formatBs(closure.openingCashBs)} + {formatUsd(closure.openingCashUsd)}
                </span>
              </div>
              <div className="flex justify-between font-mono font-bold">
                <span>Esperado en caja</span>
                <span className="text-right">
                  {formatBs(closure.expectedDrawerBs)}
                  <br />
                  <span className="text-[11px] font-semibold text-slate-600">
                    {formatUsd(closure.expectedDrawerUsd)}
                  </span>
                </span>
              </div>
              {(closure.countedCashBs !== undefined || closure.countedCashUsd !== undefined) && (
                <>
                  <div className="flex justify-between font-mono text-[11px]">
                    <span className="text-slate-600">Contado físico</span>
                    <span>
                      {formatBs(closure.countedCashBs || 0)} + {formatUsd(closure.countedCashUsd || 0)}
                    </span>
                  </div>
                  <div className="flex justify-between font-mono font-bold pt-1 border-t border-slate-200">
                    <span>
                      {(closure.differenceUsd || 0) === 0
                        ? 'Cuadre exacto'
                        : (closure.differenceUsd || 0) > 0
                        ? 'Sobrante'
                        : 'Faltante'}
                    </span>
                    <span className="text-right">
                      {formatBs(closure.differenceBs || 0)} ({formatUsd(closure.differenceUsd || 0)})
                    </span>
                  </div>
                </>
              )}
            </div>

            {closure.notes && (
              <div className="py-2 text-[11px] border-b border-dashed border-slate-400">
                <strong>Nota:</strong> {closure.notes}
              </div>
            )}

            {/* Signature Line */}
            <div className="pt-7 text-center text-[11px] text-slate-600 space-y-1">
              <div className="border-t border-slate-400 w-44 mx-auto pt-1">
                Firma responsable
              </div>
              <div className="text-[10px] text-slate-500 pt-1">
                ChatarraApp · Cierre local
              </div>
            </div>
          </div>

          {feedback && (
            <p className="mt-3 text-center text-xs font-semibold text-emerald-700">{feedback}</p>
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
              <span>Imprimir {paperWidth === '80mm' ? '80mm' : '110mm'}</span>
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
              <span>{exporting === 'pdf' ? '...' : `PDF ${paperWidth === '80mm' ? '80mm' : '110mm'}`}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
