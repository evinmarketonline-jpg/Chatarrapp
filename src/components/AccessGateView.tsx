import React, { useEffect, useState } from 'react';
import {
  Delete,
  DollarSign,
  Eye,
  EyeOff,
  Info,
  Lock,
  LogOut,
  Pencil,
  Power,
  Scale,
  ShieldCheck,
  User,
  UserPlus,
  X,
} from 'lucide-react';
import {
  MAX_PASSCODE_LENGTH,
  MAX_PROFILE_NAME_LENGTH,
  MIN_PASSCODE_LENGTH,
  type AccessProfileRecord,
} from '../lib/accessProfiles';
import { AboutSystemContent } from './AboutSystemView';
import { formatDateTime } from '../lib/format';
import type { DateLike } from '../types/models';

interface AccessGateViewProps {
  businessName: string;
  companyLogo: string | null;
  profiles: AccessProfileRecord[];
  exchangeRate: number;
  exchangeRateUpdatedAt?: DateLike;
  onUpdateExchangeRate: (rate: number) => Promise<void>;
  onRequestExit: () => void;
  onUnlock: (profileId: string, passcode: string) => Promise<{ ok: boolean; error?: string }>;
  onSetupOperator: (
    profileId: string,
    name: string,
    passcode: string
  ) => Promise<{ ok: boolean; error?: string }>;
  onGoogleSignOut?: () => Promise<void>;
}

const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_MS = 30_000;

export const AccessGateView: React.FC<AccessGateViewProps> = ({
  businessName,
  companyLogo,
  profiles,
  exchangeRate,
  exchangeRateUpdatedAt,
  onUpdateExchangeRate,
  onRequestExit,
  onUnlock,
  onSetupOperator,
  onGoogleSignOut,
}) => {
  const [selected, setSelected] = useState<AccessProfileRecord | null>(null);
  const [passcode, setPasscode] = useState('');
  const [showPasscode, setShowPasscode] = useState(false);

  // Dollar rate quick-adjust modal state on initial screen
  const [rateModalOpen, setRateModalOpen] = useState(false);
  const [rateDraft, setRateDraft] = useState('');
  const [rateError, setRateError] = useState('');
  const [savingRate, setSavingRate] = useState(false);
  const [aboutOpen, setAboutOpen] = useState(false);

  // First-time setup fields for unconfigured operator slot
  const [setupName, setSetupName] = useState('');
  const [setupPasscode, setSetupPasscode] = useState('');
  const [setupConfirm, setSetupConfirm] = useState('');

  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Simple client-side brute-force throttle on shared tablet/phone
  const [failedAttempts, setFailedAttempts] = useState(0);
  const [lockoutUntil, setLockoutUntil] = useState<number | null>(null);
  const [remainingSec, setRemainingSec] = useState(0);

  useEffect(() => {
    if (!lockoutUntil) {
      setRemainingSec(0);
      return;
    }
    const tick = () => {
      const diff = Math.ceil((lockoutUntil - Date.now()) / 1000);
      if (diff <= 0) {
        setLockoutUntil(null);
        setFailedAttempts(0);
        setRemainingSec(0);
      } else {
        setRemainingSec(diff);
      }
    };
    tick();
    const timer = window.setInterval(tick, 500);
    return () => window.clearInterval(timer);
  }, [lockoutUntil]);

  const adminProfile = profiles.find((p) => p.role === 'admin') || null;
  const operatorProfiles = profiles.filter((p) => p.role === 'usuario');

  const openProfile = (profile: AccessProfileRecord) => {
    if (!profile.active) return;
    setSelected(profile);
    setPasscode('');
    setShowPasscode(false);
    setSetupName('');
    setSetupPasscode('');
    setSetupConfirm('');
    setError('');
  };

  const closeModal = () => {
    setSelected(null);
    setPasscode('');
    setSetupName('');
    setSetupPasscode('');
    setSetupConfirm('');
    setError('');
  };

  const openRateModal = () => {
    setRateDraft(String(exchangeRate));
    setRateError('');
    setRateModalOpen(true);
  };

  const handleSaveRate = async (e: React.FormEvent) => {
    e.preventDefault();
    const normalized = rateDraft.trim().replace(',', '.');
    const parsed = parseFloat(normalized);
    if (!Number.isFinite(parsed) || parsed <= 0 || parsed > 1000000) {
      setRateError('Ingresa un valor válido mayor a 0.');
      return;
    }
    setSavingRate(true);
    setRateError('');
    try {
      await onUpdateExchangeRate(parsed);
      setRateModalOpen(false);
    } catch {
      setRateError('No se pudo guardar el precio del dólar.');
    } finally {
      setSavingRate(false);
    }
  };

  const handleDigitTap = (digit: string) => {
    if (remainingSec > 0) return;
    setError('');
    setPasscode((prev) => (prev.length < MAX_PASSCODE_LENGTH ? prev + digit : prev));
  };

  const handleBackspace = () => {
    setError('');
    setPasscode((prev) => prev.slice(0, -1));
  };

  const handleUnlockSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected || remainingSec > 0) return;
    if (!passcode.trim()) {
      setError('Ingresa tu clave de acceso.');
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      const res = await onUnlock(selected.id, passcode);
      if (!res.ok) {
        const nextFails = failedAttempts + 1;
        setFailedAttempts(nextFails);
        setPasscode('');
        if (nextFails >= MAX_FAILED_ATTEMPTS) {
          setLockoutUntil(Date.now() + LOCKOUT_MS);
          setError('Demasiados intentos fallidos. Espera 30 segundos.');
        } else {
          setError(res.error || 'Clave incorrecta.');
        }
      } else {
        setFailedAttempts(0);
        setLockoutUntil(null);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleSetupSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    const trimmedName = setupName.trim();
    if (!trimmedName) {
      setError('Escribe tu nombre para este perfil.');
      return;
    }
    if (setupPasscode.length < MIN_PASSCODE_LENGTH) {
      setError(`La clave debe tener al menos ${MIN_PASSCODE_LENGTH} caracteres.`);
      return;
    }
    if (setupPasscode !== setupConfirm) {
      setError('Las claves no coinciden.');
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      const res = await onSetupOperator(selected.id, trimmedName, setupPasscode);
      if (!res.ok) {
        setError(res.error || 'No se pudo configurar el perfil.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0F172A] text-white flex flex-col">
      {/* Header */}
      <header className="px-4 sm:px-8 py-5 border-b border-slate-800 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <img
            src={companyLogo || '/assets/aistudio/image_4743df02_8490b180.png'}
            alt={businessName}
            className={`w-12 h-12 rounded-xl object-contain shrink-0 ${
              companyLogo ? 'bg-white p-0.5' : 'bg-[#0F172A] border border-slate-700 p-0.5'
            }`}
          />
          <div className="min-w-0">
            <div className="font-display text-2xl sm:text-3xl font-bold tracking-tight truncate leading-none">
              {businessName}
            </div>
            <div className="text-xs text-slate-400 mt-1">
              Control de perfiles de acceso · Versión 1.2
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {onGoogleSignOut ? (
            <button
              type="button"
              onClick={onGoogleSignOut}
              className="min-h-[40px] inline-flex items-center gap-2 rounded-lg border border-slate-700 px-3 text-xs font-semibold text-slate-200 hover:bg-slate-800 transition-colors"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Cerrar sesión</span>
            </button>
          ) : (
            <span className="hidden sm:inline text-xs font-medium text-emerald-400 mr-1">
              Modo local
            </span>
          )}
          <button
            type="button"
            onClick={onRequestExit}
            className="min-h-[40px] inline-flex items-center gap-1.5 rounded-lg border border-red-500/40 bg-red-600/15 hover:bg-red-600 px-3.5 text-xs font-bold text-red-200 hover:text-white transition-colors"
            title="Salir y cerrar la aplicación"
          >
            <Power className="w-3.5 h-3.5" />
            <span>Salir</span>
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-8">
        <div className="text-center max-w-xl mx-auto">
          <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight">
            ¿Quién ingresa al sistema?
          </h1>
          <p className="mt-2 text-sm text-slate-300">
            Selecciona tu perfil para comenzar. Los perfiles de usuario no tienen acceso a los datos de la empresa ni al logo.
          </p>
        </div>

        {/* Fixed Dollar Rate Control on Initial Screen */}
        <div className="max-w-md mx-auto">
          <div className="rounded-2xl bg-slate-800/90 border border-slate-700 p-4 flex items-center justify-between gap-3 shadow-md">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-emerald-600/20 border border-emerald-500/30 flex items-center justify-center shrink-0">
                <DollarSign className="w-5 h-5 text-emerald-400" />
              </div>
              <div className="min-w-0">
                <div className="text-[11px] font-semibold text-slate-400 uppercase tracking-wide">
                  Precio del dólar (fijo)
                </div>
                <div className="font-mono tabular-nums text-xl font-bold text-white leading-tight truncate">
                  Bs {exchangeRate.toFixed(2)} / $
                </div>
                <div className="text-[11px] text-slate-400 truncate mt-0.5">
                  {exchangeRateUpdatedAt
                    ? `Ajustado: ${formatDateTime(exchangeRateUpdatedAt)}`
                    : 'Se mantiene hasta un nuevo ajuste'}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={openRateModal}
              className="min-h-[42px] px-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-bold text-white inline-flex items-center gap-1.5 shrink-0 transition-colors"
            >
              <Pencil className="w-3.5 h-3.5" />
              <span>Ajustar</span>
            </button>
          </div>
        </div>

        {/* Admin Card */}
        {adminProfile && (
          <div className="max-w-md mx-auto">
            <button
              type="button"
              onClick={() => openProfile(adminProfile)}
              className="w-full p-5 rounded-2xl bg-[#C2410C] hover:bg-orange-700 active:scale-[0.99] transition-all text-left flex items-center justify-between gap-4 shadow-lg"
            >
              <div className="flex items-center gap-4 min-w-0">
                <div className="w-12 h-12 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
                  <ShieldCheck className="w-6 h-6 text-white" />
                </div>
                <div className="min-w-0">
                  <div className="font-display text-2xl font-bold leading-tight">
                    {adminProfile.name}
                  </div>
                  <div className="text-xs text-orange-100 mt-0.5">
                    Acceso total · Empresa, logo y usuarios
                  </div>
                </div>
              </div>
              <Lock className="w-5 h-5 text-white/90 shrink-0" />
            </button>
          </div>
        )}

        {/* 12 Operator Profiles */}
        <section className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-xl font-bold text-slate-200 tracking-wide">
              Perfiles de usuario ({operatorProfiles.length})
            </h2>
            <span className="text-[11px] text-slate-400">
              Sin acceso a empresa y logo
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
            {operatorProfiles.map((profile) => {
              const disabled = !profile.active;
              return (
                <button
                  key={profile.id}
                  type="button"
                  disabled={disabled}
                  onClick={() => openProfile(profile)}
                  className={`min-h-[104px] p-4 rounded-xl border text-left flex flex-col justify-between transition-all ${
                    disabled
                      ? 'bg-slate-900/50 border-slate-800 text-slate-500 cursor-not-allowed'
                      : profile.configured
                      ? 'bg-slate-800/90 border-slate-700 hover:border-orange-500 hover:bg-slate-800 text-white active:scale-[0.98]'
                      : 'bg-slate-900/80 border-dashed border-slate-600 hover:border-emerald-400 hover:bg-slate-800/60 text-slate-200 active:scale-[0.98]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div
                      className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                        disabled
                          ? 'bg-slate-800 text-slate-600'
                          : profile.configured
                          ? 'bg-slate-700 text-orange-300'
                          : 'bg-emerald-900/50 text-emerald-300'
                      }`}
                    >
                      {profile.configured ? (
                        <User className="w-4 h-4" />
                      ) : (
                        <UserPlus className="w-4 h-4" />
                      )}
                    </div>
                    <span className="text-[11px] font-mono text-slate-400">
                      #{String(profile.slotNumber).padStart(2, '0')}
                    </span>
                  </div>

                  <div className="mt-3 min-w-0">
                    <div className="text-sm font-bold truncate">{profile.name}</div>
                    <div className="text-[11px] mt-0.5 truncate">
                      {disabled ? (
                        <span className="text-slate-500">Desactivado</span>
                      ) : profile.configured ? (
                        <span className="text-slate-400 inline-flex items-center gap-1">
                          <Lock className="w-3 h-3" /> Con clave
                        </span>
                      ) : (
                        <span className="text-emerald-400 font-medium">
                          Crear nombre y clave
                        </span>
                      )}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        <div className="pt-2 flex justify-center">
          <button
            type="button"
            onClick={() => setAboutOpen(true)}
            className="min-h-[40px] inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900/70 hover:bg-slate-800 px-4 text-xs font-semibold text-slate-200 transition-colors"
          >
            <Info className="w-4 h-4 text-[#F97316]" />
            <span>Acerca del Sistema</span>
          </button>
        </div>
      </main>

      {/* Unlock / Setup Modal */}
      {selected && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-white text-slate-900 rounded-2xl border border-slate-200 shadow-2xl overflow-hidden">
            <div className="px-5 py-4 bg-[#0F172A] text-white flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                {selected.role === 'admin' ? (
                  <ShieldCheck className="w-5 h-5 text-[#F97316] shrink-0" />
                ) : selected.configured ? (
                  <User className="w-5 h-5 text-slate-300 shrink-0" />
                ) : (
                  <UserPlus className="w-5 h-5 text-emerald-400 shrink-0" />
                )}
                <div className="min-w-0">
                  <div className="font-display text-2xl font-bold leading-none truncate">
                    {selected.configured ? selected.name : `Nuevo Usuario #${selected.slotNumber}`}
                  </div>
                  <div className="text-[11px] text-slate-300 mt-1">
                    {selected.role === 'admin'
                      ? 'Perfil Administrador'
                      : selected.configured
                      ? 'Perfil Operador'
                      : 'Configura tu nombre y clave personal'}
                  </div>
                </div>
              </div>
              <button
                type="button"
                aria-label="Cerrar"
                onClick={closeModal}
                className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-lg hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {selected.configured ? (
              <form onSubmit={handleUnlockSubmit} className="p-5 space-y-4">
                <label className="block">
                  <span className="text-xs font-semibold text-slate-700">Clave de acceso</span>
                  <div className="relative mt-1">
                    <input
                      type={showPasscode ? 'text' : 'password'}
                      autoFocus
                      autoComplete="off"
                      maxLength={MAX_PASSCODE_LENGTH}
                      disabled={remainingSec > 0 || submitting}
                      value={passcode}
                      onChange={(e) => {
                        setError('');
                        setPasscode(e.target.value);
                      }}
                      placeholder="••••"
                      className="w-full min-h-[52px] rounded-xl border border-slate-300 px-4 pr-11 font-mono text-xl font-bold tracking-widest text-center text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#C2410C]"
                    />
                    <button
                      type="button"
                      tabIndex={-1}
                      aria-label={showPasscode ? 'Ocultar clave' : 'Mostrar clave'}
                      onClick={() => setShowPasscode((s) => !s)}
                      className="absolute right-2 top-1/2 -translate-y-1/2 min-h-[36px] min-w-[36px] inline-flex items-center justify-center text-slate-400 hover:text-slate-700"
                    >
                      {showPasscode ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </label>

                {/* Touch numeric keypad for fast field use */}
                <div className="grid grid-cols-3 gap-2">
                  {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((digit) => (
                    <button
                      key={digit}
                      type="button"
                      disabled={remainingSec > 0 || submitting}
                      onClick={() => handleDigitTap(digit)}
                      className="min-h-[48px] rounded-xl bg-slate-100 hover:bg-slate-200 active:bg-slate-300 font-mono text-lg font-bold text-slate-900 disabled:opacity-50 transition-colors"
                    >
                      {digit}
                    </button>
                  ))}
                  <button
                    type="button"
                    disabled={remainingSec > 0 || submitting}
                    onClick={() => {
                      setPasscode('');
                      setError('');
                    }}
                    className="min-h-[48px] rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-slate-600 disabled:opacity-50"
                  >
                    Limpiar
                  </button>
                  <button
                    type="button"
                    disabled={remainingSec > 0 || submitting}
                    onClick={() => handleDigitTap('0')}
                    className="min-h-[48px] rounded-xl bg-slate-100 hover:bg-slate-200 active:bg-slate-300 font-mono text-lg font-bold text-slate-900 disabled:opacity-50 transition-colors"
                  >
                    0
                  </button>
                  <button
                    type="button"
                    aria-label="Borrar"
                    disabled={remainingSec > 0 || submitting}
                    onClick={handleBackspace}
                    className="min-h-[48px] rounded-xl bg-slate-100 hover:bg-slate-200 inline-flex items-center justify-center text-slate-700 disabled:opacity-50"
                  >
                    <Delete className="w-5 h-5" />
                  </button>
                </div>

                {error && (
                  <div className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-xs font-semibold text-red-700 text-center">
                    {error}
                    {remainingSec > 0 && ` (${remainingSec}s)`}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submitting || remainingSec > 0}
                  className="w-full min-h-[48px] rounded-xl bg-[#C2410C] text-sm font-bold text-white hover:bg-orange-800 disabled:opacity-60 transition-colors"
                >
                  {remainingSec > 0
                    ? `Bloqueado (${remainingSec}s)`
                    : submitting
                    ? 'Verificando...'
                    : 'Entrar'}
                </button>
              </form>
            ) : (
              <form onSubmit={handleSetupSubmit} className="p-5 space-y-4">
                <p className="text-xs text-slate-600 leading-relaxed">
                  Elige tu nombre y una clave personal (números o letras). Una vez creado, solo tú o el perfil <strong>Admin</strong> podrán modificarlo.
                </p>

                <label className="block">
                  <span className="text-xs font-semibold text-slate-700">Nombre del usuario *</span>
                  <input
                    type="text"
                    required
                    autoFocus
                    maxLength={MAX_PROFILE_NAME_LENGTH}
                    value={setupName}
                    onChange={(e) => {
                      setError('');
                      setSetupName(e.target.value);
                    }}
                    placeholder="Ej: Carlos Pérez"
                    className="mt-1 w-full min-h-[46px] rounded-lg border border-slate-300 px-3 text-sm"
                  />
                </label>

                <label className="block">
                  <span className="text-xs font-semibold text-slate-700">
                    Clave de acceso (mínimo {MIN_PASSCODE_LENGTH} caracteres) *
                  </span>
                  <input
                    type="password"
                    required
                    autoComplete="new-password"
                    maxLength={MAX_PASSCODE_LENGTH}
                    value={setupPasscode}
                    onChange={(e) => {
                      setError('');
                      setSetupPasscode(e.target.value);
                    }}
                    placeholder="Ej: 2580 o clave personal"
                    className="mt-1 w-full min-h-[46px] rounded-lg border border-slate-300 px-3 font-mono text-sm"
                  />
                </label>

                <label className="block">
                  <span className="text-xs font-semibold text-slate-700">Confirmar clave *</span>
                  <input
                    type="password"
                    required
                    autoComplete="new-password"
                    maxLength={MAX_PASSCODE_LENGTH}
                    value={setupConfirm}
                    onChange={(e) => {
                      setError('');
                      setSetupConfirm(e.target.value);
                    }}
                    placeholder="Repite la clave"
                    className="mt-1 w-full min-h-[46px] rounded-lg border border-slate-300 px-3 font-mono text-sm"
                  />
                </label>

                {error && (
                  <div className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-xs font-semibold text-red-700 text-center">
                    {error}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full min-h-[48px] rounded-xl bg-emerald-700 text-sm font-bold text-white hover:bg-emerald-800 disabled:opacity-60 transition-colors"
                >
                  {submitting ? 'Guardando perfil...' : 'Crear perfil y entrar'}
                </button>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Dollar Rate Adjustment Modal */}
      {rateModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveRate}
            className="w-full max-w-xs bg-white text-slate-900 rounded-2xl border border-slate-200 shadow-2xl overflow-hidden"
          >
            <div className="px-5 py-4 bg-[#0F172A] text-white flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <DollarSign className="w-5 h-5 text-emerald-400" />
                <h3 className="font-display text-2xl font-bold leading-none">
                  Ajustar dólar
                </h3>
              </div>
              <button
                type="button"
                aria-label="Cerrar"
                onClick={() => setRateModalOpen(false)}
                className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-lg hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              <p className="text-xs text-slate-600 leading-relaxed">
                Este valor quedará guardado en este equipo y se mantendrá para todas las operaciones hasta que realices un nuevo ajuste.
              </p>

              <label className="block">
                <span className="text-xs font-semibold text-slate-700">
                  Bolívares por 1 USD (Bs / $)
                </span>
                <input
                  type="text"
                  inputMode="decimal"
                  required
                  autoFocus
                  value={rateDraft}
                  onChange={(e) => {
                    setRateError('');
                    setRateDraft(e.target.value);
                  }}
                  placeholder="Ej: 90.00"
                  className="mt-1 w-full min-h-[52px] rounded-xl border border-slate-300 px-3 font-mono tabular-nums text-2xl font-bold text-slate-900 text-center focus:outline-none focus:ring-2 focus:ring-emerald-600"
                />
              </label>

              {rateError && (
                <div className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-xs font-semibold text-red-700 text-center">
                  {rateError}
                </div>
              )}

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setRateModalOpen(false)}
                  className="min-h-[46px] rounded-xl border border-slate-300 text-sm font-semibold text-slate-700 hover:bg-slate-100"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={savingRate}
                  className="min-h-[46px] rounded-xl bg-emerald-600 text-sm font-bold text-white hover:bg-emerald-700 disabled:opacity-60"
                >
                  {savingRate ? 'Guardando...' : 'Guardar tasa'}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* About System Modal */}
      {aboutOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="about-modal-title"
        >
          <div className="w-full max-w-3xl max-h-[90vh] bg-[#F4F5F7] text-slate-900 rounded-2xl border border-slate-200 shadow-2xl overflow-hidden flex flex-col">
            <div className="px-5 py-4 bg-[#0F172A] text-white flex items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-2">
                <Info className="w-5 h-5 text-[#F97316]" />
                <h3 id="about-modal-title" className="font-display text-2xl font-bold leading-none">
                  Acerca del Sistema
                </h3>
              </div>
              <button
                type="button"
                aria-label="Cerrar"
                onClick={() => setAboutOpen(false)}
                className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-lg hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 sm:p-6 overflow-y-auto">
              <AboutSystemContent
                businessName={businessName}
                companyLogo={companyLogo}
                compact
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
