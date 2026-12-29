export type ThermalPaperWidth = '58mm' | '80mm' | '110mm';
export type TicketFontScale = 'compact' | 'normal' | 'large';
export type TicketDividerStyle = 'dashed' | 'solid' | 'dotted';
export type TicketHeaderAlign = 'center' | 'left';
export type TicketLogoSize = 'sm' | 'md' | 'lg';

export interface TicketConfig {
  paperWidth: ThermalPaperWidth;
  marginMm: number;
  fontScale: TicketFontScale;
  dividerStyle: TicketDividerStyle;
  headerAlign: TicketHeaderAlign;
  logoSize: TicketLogoSize;
  copies: 1 | 2 | 3;
  highContrast: boolean;
  showLogo: boolean;
  showRif: boolean;
  showAddress: boolean;
  showPhone: boolean;
  showDateTime: boolean;
  showContactDocument: boolean;
  showContactPhone: boolean;
  showExchangeRate: boolean;
  showGrossTareDetail: boolean;
  showUnitPriceUsd: boolean;
  showPaymentMethod: boolean;
  showNotes: boolean;
  showSignatureLine: boolean;
  showFooterCredit: boolean;
  headerNote: string;
  footerText: string;
}

export const THERMAL_WIDTHS: ThermalPaperWidth[] = ['58mm', '80mm', '110mm'];

export const THERMAL_STORAGE_KEY = 'chatarraapp_thermal_width';
export const TICKET_CONFIG_STORAGE_KEY = 'chatarraapp_ticket_config';

const TICKET_CONFIG_EVENT = 'chatarraapp:ticket-config-change';

export const PAPER_SPECS: Record<
  ThermalPaperWidth,
  { label: string; shortLabel: string; widthMm: number; printableMm: number; previewMaxWidthClass: string }
> = {
  '58mm': {
    label: '58 mm',
    shortLabel: '58mm',
    widthMm: 58,
    printableMm: 52,
    previewMaxWidthClass: 'max-w-[236px]',
  },
  '80mm': {
    label: '80 mm',
    shortLabel: '80mm',
    widthMm: 80,
    printableMm: 76,
    previewMaxWidthClass: 'max-w-[320px]',
  },
  '110mm': {
    label: '110 mm',
    shortLabel: '110mm',
    widthMm: 110,
    printableMm: 104,
    previewMaxWidthClass: 'max-w-[440px]',
  },
};

export const DEFAULT_TICKET_CONFIG: TicketConfig = {
  paperWidth: '80mm',
  marginMm: 2,
  fontScale: 'normal',
  dividerStyle: 'dashed',
  headerAlign: 'center',
  logoSize: 'md',
  copies: 1,
  highContrast: true,
  showLogo: true,
  showRif: true,
  showAddress: true,
  showPhone: true,
  showDateTime: true,
  showContactDocument: true,
  showContactPhone: true,
  showExchangeRate: true,
  showGrossTareDetail: true,
  showUnitPriceUsd: true,
  showPaymentMethod: true,
  showNotes: true,
  showSignatureLine: false,
  showFooterCredit: true,
  headerNote: '',
  footerText: '¡Gracias por su preferencia!',
};

function sanitizeWidth(val: unknown): ThermalPaperWidth {
  if (val === '58mm' || val === '80mm' || val === '110mm') return val;
  return '80mm';
}

function sanitizeFontScale(val: unknown): TicketFontScale {
  if (val === 'compact' || val === 'normal' || val === 'large') return val;
  return 'normal';
}

function sanitizeDivider(val: unknown): TicketDividerStyle {
  if (val === 'dashed' || val === 'solid' || val === 'dotted') return val;
  return 'dashed';
}

function sanitizeHeaderAlign(val: unknown): TicketHeaderAlign {
  if (val === 'center' || val === 'left') return val;
  return 'center';
}

function sanitizeLogoSize(val: unknown): TicketLogoSize {
  if (val === 'sm' || val === 'md' || val === 'lg') return val;
  return 'md';
}

function sanitizeCopies(val: unknown): 1 | 2 | 3 {
  const n = Number(val);
  if (n === 2) return 2;
  if (n === 3) return 3;
  return 1;
}

function sanitizeMargin(val: unknown): number {
  const n = Number(val);
  if (!Number.isFinite(n)) return DEFAULT_TICKET_CONFIG.marginMm;
  return Math.max(0, Math.min(8, Math.round(n)));
}

export function normalizeTicketConfig(raw: Partial<TicketConfig> | null | undefined): TicketConfig {
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_TICKET_CONFIG };
  }
  return {
    paperWidth: sanitizeWidth(raw.paperWidth),
    marginMm: sanitizeMargin(raw.marginMm),
    fontScale: sanitizeFontScale(raw.fontScale),
    dividerStyle: sanitizeDivider(raw.dividerStyle),
    headerAlign: sanitizeHeaderAlign(raw.headerAlign),
    logoSize: sanitizeLogoSize(raw.logoSize),
    copies: sanitizeCopies(raw.copies),
    highContrast: typeof raw.highContrast === 'boolean' ? raw.highContrast : DEFAULT_TICKET_CONFIG.highContrast,
    showLogo: typeof raw.showLogo === 'boolean' ? raw.showLogo : DEFAULT_TICKET_CONFIG.showLogo,
    showRif: typeof raw.showRif === 'boolean' ? raw.showRif : DEFAULT_TICKET_CONFIG.showRif,
    showAddress: typeof raw.showAddress === 'boolean' ? raw.showAddress : DEFAULT_TICKET_CONFIG.showAddress,
    showPhone: typeof raw.showPhone === 'boolean' ? raw.showPhone : DEFAULT_TICKET_CONFIG.showPhone,
    showDateTime: typeof raw.showDateTime === 'boolean' ? raw.showDateTime : DEFAULT_TICKET_CONFIG.showDateTime,
    showContactDocument:
      typeof raw.showContactDocument === 'boolean'
        ? raw.showContactDocument
        : DEFAULT_TICKET_CONFIG.showContactDocument,
    showContactPhone:
      typeof raw.showContactPhone === 'boolean' ? raw.showContactPhone : DEFAULT_TICKET_CONFIG.showContactPhone,
    showExchangeRate:
      typeof raw.showExchangeRate === 'boolean' ? raw.showExchangeRate : DEFAULT_TICKET_CONFIG.showExchangeRate,
    showGrossTareDetail:
      typeof raw.showGrossTareDetail === 'boolean'
        ? raw.showGrossTareDetail
        : DEFAULT_TICKET_CONFIG.showGrossTareDetail,
    showUnitPriceUsd:
      typeof raw.showUnitPriceUsd === 'boolean' ? raw.showUnitPriceUsd : DEFAULT_TICKET_CONFIG.showUnitPriceUsd,
    showPaymentMethod:
      typeof raw.showPaymentMethod === 'boolean' ? raw.showPaymentMethod : DEFAULT_TICKET_CONFIG.showPaymentMethod,
    showNotes: typeof raw.showNotes === 'boolean' ? raw.showNotes : DEFAULT_TICKET_CONFIG.showNotes,
    showSignatureLine:
      typeof raw.showSignatureLine === 'boolean'
        ? raw.showSignatureLine
        : DEFAULT_TICKET_CONFIG.showSignatureLine,
    showFooterCredit:
      typeof raw.showFooterCredit === 'boolean' ? raw.showFooterCredit : DEFAULT_TICKET_CONFIG.showFooterCredit,
    headerNote: typeof raw.headerNote === 'string' ? raw.headerNote.slice(0, 120) : '',
    footerText:
      typeof raw.footerText === 'string' ? raw.footerText.slice(0, 180) : DEFAULT_TICKET_CONFIG.footerText,
  };
}

export function loadTicketConfig(): TicketConfig {
  try {
    const savedJson = window.localStorage.getItem(TICKET_CONFIG_STORAGE_KEY);
    if (savedJson) {
      const parsed = JSON.parse(savedJson) as Partial<TicketConfig>;
      return normalizeTicketConfig(parsed);
    }
    const legacyWidth = window.localStorage.getItem(THERMAL_STORAGE_KEY);
    return {
      ...DEFAULT_TICKET_CONFIG,
      paperWidth: sanitizeWidth(legacyWidth),
    };
  } catch {
    return { ...DEFAULT_TICKET_CONFIG };
  }
}

export function saveTicketConfig(next: TicketConfig): TicketConfig {
  const clean = normalizeTicketConfig(next);
  try {
    window.localStorage.setItem(TICKET_CONFIG_STORAGE_KEY, JSON.stringify(clean));
    window.localStorage.setItem(THERMAL_STORAGE_KEY, clean.paperWidth);
  } catch {
    // Ignore storage errors
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(TICKET_CONFIG_EVENT));
  }
  return clean;
}

export function updateTicketConfig(patch: Partial<TicketConfig>): TicketConfig {
  const current = loadTicketConfig();
  return saveTicketConfig({ ...current, ...patch });
}

export function resetTicketConfig(): TicketConfig {
  return saveTicketConfig({ ...DEFAULT_TICKET_CONFIG });
}

export function subscribeTicketConfig(listener: (config: TicketConfig) => void): () => void {
  if (typeof window === 'undefined') return () => {};
  const handleLocal = () => listener(loadTicketConfig());
  const handleStorage = (e: StorageEvent) => {
    if (e.key === TICKET_CONFIG_STORAGE_KEY || e.key === THERMAL_STORAGE_KEY) {
      listener(loadTicketConfig());
    }
  };
  window.addEventListener(TICKET_CONFIG_EVENT, handleLocal);
  window.addEventListener('storage', handleStorage);
  return () => {
    window.removeEventListener(TICKET_CONFIG_EVENT, handleLocal);
    window.removeEventListener('storage', handleStorage);
  };
}

export function getDividerBorderClass(style: TicketDividerStyle): string {
  switch (style) {
    case 'solid':
      return 'border-solid';
    case 'dotted':
      return 'border-dotted';
    default:
      return 'border-dashed';
  }
}

export function getLogoSizeClass(size: TicketLogoSize, width: ThermalPaperWidth): string {
  if (width === '58mm') {
    if (size === 'sm') return 'max-h-10 max-w-[72px]';
    if (size === 'lg') return 'max-h-16 max-w-[120px]';
    return 'max-h-12 max-w-[96px]';
  }
  if (width === '110mm') {
    if (size === 'sm') return 'max-h-14 max-w-[100px]';
    if (size === 'lg') return 'max-h-24 max-w-[180px]';
    return 'max-h-20 max-w-[140px]';
  }
  if (size === 'sm') return 'max-h-12 max-w-[84px]';
  if (size === 'lg') return 'max-h-20 max-w-[145px]';
  return 'max-h-16 max-w-[112px]';
}

export function getFontSizeMultiplier(scale: TicketFontScale): number {
  if (scale === 'compact') return 0.9;
  if (scale === 'large') return 1.12;
  return 1;
}

export function applyThermalPrintStyles(config: TicketConfig): void {
  if (typeof document === 'undefined') return;
  const spec = PAPER_SPECS[config.paperWidth];
  const baseFontPx =
    config.paperWidth === '58mm' ? 9.5 : config.paperWidth === '110mm' ? 12.2 : 11;
  const fontPx = (baseFontPx * getFontSizeMultiplier(config.fontScale)).toFixed(1);
  const padMm = config.marginMm;
  const contrastFilter = config.highContrast ? 'grayscale(1) contrast(1.4)' : 'none';

  const existing = document.getElementById('thermal-page-style');
  if (existing) existing.remove();

  const style = document.createElement('style');
  style.id = 'thermal-page-style';
  style.textContent = `
@media print {
  @page {
    size: ${spec.widthMm}mm auto;
    margin: 0mm;
  }
  #printable-ticket-stack {
    width: ${spec.printableMm}mm !important;
  }
  .printable-ticket-copy {
    width: ${spec.printableMm}mm !important;
    padding: ${padMm}mm !important;
    font-size: ${fontPx}px !important;
  }
  .printable-ticket-copy .receipt-logo {
    filter: ${contrastFilter} !important;
  }
}
`;
  document.head.appendChild(style);
}

export function printThermalTicket(config: TicketConfig): void {
  applyThermalPrintStyles(config);
  window.print();
}
