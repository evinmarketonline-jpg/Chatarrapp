import React, { useMemo, useRef, useState } from 'react';
import html2canvas from 'html2canvas';
import { jsPDF } from 'jspdf';
import {
  Ban,
  Download,
  FileText,
  MessageCircle,
  Printer,
  Share2,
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

type ThermalWidth = '80mm' | '110mm';
const THERMAL_STORAGE_KEY = 'chatarraapp_thermal_width';

export const ReceiptModal: React.FC<ReceiptModalProps> = ({
  transaction,
  items,
  settings,
  onClose,
  onVoid,
}) => {
  const { companyLogo } = useApp();
  const receiptRef = useRef<HTMLDivElement>(null);
  const [paperWidth, setPaperWidth] = useState<ThermalWidth>(() => {
    try {
      const saved = window.localStorage.getItem(THERMAL_STORAGE_KEY);
      return saved === '110mm' ? '110mm' : '80mm';
    } catch {
      return '80mm';
    }
  });
  const [exporting, setExporting] = useState<'png' | 'pdf' | 'share' | null>(null);
  const [showVoidConfirm, setShowVoidConfirm] = useState(false);
  const [voidReason, setVoidReason] = useState('');
  const [voiding, setVoiding] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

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

  const isWide = paperWidth === '110mm';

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
      link.download = `ChatarraApp-${transaction.receiptNumber}.png`;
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
      const pdfHeight = Math.max(paperWidth === '110mm' ? 130 : 120, (canvas.height * pdfWidth) / canvas.width);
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

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/65 p-0 sm:p-4 overflow-y-auto">
      <div className="w-full max-w-lg bg-[#F4F5F7] sm:rounded-xl border border-slate-300 max-h-[94vh] flex flex-col overflow-hidden">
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

        <div className="px-4 py-2.5 bg-slate-100 border-b border-slate-200 flex items-center justify-between gap-2 shrink-0">
          <span className="text-xs font-semibold text-slate-700">Ancho de papel térmico</span>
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

        <div className="flex-1 overflow-y-auto p-4 sm:p-5">
          <div
            id="printable-receipt"
            ref={receiptRef}
            data-paper-width={paperWidth}
            className={`mx-auto bg-white border border-slate-300 text-slate-900 transition-all ${
              isWide ? 'max-w-[440px] p-6' : 'max-w-[320px] p-4'
            }`}
          >
            {/* Header */}
            <div className="text-center pb-3.5 border-b border-dashed border-slate-300">
              {companyLogo && (
                <img
                  src={companyLogo}
                  alt={settings.businessName}
                  className={`mx-auto mb-2 object-contain receipt-logo ${
                    isWide ? 'max-h-20 max-w-[140px]' : 'max-h-16 max-w-[110px]'
                  }`}
                />
              )}
              <div className={`font-display font-bold tracking-tight text-slate-900 ${isWide ? 'text-4xl' : 'text-3xl'}`}>
                {settings.businessName}
              </div>
              {settings.rif && (
                <div className={`${isWide ? 'text-xs' : 'text-[11px]'} text-slate-600 mt-0.5 font-mono`}>
                  RIF/Doc: {settings.rif}
                </div>
              )}
              {settings.address && (
                <div className={`${isWide ? 'text-xs' : 'text-[11px]'} text-slate-600`}>{settings.address}</div>
              )}
              {settings.phone && (
                <div className={`${isWide ? 'text-xs' : 'text-[11px]'} text-slate-600`}>Tel: {settings.phone}</div>
              )}
            </div>

            {/* Meta */}
            <div className="py-3 border-b border-dashed border-slate-300 text-xs space-y-1.5">
              <div className="flex items-center justify-between font-semibold text-sm">
                <span>{isPurchase ? 'BOLETA DE COMPRA' : 'NOTA DE DESPACHO'}</span>
                <span className="font-mono tabular-nums">{transaction.receiptNumber}</span>
              </div>
              {transaction.status === 'anulada' && (
                <div className="py-1.5 px-2 bg-red-50 border border-red-200 text-red-800 text-center font-bold">
                  BOLETA ANULADA
                </div>
              )}
              <div className="flex justify-between gap-2 text-slate-600">
                <span>Fecha / Hora</span>
                <span className="font-mono tabular-nums text-slate-900">{formatDateTime(transaction.createdAt)}</span>
              </div>
              <div className="flex justify-between gap-2 text-slate-600">
                <span>{isPurchase ? 'Proveedor' : 'Comprador'}</span>
                <span className="font-semibold text-slate-900 text-right">{transaction.contactName}</span>
              </div>
              {transaction.contactDocument && (
                <div className="flex justify-between gap-2 text-slate-600">
                  <span>Cédula / RIF</span>
                  <span className="font-mono text-slate-900">{transaction.contactDocument}</span>
                </div>
              )}
              {transaction.contactPhone && (
                <div className="flex justify-between gap-2 text-slate-600">
                  <span>Teléfono</span>
                  <span className="font-mono text-slate-900">{transaction.contactPhone}</span>
                </div>
              )}
              <div className="flex justify-between gap-2 text-slate-600">
                <span>Tasa del día</span>
                <span className="font-mono tabular-nums font-semibold text-slate-900">
                  Bs {transaction.exchangeRate.toFixed(2)} / $
                </span>
              </div>
            </div>

            {/* Line Items */}
            <div className="py-3 border-b border-dashed border-slate-300">
              <div className="grid grid-cols-12 text-[11px] font-semibold text-slate-500 pb-2">
                <span className="col-span-5">Material</span>
                <span className="col-span-3 text-right">Neto</span>
                <span className="col-span-4 text-right">Subtotal</span>
              </div>
              <div className="space-y-2.5">
                {items.map((it) => (
                  <div key={it.id} className="text-xs border-b border-slate-100 pb-2 last:border-b-0 last:pb-0">
                    <div className="grid grid-cols-12 items-start gap-1">
                      <span className="col-span-5 font-semibold text-slate-900">{it.materialName}</span>
                      <span className="col-span-3 text-right font-mono tabular-nums font-semibold">
                        {formatKg(it.netKg)}
                      </span>
                      <span className="col-span-4 text-right font-mono tabular-nums font-bold text-slate-900">
                        {formatBs(it.subtotalBs)}
                      </span>
                    </div>
                    <div className="flex justify-between text-[11px] text-slate-500 mt-0.5 font-mono tabular-nums">
                      <span>
                        B: {it.grossKg} · T: {it.tareKg} · {formatBs(it.unitPriceBs)}/kg
                      </span>
                      <span>{formatUsd(it.subtotalUsd)}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Totals */}
            <div className="pt-3 space-y-1.5">
              <div className="flex justify-between text-xs text-slate-600">
                <span>Peso Neto Total</span>
                <span className="font-mono tabular-nums font-semibold text-slate-900">
                  {formatKg(transaction.totalNetKg)}
                </span>
              </div>
              <div className="flex justify-between text-xs text-slate-600">
                <span>Método de pago</span>
                <span className="font-semibold text-slate-900">
                  {PAYMENT_METHOD_LABELS[transaction.paymentMethod]}
                </span>
              </div>
              <div className="pt-2 mt-2 border-t border-slate-200 flex items-baseline justify-between gap-2">
                <span className="font-display text-xl font-bold text-slate-900">TOTAL Bs</span>
                <span className="font-mono tabular-nums text-2xl font-bold text-[#C2410C] text-right">
                  {formatBs(transaction.totalBs)}
                </span>
              </div>
              <div className="flex items-baseline justify-between">
                <span className="text-xs font-semibold text-slate-600">Equivalente en USD ($)</span>
                <span className="font-mono tabular-nums text-base font-bold text-slate-900">
                  {formatUsd(transaction.totalUsd)}
                </span>
              </div>
              {transaction.notes && (
                <div className="pt-2 text-[11px] text-slate-600 border-t border-dashed border-slate-200">
                  Nota: {transaction.notes}
                </div>
              )}
              <div className="pt-4 text-center text-[11px] text-slate-500">
                Comprobante emitido por ChatarraApp
              </div>
            </div>
          </div>

          {feedback && (
            <p className="mt-3 text-center text-xs font-semibold text-emerald-700">{feedback}</p>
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
                  className="min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-900 hover:bg-slate-50"
                >
                  <Printer className="w-4 h-4 shrink-0" />
                  <span>Imprimir {paperWidth === '80mm' ? '80mm' : '110mm'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleDownloadPng}
                  disabled={exporting !== null}
                  className="min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-900 hover:bg-slate-50 disabled:opacity-60"
                >
                  <Download className="w-4 h-4 shrink-0" />
                  <span>{exporting === 'png' ? '...' : 'Imagen'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleDownloadPdf}
                  disabled={exporting !== null}
                  className="min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-900 hover:bg-slate-50 disabled:opacity-60"
                >
                  <FileText className="w-4 h-4 shrink-0" />
                  <span>{exporting === 'pdf' ? '...' : `PDF ${paperWidth === '80mm' ? '80mm' : '110mm'}`}</span>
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
  );
};
