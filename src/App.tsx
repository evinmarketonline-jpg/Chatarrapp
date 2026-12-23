import React, { useState } from 'react';
import {
  BarChart3,
  ClipboardCheck,
  Layers,
  Menu,
  Package,
  Receipt,
  Scale,
  ShieldCheck,
  ShoppingCart,
  Truck,
  User,
  UserRoundCog,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { AppProvider, useApp } from './context/AppContext';
import { AccessGateView } from './components/AccessGateView';
import { ScaleView } from './components/ScaleView';
import { ReceiptsView } from './components/ReceiptsView';
import { DailyCloseView } from './components/DailyCloseView';
import { InventoryView } from './components/InventoryView';
import { MaterialsView } from './components/MaterialsView';
import { ContactsView } from './components/ContactsView';
import { CashExpensesView } from './components/CashExpensesView';
import { DashboardView } from './components/DashboardView';
import { PWAInstallButton } from './components/PWAInstallButton';
import { OfflineIndicator } from './components/OfflineIndicator';
import type { AppSection } from './types/models';

const NAV_ITEMS: Array<{ id: AppSection; label: string; shortLabel: string; icon: React.FC<{ className?: string }> }> = [
  { id: 'bascula', label: 'Báscula', shortLabel: 'Báscula', icon: Scale },
  { id: 'compras', label: 'Compra de Material', shortLabel: 'Comprar', icon: ShoppingCart },
  { id: 'ventas', label: 'Ventas / Despacho', shortLabel: 'Ventas', icon: Truck },
  { id: 'recibos', label: 'Recibos Digitales', shortLabel: 'Recibos', icon: Receipt },
  { id: 'cierre', label: 'Cierre Diario', shortLabel: 'Cierre', icon: ClipboardCheck },
  { id: 'inventario', label: 'Inventario Patio', shortLabel: 'Stock', icon: Package },
  { id: 'materiales', label: 'Materiales y Precios', shortLabel: 'Precios', icon: Layers },
  { id: 'contactos', label: 'Clientes y Proveedores', shortLabel: 'Contactos', icon: Users },
  { id: 'caja', label: 'Caja y Gastos', shortLabel: 'Caja', icon: Wallet },
  { id: 'panel', label: 'Panel Administrativo', shortLabel: 'Panel', icon: BarChart3 },
];

const Shell: React.FC = () => {
  const {
    settings,
    companyLogo,
    accessProfiles,
    activeAccessProfile,
    unlockAccessProfile,
    setupOperatorProfile,
    lockAccessProfile,
    saveSettings,
    toast,
    clearToast,
  } = useApp();
  const [section, setSection] = useState<AppSection>('bascula');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [rateModalOpen, setRateModalOpen] = useState(false);
  const [rateDraft, setRateDraft] = useState('');
  const [savingRate, setSavingRate] = useState(false);

  if (!activeAccessProfile) {
    return (
      <AccessGateView
        businessName={settings?.businessName || 'ChatarraApp'}
        companyLogo={companyLogo}
        profiles={accessProfiles}
        onUnlock={unlockAccessProfile}
        onSetupOperator={setupOperatorProfile}
      />
    );
  }

  const currentItem = NAV_ITEMS.find((i) => i.id === section) || NAV_ITEMS[0];
  const currentRate = settings?.exchangeRateBsPerUsd || 90;

  const openRateModal = () => {
    setRateDraft(String(currentRate));
    setRateModalOpen(true);
  };

  const handleSaveRate = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = parseFloat(rateDraft);
    if (!Number.isFinite(parsed) || parsed <= 0) return;
    setSavingRate(true);
    try {
      await saveSettings({ exchangeRateBsPerUsd: parsed });
      setRateModalOpen(false);
    } finally {
      setSavingRate(false);
    }
  };

  const navigate = (next: AppSection) => {
    setSection(next);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const renderContent = () => {
    switch (section) {
      case 'bascula':
        return <ScaleView key="bascula" mode="compra" allowModeSwitch />;
      case 'compras':
        return <ScaleView key="compra-material" mode="compra" />;
      case 'ventas':
        return <ScaleView key="venta" mode="venta" />;
      case 'recibos':
        return <ReceiptsView />;
      case 'cierre':
        return <DailyCloseView />;
      case 'inventario':
        return <InventoryView />;
      case 'materiales':
        return <MaterialsView />;
      case 'contactos':
        return <ContactsView />;
      case 'caja':
        return <CashExpensesView />;
      case 'panel':
        return <DashboardView />;
      default:
        return <ScaleView key="bascula" mode="compra" allowModeSwitch />;
    }
  };

  return (
    <div className="min-h-screen bg-[#F4F5F7] text-[#0F172A] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 bg-[#0F172A] text-white z-30">
        <div className="h-16 px-5 flex items-center gap-2.5 border-b border-slate-800 shrink-0">
          {companyLogo ? (
            <img
              src={companyLogo}
              alt={settings?.businessName || 'Logo'}
              className="w-8 h-8 rounded-lg object-contain bg-white p-0.5 shrink-0"
            />
          ) : (
            <div className="w-8 h-8 rounded-lg bg-[#C2410C] flex items-center justify-center shrink-0">
              <Scale className="w-4 h-4 text-white" />
            </div>
          )}
          <span className="font-display text-2xl font-bold tracking-tight whitespace-nowrap truncate">
            {settings?.businessName || 'ChatarraApp'}
          </span>
        </div>

        <nav className="flex-1 overflow-y-auto p-3 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = section === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => navigate(item.id)}
                className={`w-full min-h-[44px] px-3 py-2.5 rounded-lg flex items-center gap-3 text-sm font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#C2410C] text-white font-semibold'
                    : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-800 space-y-2.5 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                activeAccessProfile.role === 'admin'
                  ? 'bg-[#C2410C] text-white'
                  : 'bg-slate-800 text-slate-200'
              }`}
            >
              {activeAccessProfile.role === 'admin' ? (
                <ShieldCheck className="w-4 h-4" />
              ) : (
                <User className="w-4 h-4" />
              )}
            </div>
            <div className="min-w-0">
              <div className="text-xs font-bold text-white truncate">
                {activeAccessProfile.name}
              </div>
              <div className="text-[11px] text-slate-400 truncate">
                {activeAccessProfile.role === 'admin' ? 'Administrador' : 'Usuario operador'}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={lockAccessProfile}
            className="w-full min-h-[40px] inline-flex items-center justify-center gap-2 rounded-lg bg-[#C2410C] hover:bg-orange-700 text-xs font-bold text-white transition-colors"
          >
            <UserRoundCog className="w-3.5 h-3.5" />
            <span>Cambiar perfil</span>
          </button>
          <div className="text-[11px] text-slate-400 text-center">
            Modo local · Datos en este equipo
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        {/* Top Bar (compact 52-60px for 15% mobile cap) */}
        <header className="sticky top-0 z-20 h-[56px] bg-white/95 backdrop-blur-md border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <h1 className="font-display text-2xl sm:text-[26px] font-bold tracking-tight text-slate-900 truncate">
              {currentItem.label}
            </h1>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={openRateModal}
              className="min-h-[40px] px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 border border-slate-200 text-xs font-mono tabular-nums font-bold text-slate-900 whitespace-nowrap transition-colors"
              title="Actualizar tasa del día"
            >
              Bs {currentRate.toFixed(2)} / $
            </button>
            <div className="hidden sm:block">
              <PWAInstallButton />
            </div>
          </div>
        </header>

        {/* Scrollable Workspace */}
        <main className="flex-1 p-4 sm:p-6 pb-24 lg:pb-8 max-w-[1440px] w-full mx-auto">
          {renderContent()}
        </main>
      </div>

      {/* Mobile Bottom Navigation Bar (thumb-zone, 62px) */}
      <nav
        aria-label="Navegación principal"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-30 bg-white/95 backdrop-blur-md border-t border-slate-200 pb-safe"
      >
        <div className="grid grid-cols-5 h-[62px]">
          {(['bascula', 'compras', 'ventas', 'recibos'] as AppSection[]).map((id) => {
            const item = NAV_ITEMS.find((n) => n.id === id)!;
            const Icon = item.icon;
            const active = section === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => navigate(id)}
                className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold transition-colors ${
                  active ? 'text-[#C2410C]' : 'text-slate-500'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span className="truncate">{item.shortLabel}</span>
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold transition-colors ${
              ['cierre', 'inventario', 'materiales', 'contactos', 'caja', 'panel'].includes(section)
                ? 'text-[#C2410C]'
                : 'text-slate-500'
            }`}
          >
            <Menu className="w-5 h-5" />
            <span>Más</span>
          </button>
        </div>
      </nav>

      {/* Mobile Drawer ("Más" Menu) */}
      {mobileMenuOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex items-end bg-black/60">
          <div className="w-full bg-white rounded-t-2xl p-5 space-y-4 pb-safe max-h-[85vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <div className="font-display text-2xl font-bold text-slate-900">Más módulos</div>
              <button
                type="button"
                aria-label="Cerrar menú"
                onClick={() => setMobileMenuOpen(false)}
                className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-lg hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              {NAV_ITEMS.filter((i) => ['cierre', 'inventario', 'materiales', 'contactos', 'caja', 'panel'].includes(i.id)).map((item) => {
                const Icon = item.icon;
                const active = section === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => navigate(item.id)}
                    className={`min-h-[64px] p-3.5 rounded-xl border text-left flex flex-col gap-2 ${
                      active
                        ? 'bg-[#0F172A] border-[#0F172A] text-white'
                        : 'bg-slate-50 border-slate-200 text-slate-900'
                    }`}
                  >
                    <Icon className="w-5 h-5" />
                    <span className="text-xs font-semibold">{item.label}</span>
                  </button>
                );
              })}
            </div>
            <div className="pt-3 border-t border-slate-200 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <div
                    className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                      activeAccessProfile.role === 'admin'
                        ? 'bg-[#C2410C] text-white'
                        : 'bg-slate-200 text-slate-700'
                    }`}
                  >
                    {activeAccessProfile.role === 'admin' ? (
                      <ShieldCheck className="w-4 h-4" />
                    ) : (
                      <User className="w-4 h-4" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-slate-900 truncate">
                      {activeAccessProfile.name}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      {activeAccessProfile.role === 'admin' ? 'Administrador' : 'Usuario operador'}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    lockAccessProfile();
                  }}
                  className="min-h-[40px] inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 text-xs font-semibold text-white shrink-0"
                >
                  <UserRoundCog className="w-3.5 h-3.5" />
                  <span>Cambiar</span>
                </button>
              </div>
              <div className="flex items-center justify-between gap-2">
                <PWAInstallButton />
                <span className="text-[11px] text-slate-500">Modo local</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Daily Exchange Rate Quick Modal */}
      {rateModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <form
            onSubmit={handleSaveRate}
            className="w-full max-w-xs bg-white rounded-xl border border-slate-200 p-5 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-2xl font-bold text-slate-900">Tasa del día</h3>
              <button
                type="button"
                aria-label="Cerrar"
                onClick={() => setRateModalOpen(false)}
                className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-lg hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <label className="block">
              <span className="text-xs font-semibold text-slate-700">Bolívares por 1 USD (Bs / $)</span>
              <input
                type="number"
                inputMode="decimal"
                step="any"
                min="0.01"
                required
                autoFocus
                value={rateDraft}
                onChange={(e) => setRateDraft(e.target.value)}
                className="mt-1 w-full min-h-[52px] rounded-lg border border-slate-300 px-3 font-mono tabular-nums text-2xl font-bold text-slate-900"
              />
            </label>
            <button
              type="submit"
              disabled={savingRate}
              className="w-full min-h-[46px] rounded-lg bg-[#C2410C] text-sm font-bold text-white hover:bg-orange-800 disabled:opacity-60"
            >
              {savingRate ? 'Guardando...' : 'Actualizar tasa'}
            </button>
          </form>
        </div>
      )}

      {/* Toast Feedback */}
      {toast && (
        <div
          role="status"
          onClick={clearToast}
          className={`fixed top-16 right-4 z-50 max-w-xs px-4 py-3 rounded-lg text-xs font-semibold text-white cursor-pointer border ${
            toast.tone === 'error'
              ? 'bg-red-700 border-red-800'
              : 'bg-[#0F172A] border-slate-700'
          }`}
        >
          {toast.message}
        </div>
      )}

      <OfflineIndicator />
    </div>
  );
};

export default function App() {
  return (
    <AppProvider>
      <Shell />
    </AppProvider>
  );
}
