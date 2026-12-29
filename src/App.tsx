import React, { useEffect, useRef, useState } from 'react';
import {
  BarChart3,
  ClipboardCheck,
  Info,
  Layers,
  Menu,
  Package,
  PanelLeft,
  PanelLeftClose,
  Power,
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
import { ExitConfirmModal } from './components/ExitConfirmModal';
import { ScaleView } from './components/ScaleView';
import { ReceiptsView } from './components/ReceiptsView';
import { DailyCloseView } from './components/DailyCloseView';
import { InventoryView } from './components/InventoryView';
import { MaterialsView } from './components/MaterialsView';
import { ContactsView } from './components/ContactsView';
import { CashExpensesView } from './components/CashExpensesView';
import { DashboardView } from './components/DashboardView';
import { AboutSystemView } from './components/AboutSystemView';
import { PWAInstallButton } from './components/PWAInstallButton';
import { OfflineIndicator } from './components/OfflineIndicator';
import { isDesktopApp, requestCloseApp } from './lib/desktopApp';
import { formatDateTime } from './lib/format';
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
  { id: 'acerca', label: 'Acerca del Sistema', shortLabel: 'Acerca', icon: Info },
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
  const [exitConfirmOpen, setExitConfirmOpen] = useState(false);
  const [appClosed, setAppClosed] = useState(false);
  const [sidebarPinned, setSidebarPinned] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem('chatarraapp_sidebar_pinned') === '1';
    } catch {
      return false;
    }
  });
  const [sidebarHovered, setSidebarHovered] = useState(false);
  const retractTimerRef = useRef<number | null>(null);

  const sidebarExpanded = sidebarPinned || sidebarHovered;
  const desktopMode = isDesktopApp();
  const currentRate = settings?.exchangeRateBsPerUsd || 90;

  useEffect(() => {
    return () => {
      if (retractTimerRef.current !== null) {
        window.clearTimeout(retractTimerRef.current);
      }
    };
  }, []);

  const clearRetractTimer = () => {
    if (retractTimerRef.current !== null) {
      window.clearTimeout(retractTimerRef.current);
      retractTimerRef.current = null;
    }
  };

  const handleSidebarEnter = () => {
    clearRetractTimer();
    setSidebarHovered(true);
  };

  const handleSidebarLeave = () => {
    clearRetractTimer();
    retractTimerRef.current = window.setTimeout(() => {
      setSidebarHovered(false);
    }, 240);
  };

  const toggleSidebarPinned = () => {
    clearRetractTimer();
    setSidebarPinned((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem('chatarraapp_sidebar_pinned', next ? '1' : '0');
      } catch {
        // ignore storage errors
      }
      if (!next) {
        setSidebarHovered(false);
      }
      return next;
    });
  };

  const handleConfirmExit = () => {
    setExitConfirmOpen(false);
    setMobileMenuOpen(false);
    lockAccessProfile();
    const closedByHost = requestCloseApp();
    if (!closedByHost) {
      setAppClosed(true);
    }
  };

  const handleUpdateExchangeRate = async (nextRate: number) => {
    await saveSettings({ exchangeRateBsPerUsd: nextRate });
  };

  if (appClosed) {
    return (
      <div className="min-h-screen bg-[#0F172A] text-white flex items-center justify-center p-6">
        <div className="w-full max-w-sm rounded-2xl bg-slate-900 border border-slate-700 p-7 text-center space-y-5 shadow-2xl">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-slate-800 border border-slate-700 flex items-center justify-center">
            <Power className="w-7 h-7 text-red-400" />
          </div>
          <div className="space-y-1.5">
            <h1 className="font-display text-3xl font-bold tracking-tight">
              Aplicación cerrada
            </h1>
            <p className="text-sm text-slate-300 leading-relaxed">
              Tu sesión se cerró correctamente. Todos los datos y el precio del dólar (
              <span className="font-mono font-bold text-white">Bs {currentRate.toFixed(2)} / $</span>
              ) siguen guardados en este equipo.
            </p>
          </div>
          <p className="text-xs text-slate-400">
            Ya puedes cerrar esta ventana o volver a entrar cuando lo necesites.
          </p>
          <button
            type="button"
            onClick={() => setAppClosed(false)}
            className="w-full min-h-[48px] rounded-xl bg-[#C2410C] hover:bg-orange-700 text-sm font-bold text-white transition-colors"
          >
            Volver a abrir
          </button>
        </div>
      </div>
    );
  }

  if (!activeAccessProfile) {
    return (
      <>
        <AccessGateView
          businessName={settings?.businessName || 'ChatarraApp'}
          companyLogo={companyLogo}
          profiles={accessProfiles}
          exchangeRate={currentRate}
          exchangeRateUpdatedAt={settings?.exchangeRateUpdatedAt}
          onUpdateExchangeRate={handleUpdateExchangeRate}
          onRequestExit={() => setExitConfirmOpen(true)}
          onUnlock={unlockAccessProfile}
          onSetupOperator={setupOperatorProfile}
        />
        <ExitConfirmModal
          open={exitConfirmOpen}
          isDesktop={desktopMode}
          onCancel={() => setExitConfirmOpen(false)}
          onConfirm={handleConfirmExit}
        />
        {toast && (
          <div
            role="status"
            onClick={clearToast}
            className={`fixed top-4 right-4 z-[70] max-w-xs px-4 py-3 rounded-lg text-xs font-semibold text-white cursor-pointer border ${
              toast.tone === 'error'
                ? 'bg-red-700 border-red-800'
                : 'bg-[#0F172A] border-slate-700'
            }`}
          >
            {toast.message}
          </div>
        )}
      </>
    );
  }

  const currentItem = NAV_ITEMS.find((i) => i.id === section) || NAV_ITEMS[0];

  const openRateModal = () => {
    setRateDraft(String(currentRate));
    setRateModalOpen(true);
  };

  const handleSaveRate = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = parseFloat(rateDraft.trim().replace(',', '.'));
    if (!Number.isFinite(parsed) || parsed <= 0 || parsed > 1000000) return;
    setSavingRate(true);
    try {
      await handleUpdateExchangeRate(parsed);
      setRateModalOpen(false);
    } finally {
      setSavingRate(false);
    }
  };

  const navigate = (next: AppSection) => {
    setSection(next);
    setMobileMenuOpen(false);
    if (!sidebarPinned) {
      clearRetractTimer();
      setSidebarHovered(false);
    }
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
      case 'acerca':
        return <AboutSystemView />;
      default:
        return <ScaleView key="bascula" mode="compra" allowModeSwitch />;
    }
  };

  return (
    <div className="min-h-screen bg-[#F4F5F7] text-[#0F172A] flex">
      {/* Desktop Retractable Sidebar */}
      <aside
        aria-label="Menú lateral"
        onMouseEnter={handleSidebarEnter}
        onMouseLeave={handleSidebarLeave}
        className={`hidden lg:flex lg:flex-col lg:fixed lg:inset-y-0 bg-[#0F172A] text-white z-30 overflow-hidden transition-[width,box-shadow] duration-200 ease-out ${
          sidebarExpanded ? 'lg:w-64' : 'lg:w-[68px]'
        } ${sidebarHovered && !sidebarPinned ? 'shadow-2xl' : ''}`}
      >
        <div
          className={`h-16 flex items-center border-b border-slate-800 shrink-0 ${
            sidebarExpanded ? 'px-4 justify-between gap-2' : 'px-0 justify-center'
          }`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <img
              src={companyLogo || '/assets/aistudio/image_4743df02_8490b180.png'}
              alt={settings?.businessName || 'ChatarraApp'}
              className={`w-9 h-9 rounded-lg object-contain shrink-0 ${
                companyLogo ? 'bg-white p-0.5' : 'bg-[#0F172A] border border-slate-700 p-0.5'
              }`}
            />
            {sidebarExpanded && (
              <span className="font-display text-2xl font-bold tracking-tight whitespace-nowrap truncate">
                {settings?.businessName || 'ChatarraApp'}
              </span>
            )}
          </div>
          {sidebarExpanded && (
            <button
              type="button"
              onClick={toggleSidebarPinned}
              title={sidebarPinned ? 'Contraer menú al no usarlo' : 'Fijar menú abierto'}
              aria-label={sidebarPinned ? 'Contraer menú al no usarlo' : 'Fijar menú abierto'}
              className="w-8 h-8 rounded-lg inline-flex items-center justify-center text-slate-400 hover:text-white hover:bg-slate-800 shrink-0 transition-colors"
            >
              {sidebarPinned ? (
                <PanelLeftClose className="w-4 h-4" />
              ) : (
                <PanelLeft className="w-4 h-4" />
              )}
            </button>
          )}
        </div>

        <nav className={`flex-1 overflow-y-auto overflow-x-hidden py-3 space-y-1 ${sidebarExpanded ? 'px-3' : 'px-2.5'}`}>
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = section === item.id;
            return (
              <button
                key={item.id}
                type="button"
                title={item.label}
                aria-label={item.label}
                onClick={() => navigate(item.id)}
                className={`w-full min-h-[44px] rounded-lg flex items-center text-sm font-medium transition-colors whitespace-nowrap ${
                  sidebarExpanded ? 'px-3 gap-3 justify-start' : 'px-0 justify-center'
                } ${
                  active
                    ? 'bg-[#C2410C] text-white font-semibold'
                    : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                {sidebarExpanded && <span className="truncate">{item.label}</span>}
              </button>
            );
          })}
        </nav>

        <div className={`border-t border-slate-800 space-y-2.5 shrink-0 ${sidebarExpanded ? 'p-4' : 'p-2.5'}`}>
          <div
            className={`flex items-center min-w-0 ${
              sidebarExpanded ? 'gap-2.5 justify-start' : 'justify-center'
            }`}
            title={`${activeAccessProfile.name} (${
              activeAccessProfile.role === 'admin' ? 'Administrador' : 'Usuario operador'
            })`}
          >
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
            {sidebarExpanded && (
              <div className="min-w-0">
                <div className="text-xs font-bold text-white truncate">
                  {activeAccessProfile.name}
                </div>
                <div className="text-[11px] text-slate-400 truncate">
                  {activeAccessProfile.role === 'admin' ? 'Administrador' : 'Usuario operador'}
                </div>
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={lockAccessProfile}
            title="Cambiar perfil"
            aria-label="Cambiar perfil"
            className={`w-full min-h-[40px] inline-flex items-center justify-center rounded-lg bg-[#C2410C] hover:bg-orange-700 text-xs font-bold text-white transition-colors ${
              sidebarExpanded ? 'gap-2 px-3' : 'px-0'
            }`}
          >
            <UserRoundCog className="w-3.5 h-3.5 shrink-0" />
            {sidebarExpanded && <span className="truncate">Cambiar perfil</span>}
          </button>
          <button
            type="button"
            onClick={() => setExitConfirmOpen(true)}
            title="Salir y cerrar"
            aria-label="Salir y cerrar"
            className={`w-full min-h-[40px] inline-flex items-center justify-center rounded-lg border border-red-500/40 bg-red-600/15 hover:bg-red-600 text-xs font-bold text-red-200 hover:text-white transition-colors ${
              sidebarExpanded ? 'gap-2 px-3' : 'px-0'
            }`}
          >
            <Power className="w-3.5 h-3.5 shrink-0" />
            {sidebarExpanded && <span className="truncate">Salir y cerrar</span>}
          </button>
          {sidebarExpanded && (
            <div className="text-[11px] text-slate-400 text-center whitespace-nowrap truncate">
              Versión 1.2 · Modo local
            </div>
          )}
        </div>
      </aside>

      {/* Main Content Area */}
      <div
        className={`flex-1 flex flex-col min-w-0 transition-[padding-left] duration-200 ease-out ${
          sidebarPinned ? 'lg:pl-64' : 'lg:pl-[68px]'
        }`}
      >
        {/* Top Bar (compact 52-60px for 15% mobile cap) */}
        <header className="sticky top-0 z-20 h-[56px] bg-white/95 backdrop-blur-md border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={toggleSidebarPinned}
              title={sidebarPinned ? 'Contraer menú lateral' : 'Fijar menú lateral abierto'}
              aria-label={sidebarPinned ? 'Contraer menú lateral' : 'Fijar menú lateral abierto'}
              className="hidden lg:inline-flex min-h-[38px] min-w-[38px] items-center justify-center rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-200 text-slate-700 transition-colors shrink-0"
            >
              {sidebarPinned ? (
                <PanelLeftClose className="w-4 h-4" />
              ) : (
                <PanelLeft className="w-4 h-4" />
              )}
            </button>
            <h1 className="font-display text-2xl sm:text-[26px] font-bold tracking-tight text-slate-900 truncate">
              {currentItem.label}
            </h1>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={openRateModal}
              className="min-h-[40px] px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 border border-slate-200 text-xs font-mono tabular-nums font-bold text-slate-900 whitespace-nowrap transition-colors"
              title="Ajustar precio del dólar (fijo hasta nuevo ajuste)"
            >
              Bs {currentRate.toFixed(2)} / $
            </button>
            <div className="hidden sm:block">
              <PWAInstallButton />
            </div>
            <button
              type="button"
              onClick={() => setExitConfirmOpen(true)}
              className="min-h-[40px] inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 hover:bg-red-600 px-3 text-xs font-bold text-red-700 hover:text-white transition-colors whitespace-nowrap"
              title="Salir y cerrar la aplicación"
            >
              <Power className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Salir</span>
            </button>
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
              ['cierre', 'inventario', 'materiales', 'contactos', 'caja', 'panel', 'acerca'].includes(section)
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
              {NAV_ITEMS.filter((i) => ['cierre', 'inventario', 'materiales', 'contactos', 'caja', 'panel', 'acerca'].includes(i.id)).map((item) => {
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
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  setExitConfirmOpen(true);
                }}
                className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-red-600 hover:bg-red-700 text-xs font-bold text-white transition-colors"
              >
                <Power className="w-4 h-4" />
                <span>Salir y cerrar la app</span>
              </button>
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
            <p className="text-xs text-slate-600 leading-relaxed">
              Este valor se mantiene fijo en este equipo hasta que hagas un nuevo ajuste.
              {settings?.exchangeRateUpdatedAt && (
                <span className="block text-[11px] text-slate-500 mt-1">
                  Último ajuste: {formatDateTime(settings.exchangeRateUpdatedAt)}
                </span>
              )}
            </p>
            <label className="block">
              <span className="text-xs font-semibold text-slate-700">Bolívares por 1 USD (Bs / $)</span>
              <input
                type="text"
                inputMode="decimal"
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

      <ExitConfirmModal
        open={exitConfirmOpen}
        isDesktop={desktopMode}
        onCancel={() => setExitConfirmOpen(false)}
        onConfirm={handleConfirmExit}
      />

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
