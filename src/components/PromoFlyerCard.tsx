import React, { useEffect, useRef, useState } from 'react';
import { Check, Copy, Download, MessageCircle, Share2 } from 'lucide-react';

const LOGO_SRC = '/assets/aistudio/image_4743df02_8490b180.png';
const FLYER_WIDTH = 1080;
const FLYER_HEIGHT = 1350;

export const PROMO_PHONE_DISPLAY = '+58 0414-4803062';

export const WHATSAPP_PROMO_TEXT = [
  '♻️ *ChatarrApp v1.2 — Compra y Venta de Chatarra y Reciclaje*',
  'Control total para tu patio, ¡100% LOCAL y SIN INTERNET!',
  '',
  '✅ *Báscula, compras y ventas rápidas* con tara automática',
  '✅ *Doble moneda:* Bolívares (Bs) y Dólares ($)',
  '✅ *Precio del dólar fijo* ajustable desde el inicio (se mantiene hasta un nuevo ajuste)',
  '✅ *Impresión térmica configurable (58, 80 y 110 mm)* para tu tickera',
  '✅ *Recibos digitales* en PNG, PDF y envío directo por WhatsApp',
  '✅ *Cierre Diario (Z / X)* listo para imprimir y cuadrar tu caja',
  '✅ *Inventario de patio, materiales, clientes, proveedores y gastos*',
  '✅ *Panel administrativo + Excel (.xlsx)* diario, semanal y mensual',
  '✅ *Seguridad por perfiles:* Admin + 12 usuarios con clave propia (restringidos de datos de empresa y logo)',
  '✅ *Logo y datos de tu empresa* + respaldos en archivo JSON',
  '✅ *Instalador para Windows 7, 8, 10 y 11* optimizado para PC de bajos recursos',
  '✅ *Botón de salida y cierre seguro* de la aplicación',
  '',
  '📲 *Información, instalación y soporte:*',
  `👤 Felix Lucena`,
  `📞 ${PROMO_PHONE_DISPLAY}`,
  '👉 https://wa.me/584144803062',
].join('\n');

const FLYER_FEATURES: Array<{ title: string; desc: string; accent: string }> = [
  {
    title: 'Báscula, Compras y Ventas',
    desc: 'Pesaje ágil con tara automática e inventario actualizado.',
    accent: '#10B981',
  },
  {
    title: 'Doble Moneda (Bs / $)',
    desc: 'Totales claros en bolívares y dólares en cada boleta.',
    accent: '#EA580C',
  },
  {
    title: 'Precio del Dólar Fijo',
    desc: 'Ajustable desde el inicio; se guarda hasta cambiarlo.',
    accent: '#10B981',
  },
  {
    title: 'Impresión 58 / 80 / 110 mm',
    desc: 'Tickets totalmente configurables en margen, letra y copias.',
    accent: '#EA580C',
  },
  {
    title: 'Recibos PNG, PDF y WhatsApp',
    desc: 'Comprobantes con tu logo y datos de la empresa.',
    accent: '#10B981',
  },
  {
    title: 'Cierre Diario (Z / X)',
    desc: 'Arqueo de compras, ventas y gastos imprimible.',
    accent: '#EA580C',
  },
  {
    title: 'Inventario, Precios y Caja',
    desc: 'Control de stock, clientes, proveedores y gastos.',
    accent: '#10B981',
  },
  {
    title: 'Panel Financiero + Excel',
    desc: 'Exportación .xlsx diaria, semanal y mensual.',
    accent: '#EA580C',
  },
  {
    title: 'Admin + 12 Usuarios con Clave',
    desc: 'Operadores sin acceso a datos de empresa ni logo.',
    accent: '#10B981',
  },
  {
    title: 'Windows 7, 8, 10 y 11 + Backup',
    desc: 'Bajo consumo de RAM y respaldo/restauración JSON.',
    accent: '#EA580C',
  },
];

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function getTrimmedBounds(img: HTMLImageElement): {
  sx: number;
  sy: number;
  sw: number;
  sh: number;
} {
  try {
    const tmp = document.createElement('canvas');
    tmp.width = img.naturalWidth;
    tmp.height = img.naturalHeight;
    const tctx = tmp.getContext('2d');
    if (!tctx) return { sx: 0, sy: 0, sw: img.naturalWidth, sh: img.naturalHeight };
    tctx.drawImage(img, 0, 0);
    const { data, width, height } = tctx.getImageData(0, 0, tmp.width, tmp.height);
    let minX = width;
    let minY = height;
    let maxX = 0;
    let maxY = 0;
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const alpha = data[(y * width + x) * 4 + 3];
        if (alpha > 18) {
          if (x < minX) minX = x;
          if (y < minY) minY = y;
          if (x > maxX) maxX = x;
          if (y > maxY) maxY = y;
        }
      }
    }
    if (maxX <= minX || maxY <= minY) {
      return { sx: 0, sy: 0, sw: width, sh: height };
    }
    const pad = 10;
    const sx = Math.max(0, minX - pad);
    const sy = Math.max(0, minY - pad);
    const sw = Math.min(width - sx, maxX - minX + 1 + pad * 2);
    const sh = Math.min(height - sy, maxY - minY + 1 + pad * 2);
    return { sx, sy, sw, sh };
  } catch {
    return { sx: 0, sy: 0, sw: img.naturalWidth, sh: img.naturalHeight };
  }
}

function drawCheckIcon(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, color: string) {
  ctx.save();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 3.2;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - r * 0.38, cy + r * 0.02);
  ctx.lineTo(cx - r * 0.1, cy + r * 0.3);
  ctx.lineTo(cx + r * 0.4, cy - r * 0.28);
  ctx.stroke();
  ctx.restore();
}

function drawWhatsAppBadge(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number) {
  ctx.save();
  // Outer white circle
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();

  // Inner emerald chat bubble
  const br = r * 0.52;
  ctx.fillStyle = '#059669';
  ctx.beginPath();
  ctx.arc(cx, cy - r * 0.03, br, 0, Math.PI * 2);
  ctx.fill();

  // Bubble tail
  ctx.beginPath();
  ctx.moveTo(cx - br * 0.6, cy + br * 0.55);
  ctx.lineTo(cx - br * 0.92, cy + br * 1.02);
  ctx.lineTo(cx - br * 0.2, cy + br * 0.82);
  ctx.closePath();
  ctx.fill();

  // Simple white phone handset arc inside bubble
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 7.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(cx + br * 0.12, cy - br * 0.14, br * 0.52, Math.PI * 0.62, Math.PI * 1.18);
  ctx.stroke();
  // Earpiece & mouthpiece caps
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(cx - br * 0.14, cy - br * 0.42, 4.8, 0, Math.PI * 2);
  ctx.arc(cx + br * 0.26, cy + br * 0.14, 4.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.split(' ');
  const lines: string[] = [];
  let line = '';
  for (const word of words) {
    const candidate = line ? `${line} ${word}` : word;
    if (ctx.measureText(candidate).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = candidate;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function renderFlyerCanvas(canvas: HTMLCanvasElement, logoImg: HTMLImageElement | null) {
  canvas.width = FLYER_WIDTH;
  canvas.height = FLYER_HEIGHT;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // Background base
  ctx.fillStyle = '#F1F5F9';
  ctx.fillRect(0, 0, FLYER_WIDTH, FLYER_HEIGHT);

  // Top Hero Header (#0B1220 -> #0F172A)
  const heroH = 420;
  const heroGrad = ctx.createLinearGradient(0, 0, FLYER_WIDTH, heroH);
  heroGrad.addColorStop(0, '#0B1220');
  heroGrad.addColorStop(0.55, '#0F172A');
  heroGrad.addColorStop(1, '#12263A');
  ctx.fillStyle = heroGrad;
  ctx.fillRect(0, 0, FLYER_WIDTH, heroH);

  // Subtle decorative industrial arcs
  ctx.save();
  ctx.strokeStyle = 'rgba(16, 185, 129, 0.14)';
  ctx.lineWidth = 42;
  ctx.beginPath();
  ctx.arc(980, 60, 260, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(234, 88, 12, 0.14)';
  ctx.lineWidth = 30;
  ctx.beginPath();
  ctx.arc(60, 390, 190, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // Top badge
  const badgeW = 540;
  const badgeH = 42;
  const badgeX = (FLYER_WIDTH - badgeW) / 2;
  const badgeY = 30;
  drawRoundedRect(ctx, badgeX, badgeY, badgeW, badgeH, 21);
  ctx.fillStyle = 'rgba(16, 185, 129, 0.16)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(52, 211, 153, 0.55)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#6EE7B7';
  ctx.font = '700 18px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('VERSIÓN 1.2 · 100% LOCAL · SIN INTERNET', FLYER_WIDTH / 2, badgeY + badgeH / 2 + 1);

  // Attached ChatarrApp logo (auto-trimmed so white "Chatarr" + green "App" pops)
  if (logoImg && logoImg.naturalWidth > 0) {
    const { sx, sy, sw, sh } = getTrimmedBounds(logoImg);
    const maxW = 540;
    const maxH = 248;
    const scale = Math.min(maxW / sw, maxH / sh);
    const dw = sw * scale;
    const dh = sh * scale;
    const dx = (FLYER_WIDTH - dw) / 2;
    const dy = 88 + (maxH - dh) / 2;
    ctx.drawImage(logoImg, sx, sy, sw, sh, dx, dy, dw, dh);
  } else {
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '800 72px system-ui, -apple-system, "Segoe UI", sans-serif';
    ctx.fillText('ChatarrApp', FLYER_WIDTH / 2, 220);
  }

  // Hero tagline
  ctx.fillStyle = '#E2E8F0';
  ctx.font = '700 30px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(
    'Control total para tu patio de reciclaje y chatarra',
    FLYER_WIDTH / 2,
    376
  );

  // Accent divider strip
  ctx.fillStyle = '#10B981';
  ctx.fillRect(0, heroH, FLYER_WIDTH / 2, 6);
  ctx.fillStyle = '#EA580C';
  ctx.fillRect(FLYER_WIDTH / 2, heroH, FLYER_WIDTH / 2, 6);

  // Section header
  ctx.fillStyle = '#0F172A';
  ctx.font = '800 22px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('TODO LO QUE NECESITAS EN UN SOLO SISTEMA', FLYER_WIDTH / 2, 462);

  // 2x5 Feature Cards
  const padX = 44;
  const gapX = 20;
  const gapY = 16;
  const colW = (FLYER_WIDTH - padX * 2 - gapX) / 2;
  const rowH = 104;
  const startY = 492;

  FLYER_FEATURES.forEach((feat, idx) => {
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    const x = padX + col * (colW + gapX);
    const y = startY + row * (rowH + gapY);

    // Card background
    drawRoundedRect(ctx, x, y, colW, rowH, 16);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.strokeStyle = '#E2E8F0';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Check circle icon
    drawCheckIcon(ctx, x + 36, y + rowH / 2, 16, feat.accent);

    // Title
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillStyle = '#0F172A';
    ctx.font = '800 21px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
    ctx.fillText(feat.title, x + 66, y + 18);

    // Description (wrapped max 2 lines)
    ctx.fillStyle = '#475569';
    ctx.font = '500 17px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
    const lines = wrapText(ctx, feat.desc, colW - 84).slice(0, 2);
    lines.forEach((lineText, li) => {
      ctx.fillText(lineText, x + 66, y + 48 + li * 22);
    });
  });

  // Bottom Contact Banner
  const ctaY = 1112;
  const ctaH = FLYER_HEIGHT - ctaY;
  const ctaGrad = ctx.createLinearGradient(0, ctaY, FLYER_WIDTH, FLYER_HEIGHT);
  ctaGrad.addColorStop(0, '#047857');
  ctaGrad.addColorStop(1, '#065F46');
  ctx.fillStyle = ctaGrad;
  ctx.fillRect(0, ctaY, FLYER_WIDTH, ctaH);

  // Thin top orange stripe
  ctx.fillStyle = '#F97316';
  ctx.fillRect(0, ctaY, FLYER_WIDTH, 6);

  // Contact text
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#A7F3D0';
  ctx.font = '700 20px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
  ctx.fillText('SOLICITA INFORMACIÓN, DEMO O INSTALACIÓN', 56, ctaY + 58);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '900 66px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
  ctx.fillText(PROMO_PHONE_DISPLAY, 54, ctaY + 128);

  ctx.fillStyle = '#ECFDF5';
  ctx.font = '600 24px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
  ctx.fillText('Felix Lucena · Atención directa por WhatsApp y llamadas', 56, ctaY + 188);

  // WhatsApp badge icon on right
  drawWhatsAppBadge(ctx, 944, ctaY + ctaH / 2 + 4, 72);
}

export const PromoFlyerCard: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [logoLoaded, setLogoLoaded] = useState(false);
  const [copied, setCopied] = useState(false);
  const [canShareFile, setCanShareFile] = useState(false);
  const [sharing, setSharing] = useState(false);

  useEffect(() => {
    let active = true;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (!active) return;
      if (canvasRef.current) {
        renderFlyerCanvas(canvasRef.current, img);
      }
      setLogoLoaded(true);
    };
    img.onerror = () => {
      if (!active) return;
      if (canvasRef.current) {
        renderFlyerCanvas(canvasRef.current, null);
      }
      setLogoLoaded(true);
    };
    img.src = LOGO_SRC;

    try {
      const dummyFile = new File([''], 'test.png', { type: 'image/png' });
      if (typeof navigator !== 'undefined' && navigator.canShare?.({ files: [dummyFile] })) {
        setCanShareFile(true);
      }
    } catch {
      setCanShareFile(false);
    }

    return () => {
      active = false;
    };
  }, []);

  const handleDownloadPng = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const link = document.createElement('a');
    link.download = 'Aviso-ChatarrApp-WhatsApp.png';
    link.href = canvas.toDataURL('image/png');
    link.click();
  };

  const handleShareImage = async () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    setSharing(true);
    try {
      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob((b) => resolve(b), 'image/png')
      );
      if (!blob) return;
      const file = new File([blob], 'Aviso-ChatarrApp-WhatsApp.png', {
        type: 'image/png',
      });
      await navigator.share({
        title: 'ChatarrApp — Compra y Venta',
        text: WHATSAPP_PROMO_TEXT,
        files: [file],
      });
    } catch {
      // User cancelled share or browser unsupported; fallback silently
    } finally {
      setSharing(false);
    }
  };

  const handleCopyText = async () => {
    try {
      await navigator.clipboard.writeText(WHATSAPP_PROMO_TEXT);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      // Clipboard blocked in non-HTTPS contexts
    }
  };

  const whatsappShareUrl = `https://wa.me/?text=${encodeURIComponent(WHATSAPP_PROMO_TEXT)}`;

  return (
    <section className="rounded-2xl bg-white border border-slate-200 p-5 sm:p-6 space-y-5">
      <div>
        <h3 className="font-display text-2xl font-bold text-slate-900">
          Aviso publicitario para WhatsApp
        </h3>
        <p className="text-xs text-slate-600 mt-0.5">
          Descarga la imagen en alta resolución (1080×1350) con el logo oficial y copia o comparte el texto promocional.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Live Canvas Poster Preview */}
        <div className="lg:col-span-6 space-y-3">
          <div className="rounded-xl overflow-hidden border border-slate-200 bg-[#0F172A] shadow-sm">
            <canvas
              ref={canvasRef}
              aria-label="Aviso publicitario de ChatarrApp para WhatsApp"
              className="w-full h-auto block"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              disabled={!logoLoaded}
              onClick={handleDownloadPng}
              className="min-h-[46px] px-4 inline-flex items-center justify-center gap-2 rounded-xl bg-[#0F172A] hover:bg-slate-800 text-xs font-bold text-white disabled:opacity-60 transition-colors"
            >
              <Download className="w-4 h-4" />
              <span>Descargar imagen PNG</span>
            </button>

            {canShareFile ? (
              <button
                type="button"
                disabled={!logoLoaded || sharing}
                onClick={handleShareImage}
                className="min-h-[46px] px-4 inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-xs font-bold text-white disabled:opacity-60 transition-colors"
              >
                <Share2 className="w-4 h-4" />
                <span>{sharing ? 'Preparando...' : 'Compartir imagen'}</span>
              </button>
            ) : (
              <a
                href={whatsappShareUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[46px] px-4 inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-xs font-bold text-white transition-colors"
              >
                <MessageCircle className="w-4 h-4" />
                <span>Enviar por WhatsApp</span>
              </a>
            )}
          </div>
        </div>

        {/* Ready-to-send WhatsApp Copy */}
        <div className="lg:col-span-6 space-y-3">
          <label className="block">
            <span className="text-xs font-bold text-slate-700 uppercase tracking-wide">
              Texto listo para copiar y pegar en WhatsApp
            </span>
            <textarea
              readOnly
              value={WHATSAPP_PROMO_TEXT}
              rows={18}
              className="mt-1.5 w-full rounded-xl border border-slate-300 bg-slate-50 p-3.5 text-xs text-slate-800 leading-relaxed font-sans resize-none focus:outline-none focus:ring-2 focus:ring-emerald-600"
            />
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={handleCopyText}
              className="min-h-[44px] px-4 inline-flex items-center justify-center gap-2 rounded-xl bg-[#C2410C] hover:bg-orange-800 text-xs font-bold text-white transition-colors"
            >
              {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
              <span>{copied ? 'Texto copiado' : 'Copiar texto'}</span>
            </button>

            <a
              href={whatsappShareUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[44px] px-4 inline-flex items-center justify-center gap-2 rounded-xl border border-emerald-600 bg-emerald-50 hover:bg-emerald-600 text-xs font-bold text-emerald-700 hover:text-white transition-colors"
            >
              <MessageCircle className="w-4 h-4" />
              <span>Abrir WhatsApp</span>
            </a>
          </div>
        </div>
      </div>
    </section>
  );
};
