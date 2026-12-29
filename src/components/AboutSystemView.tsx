import React from 'react';
import {
  ClipboardCheck,
  DollarSign,
  FileSpreadsheet,
  HardDrive,
  MessageCircle,
  Phone,
  Printer,
  Scale,
  ShieldCheck,
  UserCheck,
  DatabaseBackup,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { PromoFlyerCard } from './PromoFlyerCard';

export const CREATOR_NAME = 'Felix Lucena';
export const CREATOR_PHONE_DISPLAY = '+58 414-4803062';
export const CREATOR_PHONE_TEL = 'tel:+584144803062';
export const CREATOR_WHATSAPP_URL = 'https://wa.me/584144803062';

const SYSTEM_BENEFITS: Array<{
  title: string;
  description: string;
  icon: React.FC<{ className?: string }>;
}> = [
  {
    title: '100% local y sin internet',
    description:
      'Funciona directamente en el equipo donde se instala y guarda datos, precios y configuraciones de forma local.',
    icon: HardDrive,
  },
  {
    title: 'Báscula, compras y ventas rápidas',
    description:
      'Pesaje ágil con cálculo de tara, totales en bolívares (Bs) y dólares ($), y actualización automática del inventario.',
    icon: Scale,
  },
  {
    title: 'Precio del dólar fijo',
    description:
      'Ajuste inmediato desde la pantalla inicial o la barra superior; conserva ese valor hasta realizar un nuevo ajuste.',
    icon: DollarSign,
  },
  {
    title: 'Impresión térmica de 58, 80 y 110 mm',
    description:
      'Recibos y cierres totalmente configurables para tickera térmica, descarga en imagen PNG o PDF y envío por WhatsApp.',
    icon: Printer,
  },
  {
    title: 'Cierre diario (Z / X)',
    description:
      'Arqueo completo de compras, ventas, gastos y movimiento de caja diario listo para imprimir y controlar cada jornada.',
    icon: ClipboardCheck,
  },
  {
    title: 'Reportes financieros en Excel',
    description:
      'Resumen financiero descargable en formato .xlsx diario, semanal o mensual para llevar el control administrativo.',
    icon: FileSpreadsheet,
  },
  {
    title: 'Perfiles de acceso y seguridad',
    description:
      'Perfil Admin con acceso total y hasta 12 usuarios operadores con clave propia y acceso restringido a datos de empresa y logo.',
    icon: ShieldCheck,
  },
  {
    title: 'Respaldos y bajo consumo',
    description:
      'Exportación y restauración en archivo .json para proteger tu información, optimizado para PCs de bajos recursos.',
    icon: DatabaseBackup,
  },
];

interface AboutSystemContentProps {
  businessName: string;
  companyLogo: string | null;
  compact?: boolean;
}

export const AboutSystemContent: React.FC<AboutSystemContentProps> = ({
  businessName,
  companyLogo,
  compact = false,
}) => {
  return (
    <div className={compact ? 'space-y-4' : 'space-y-6'}>
      {/* Hero Identity Card */}
      <section className="rounded-2xl bg-[#0F172A] text-white p-5 sm:p-7 border border-slate-800 flex flex-col sm:flex-row sm:items-center gap-5">
        <div className="flex items-center gap-4 min-w-0 flex-1">
          <img
            src={companyLogo || '/assets/aistudio/image_4743df02_d073585a.jpg'}
            alt={businessName}
            className={`w-20 h-20 rounded-2xl shrink-0 ${
              companyLogo ? 'object-contain bg-white p-1.5' : 'object-cover bg-[#111723] border border-slate-700'
            }`}
          />
          <div className="min-w-0">
            <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight leading-none truncate">
              {businessName}
            </h2>
            <p className="text-sm text-slate-300 mt-1.5">
              Sistema local de gestión para reciclaje, báscula, inventario y cierre diario.
            </p>
            <div className="mt-2 inline-flex items-center gap-2 text-xs font-semibold text-emerald-400">
              <span>Versión 1.0.0</span>
              <span className="text-slate-600">·</span>
              <span>Operación local en el equipo</span>
            </div>
          </div>
        </div>
      </section>

      {/* Creator & Contact Card */}
      <section className="rounded-2xl bg-white border border-slate-200 p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5 min-w-0">
            <div className="w-11 h-11 rounded-xl bg-orange-50 border border-orange-200 flex items-center justify-center shrink-0">
              <UserCheck className="w-5 h-5 text-[#C2410C]" />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Creador del sistema
              </div>
              <div className="font-display text-2xl sm:text-3xl font-bold text-slate-900 leading-tight">
                {CREATOR_NAME}
              </div>
              <p className="text-sm text-slate-600 mt-1">
                Para soporte, consultas, mejoras o asistencia técnica, comunícate al número telefónico:{' '}
                <a
                  href={CREATOR_PHONE_TEL}
                  className="font-mono font-bold text-slate-900 hover:text-[#C2410C] whitespace-nowrap underline decoration-slate-300 underline-offset-2"
                >
                  {CREATOR_PHONE_DISPLAY}
                </a>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap sm:flex-nowrap gap-2.5 shrink-0">
            <a
              href={CREATOR_PHONE_TEL}
              className="min-h-[44px] flex-1 sm:flex-none px-4 inline-flex items-center justify-center gap-2 rounded-xl bg-[#0F172A] hover:bg-slate-800 text-xs font-bold text-white transition-colors whitespace-nowrap"
            >
              <Phone className="w-4 h-4" />
              <span>Llamar</span>
            </a>
            <a
              href={CREATOR_WHATSAPP_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[44px] flex-1 sm:flex-none px-4 inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-xs font-bold text-white transition-colors whitespace-nowrap"
            >
              <MessageCircle className="w-4 h-4" />
              <span>WhatsApp</span>
            </a>
          </div>
        </div>
      </section>

      {/* Benefits Summary */}
      <section className="space-y-3">
        <div>
          <h3 className="font-display text-2xl font-bold text-slate-900">
            Bondades del sistema
          </h3>
          <p className="text-xs text-slate-600">
            Resumen de las principales herramientas diseñadas para agilizar el trabajo diario en el patio.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {SYSTEM_BENEFITS.map((item) => {
            const Icon = item.icon;
            return (
              <article
                key={item.title}
                className="rounded-xl bg-white border border-slate-200 p-4 flex items-start gap-3.5"
              >
                <div className="w-9 h-9 rounded-lg bg-slate-100 text-[#C2410C] flex items-center justify-center shrink-0">
                  <Icon className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <h4 className="text-sm font-bold text-slate-900 leading-snug">
                    {item.title}
                  </h4>
                  <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                    {item.description}
                  </p>
                </div>
              </article>
            );
          })}
        </div>
      </section>
    </div>
  );
};

export const AboutSystemView: React.FC = () => {
  const { settings, companyLogo } = useApp();
  return (
    <div className="space-y-6">
      <AboutSystemContent
        businessName={settings?.businessName || 'ChatarraApp'}
        companyLogo={companyLogo}
      />
      <PromoFlyerCard />
    </div>
  );
};
