import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import html2canvas from 'html2canvas';
import { jsPDF } from 'jspdf';
import {
  Ban,
  Download,
  FileText,
  MessageCircle,
  Printer,
  Share2,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import {
  formatBs,
  formatDateTime,
  formatKg,
  formatUsd,
  sanitizePhoneForWhatsApp,
} from '../lib/format';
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
  type Transaction,
  type TransactionItem,
} from '../types/models';
import { useApp } from '../context/AppContext';

interface ReceiptModalProps {
  transaction: Transaction;
  items: TransactionItem[];
  settings: BusinessSettings;
  onClose: () => void;
  onVoid?: (tx: Transaction, reason: string) => Promise<void>;
}

interface ReceiptSheetProps {
  transaction: Transaction;
  items: TransactionItem[];
  settings: BusinessSettings;
  companyLogo: string | null;
  config: TicketConfig;
  copyLabel?: string;
  isPrintCopy?: boolean;
  hasPageBreak?: boolean;
}

const ReceiptSheet: React.FC<ReceiptSheetProps> = ({
  transaction,
  items,
  settings,
  companyLogo,
  config,
  copyLabel,
  isPrintCopy = false,
  hasPageBreak = false,
}) => {
  const isPurchase = transaction.type === 'compra';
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
  const totalSizeClass = isNarrow ? 'text-lg' : isWide ? 'text-2xl' : 'text-2xl';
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

      {/* Header */}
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
        <div className={`font-display font-bold tracking-tight text-slate-900 leading-tight ${titleSizeClass}`}>
          {settings.businessName}
        </div>
        {config.headerNote.trim() && (
          <div className={`${metaSmallClass} text-slate-700 mt-0.5 font-medium`}>
            {config.headerNote.trim()}
          </div>
        )}
        {config.showRif && settings.rif && (
          <div className={`${metaSmallClass} text-slate-600 mt-0.5 font-mono`}>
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

      {/* Meta */}
      <div className={`py-2.5 border-b ${dividerClass} border-slate-400 ${bodySizeClass} space-y-1`}>
        <div className={`flex items-center justify-between gap-2 font-bold ${isNarrow ? 'text-[11px]' : 'text-sm'}`}>
          <span>{isPurchase ? 'BOLETA DE COMPRA' : 'NOTA DE DESPACHO'}</span>
          <span className="font-mono tabular-nums shrink-0">{transaction.receiptNumber}</span>
        </div>
        {transaction.status === 'anulada' && (
          <div className="py-1 px-2 bg-red-50 border border-red-200 text-red-800 text-center font-bold">
            BOLETA ANULADA
          </div>
        )}
        {config.showDateTime && (
          <div className="flex justify-between gap-2 text-slate-600">
            <span>Fecha / Hora</span>
            <span className="font-mono tabular-nums text-slate-900 text-right">
              {formatDateTime(transaction.createdAt)}
            </span>
          </div>
        )}
        <div className="flex justify-between gap-2 text-slate-600">
          <span>{isPurchase ? 'Proveedor' : 'Comprador'}</span>
          <span className="font-semibold text-slate-900 text-right break-words">
            {transaction.contactName}
          </span>
        </div>
        {config.showContactDocument && transaction.contactDocument && (
          <div className="flex justify-between gap-2 text-slate-600">
            <span>Cédula / RIF</span>
            <span className="font-mono text-slate-900">{transaction.contactDocument}</span>
          </div>
        )}
        {config.showContactPhone && transaction.contactPhone && (
          <div className="flex justify-between gap-2 text-slate-600">
            <span>Teléfono</span>
            <span className="font-mono text-slate-900">{transaction.contactPhone}</span>
          </div>
        )}
        {config.showExchangeRate && (
          <div className="flex justify-between gap-2 text-slate-600">
            <span>Tasa</span>
            <span className="font-mono tabular-nums font-semibold text-slate-900">
              Bs {transaction.exchangeRate.toFixed(2)} / $
            </span>
          </div>
        )}
      </div>

      {/* Line Items */}
      <div className={`py-2.5 border-b ${dividerClass} border-slate-400`}>
        {isNarrow ? (
          <div className="space-y-2">
            {items.map((it) => (
              <div
                key={it.id}
                className={`${bodySizeClass} border-b ${dividerClass} border-slate-200 pb-1.5 last:border-b-0 last:pb-0`}
              >
                <div className="font-bold text-slate-900 break-words">{it.materialName}</div>
                <div className="flex justify-between gap-1 font-mono tabular-nums mt-0.5">
                  <span className="font-semibold text-slate-800">{formatKg(it.netKg)}</span>
                  <span className="font-bold text-slate-900">{formatBs(it.subtotalBs)}</span>
                </div>
                {(config.showGrossTareDetail || config.showUnitPriceUsd) && (
                  <div className={`flex justify-between gap-1 ${metaSmallClass} text-slate-600 font-mono tabular-nums`}>
                    <span>
                      {config.showGrossTareDetail
                        ? `B:${it.grossKg} T:${it.tareKg}`
                        : ''}
                    </span>
                    {config.showUnitPriceUsd && <span>{formatUsd(it.subtotalUsd)}</span>}
                  </div>
                )}
              </div>
            ))}
          </div>
        ) : (
          <>
            <div className={`grid grid-cols-12 ${metaSmallClass} font-semibold text-slate-500 pb-1.5`}>
              <span className="col-span-5">Material</span>
              <span className="col-span-3 text-right">Neto</span>
              <span className="col-span-4 text-right">Subtotal</span>
            </div>
            <div className="space-y-2">
              {items.map((it) => (
                <div
                  key={it.id}
                  className={`${bodySizeClass} border-b border-slate-100 pb-1.5 last:border-b-0 last:pb-0`}
                >
                  <div className="grid grid-cols-12 items-start gap-1">
                    <span className="col-span-5 font-semibold text-slate-900 break-words">
                      {it.materialName}
                    </span>
                    <span className="col-span-3 text-right font-mono tabular-nums font-semibold">
                      {formatKg(it.netKg)}
                    </span>
                    <span className="col-span-4 text-right font-mono tabular-nums font-bold text-slate-900">
                      {formatBs(it.subtotalBs)}
                    </span>
                  </div>
                  {(config.showGrossTareDetail || config.showUnitPriceUsd) && (
                    <div
                      className={`flex justify-between gap-2 ${metaSmallClass} text-slate-500 mt-0.5 font-mono tabular-nums`}
                    >
                      <span>
                        {config.showGrossTareDetail
                          ? `B: ${it.grossKg} · T: ${it.tareKg} · ${formatBs(it.unitPriceBs)}/kg`
                          : ''}
                      </span>
                      {config.showUnitPriceUsd && <span>{formatUsd(it.subtotalUsd)}</span>}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </>
        )}
      </div>

      {/* Totals */}
      <div className="pt-2.5 space-y-1">
        <div className={`flex justify-between gap-2 ${bodySizeClass} text-slate-600`}>
          <span>Peso Neto Total</span>
          <span className="font-mono tabular-nums font-semibold text-slate-900">
            {formatKg(transaction.totalNetKg)}
          </span>
        </div>
        {config.showPaymentMethod && (
          <div className={`flex justify-between gap-2 ${bodySizeClass} text-slate-600`}>
            <span>Método de pago</span>
            <span className="font-semibold text-slate-900 text-right">
              {PAYMENT_METHOD_LABELS[transaction.paymentMethod]}
            </span>
          </div>
        )}
        <div className={`pt-2 mt-1.5 border-t ${dividerClass} border-slate-400 flex items-baseline justify-between gap-2`}>
          <span className={`font-display font-bold text-slate-900 ${isNarrow ? 'text-base' : 'text-xl'}`}>
            TOTAL Bs
          </span>
          <span className={`font-mono tabular-nums font-bold text-[#C2410C] text-right ${totalSizeClass}`}>
            {formatBs(transaction.totalBs)}
          </span>
        </div>
        {config.showUnitPriceUsd && (
          <div className="flex items-baseline justify-between gap-2">
            <span className={`${metaSmallClass} font-semibold text-slate-600`}>
              {isNarrow ? 'Equiv. USD' : 'Equivalente en USD ($)'}
            </span>
            <span className={`font-mono tabular-nums font-bold text-slate-900 ${isNarrow ? 'text-xs' : 'text-base'}`}>
              {formatUsd(transaction.totalUsd)}
            </span>
          </div>
        )}
        {config.showNotes && transaction.notes && (
          <div className={`pt-2 ${metaSmallClass} text-slate-600 border-t ${dividerClass} border-slate-300 break-words`}>
            Nota: {transaction.notes}
          </div>
        )}
        {config.showSignatureLine && (
          <div className={`pt-6 text-center ${metaSmallClass} text-slate-600`}>
            <div className={`border-t border-slate-500 mx-auto pt-1 ${isNarrow ? 'w-32' : 'w-44'}`}>
              Firma conforme
            </div>
          </div>
        )}
        {(config.footerText.trim() || config.showFooterCredit) && (
          <div className={`pt-3 text-center ${metaSmallClass} text-slate-500 space-y-0.5`}>
            {config.footerText.trim() && (
              <div className="font-semibold text-slate-700">{config.footerText.trim()}</div>
            )}
            {config.showFooterCredit && <div>Comprobante emitido por ChatarraApp</div>}
          </div>
        )}
      </div>
    </div>
  );
};

export const ReceiptModal: React.FC<ReceiptModalProps> = ({
  transaction,
  items,
  settings,
  onClose,
  onVoid,
}) => {
  const { companyLogo } = useApp();
  const receiptRef = useRef<HTMLDivElement>(null);
  const [config, setConfig] = useState<TicketConfig>(() => loadTicketConfig());
  const [showConfig, setShowConfig] = useState(false);
  const [exporting, setExporting] = useState<'png' | 'pdf' | 'share' | null>(null);
  const [showVoidConfirm, setShowVoidConfirm] = useState(false);
  const [voidReason, setVoidReason] = useState('');
  const [voiding, setVoiding] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    return subscribeTicketConfig((next) => setConfig(next));
  }, []);

  const handleConfigChange = (patch: Partial<TicketConfig>) => {
    const next = updateTicketConfig(patch);
    setConfig(next);
  };

  const handleResetConfig = () => {
    setConfig(resetTicketConfig());
  };

  const handlePrint = () => {
    printThermalTicket(config);
  };

  const paperWidth = config.paperWidth;
  const spec = PAPER_SPECS[paperWidth];
  const isPurchase = transaction.type === 'compra';

  const whatsappText = useMemo(() => {
    const lines = [
      `*${settings.businessName}*`,
      `${isPurchase ? 'BOLETA DE COMPRA' : 'NOTA DE VENTA'} #${transaction.receiptNumber}`,
      `Fecha: ${formatDateTime(transaction.createdAt)}`,
      `${isPurchase ? 'Proveedor' : 'Cliente'}: ${transaction.contactName}`,
      transaction.contactDocument ? `Doc/RIF: ${transaction.contactDocument}` : '',
      `Tasa: Bs ${transaction.exchangeRate.toFixed(2)} / $`,
      '--------------------------------',
      ...items.map(
        (it) =>
          `• ${it.materialName}: ${formatKg(it.netKg)} (B:${it.grossKg} T:${it.tareKg}) x ${formatBs(it.unitPriceBs)} (${formatUsd(it.unitPriceUsd)}) = ${formatBs(it.subtotalBs)} (${formatUsd(it.subtotalUsd)})`
      ),
      '--------------------------------',
      `Peso Neto Total: ${formatKg(transaction.totalNetKg)}`,
      `*TOTAL Bs: ${formatBs(transaction.totalBs)}*`,
      `*TOTAL USD: ${formatUsd(transaction.totalUsd)}*`,
      `Pago: ${PAYMENT_METHOD_LABELS[transaction.paymentMethod]}`,
      transaction.status === 'anulada' ? '*ESTADO: ANULADA*' : '',
    ].filter(Boolean);
    return lines.join('\n');
  }, [settings.businessName, isPurchase, transaction, items]);

  const waHref = useMemo(() => {
    const phone = sanitizePhoneForWhatsApp(transaction.contactPhone);
    const encoded = encodeURIComponent(whatsappText);
    return phone ? `https://wa.me/${phone}?text=${encoded}` : `https://wa.me/?text=${encoded}`;
  }, [transaction.contactPhone, whatsappText]);

  const captureCanvas = async (): Promise<HTMLCanvasElement> => {
    if (!receiptRef.current) throw new Error('Recibo no disponible');
    return html2canvas(receiptRef.current, {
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
      link.download = `ChatarraApp-${transaction.receiptNumber}-${paperWidth}.png`;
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
      const minHeight = pdfWidth === 58 ? 90 : pdfWidth === 110 ? 130 : 120;
      const pdfHeight = Math.max(minHeight, (canvas.height * pdfWidth) / canvas.width);
      const pdf = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: [pdfWidth, pdfHeight],
      });
      pdf.addImage(imgData, 'PNG', 0, 0, pdfWidth, pdfHeight);
      pdf.save(`ChatarraApp-${transaction.receiptNumber}-${paperWidth}.pdf`);
      setFeedback(`PDF (${paperWidth}) descargado correctamente.`);
    } catch {
      setFeedback('No se pudo generar el PDF.');
    } finally {
      setExporting(null);
    }
  };

  const handleNativeShare = async () => {
    if (typeof navigator === 'undefined' || typeof navigator.share !== 'function') {
      await handleDownloadPng();
      return;
    }
    setExporting('share');
    setFeedback(null);
    try {
      const canvas = await captureCanvas();
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
      if (blob && navigator.canShare) {
        const file = new File([blob], `ChatarraApp-${transaction.receiptNumber}.png`, { type: 'image/png' });
        if (navigator.canShare({ files: [file] })) {
          await navigator.share({
            title: `Boleta ${transaction.receiptNumber}`,
            text: whatsappText,
            files: [file],
          });
          setExporting(null);
          return;
        }
      }
      await navigator.share({
        title: `Boleta ${transaction.receiptNumber}`,
        text: whatsappText,
      });
    } catch {
      // User canceled share
    } finally {
      setExporting(null);
    }
  };

  const handleConfirmVoid = async () => {
    if (!onVoid) return;
    setVoiding(true);
    try {
      await onVoid(transaction, voidReason);
      setShowVoidConfirm(false);
      onClose();
    } finally {
      setVoiding(false);
    }
  };

  const printStack = (
    <div id="printable-ticket-stack" className="hidden print:block">
      {Array.from({ length: config.copies }).map((_, idx) => (
        <ReceiptSheet
          key={idx}
          transaction={transaction}
          items={items}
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
                Recibo Digital
              </h2>
              <p className="text-xs text-slate-600 mt-1 font-mono tabular-nums">
                {transaction.receiptNumber} · {isPurchase ? 'Compra en báscula' : 'Venta / Despacho'}
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar recibo"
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

          <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
            {showConfig && (
              <div className="rounded-xl bg-slate-100 border border-slate-300 p-3.5">
                <TicketConfigPanel
                  config={config}
                  onChange={handleConfigChange}
                  onReset={handleResetConfig}
                  mode="receipt"
                  compact
                />
              </div>
            )}

            <div ref={receiptRef}>
              <ReceiptSheet
                transaction={transaction}
                items={items}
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
          <div className="p-4 bg-white border-t border-slate-200 space-y-2.5 shrink-0">
            {!showVoidConfirm ? (
              <>
                <div className="grid grid-cols-2 gap-2">
                  <a
                    href={waHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-lg bg-[#047857] px-3 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800 transition-colors"
                  >
                    <MessageCircle className="w-4 h-4 shrink-0" />
                    <span>WhatsApp</span>
                  </a>
                  <button
                    type="button"
                    onClick={handleNativeShare}
                    disabled={exporting !== null}
                    className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-lg bg-[#C2410C] px-3 py-2.5 text-sm font-semibold text-white hover:bg-orange-800 disabled:opacity-60 transition-colors"
                  >
                    <Share2 className="w-4 h-4 shrink-0" />
                    <span>{exporting === 'share' ? 'Preparando...' : 'Compartir imagen'}</span>
                  </button>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={handlePrint}
                    className="min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#0F172A] px-2.5 py-2 text-xs font-bold text-white hover:bg-slate-800"
                  >
                    <Printer className="w-4 h-4 shrink-0" />
                    <span>
                      {spec.shortLabel}
                      {config.copies > 1 ? ` ×${config.copies}` : ''}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadPng}
                    disabled={exporting !== null}
                    className="min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs font-semibold text-slate-900 hover:bg-slate-50 disabled:opacity-60"
                  >
                    <Download className="w-4 h-4 shrink-0" />
                    <span>{exporting === 'png' ? '...' : 'Imagen'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadPdf}
                    disabled={exporting !== null}
                    className="min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs font-semibold text-slate-900 hover:bg-slate-50 disabled:opacity-60"
                  >
                    <FileText className="w-4 h-4 shrink-0" />
                    <span>{exporting === 'pdf' ? '...' : `PDF ${spec.shortLabel}`}</span>
                  </button>
                </div>
                {onVoid && transaction.status === 'completada' && (
                  <button
                    type="button"
                    onClick={() => setShowVoidConfirm(true)}
                    className="w-full min-h-[40px] inline-flex items-center justify-center gap-1.5 rounded-lg text-xs font-semibold text-red-700 hover:bg-red-50 transition-colors"
                  >
                    <Ban className="w-3.5 h-3.5" />
                    <span>Anular boleta y revertir inventario</span>
                  </button>
                )}
              </>
            ) : (
              <div className="space-y-2.5">
                <label className="block text-xs font-semibold text-slate-700">
                  Motivo de anulación (opcional)
                  <input
                    type="text"
                    value={voidReason}
                    onChange={(e) => setVoidReason(e.target.value)}
                    maxLength={180}
                    placeholder="Ej: Error de digitación en tara"
                    className="mt-1 w-full min-h-[44px] rounded-lg border border-slate-300 px-3 text-sm text-slate-900"
                  />
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setShowVoidConfirm(false)}
                    className="min-h-[44px] rounded-lg border border-slate-300 text-sm font-semibold text-slate-700"
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    disabled={voiding}
                    onClick={handleConfirmVoid}
                    className="min-h-[44px] rounded-lg bg-red-700 text-sm font-semibold text-white hover:bg-red-800 disabled:opacity-60"
                  >
                    {voiding ? 'Anulando...' : 'Confirmar anulación'}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {typeof document !== 'undefined' && createPortal(printStack, document.body)}
    </>
  );
};
