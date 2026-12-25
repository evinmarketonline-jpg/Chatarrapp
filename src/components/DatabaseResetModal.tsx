import React, { useState } from 'react';
import { AlertTriangle, Download, Eye, EyeOff, RotateCcw, ShieldAlert, X } from 'lucide-react';
import type { ResetDatabaseOptions } from '../lib/repository';

interface DatabaseResetModalProps {
  open: boolean;
  adminName: string;
  onClose: () => void;
  onBackupFirst: () => void;
  onConfirmReset: (
    adminPasscode: string,
    options: ResetDatabaseOptions
  ) => Promise<{ ok: boolean; error?: string }>;
}

const CONFIRM_WORD = 'REINICIAR';

export const DatabaseResetModal: React.FC<DatabaseResetModalProps> = ({
  open,
  adminName,
  onClose,
  onBackupFirst,
  onConfirmReset,
}) => {
  const [adminPasscode, setAdminPasscode] = useState('');
  const [showPasscode, setShowPasscode] = useState(false);
  const [confirmText, setConfirmText] = useState('');
  const [seedStarterCatalog, setSeedStarterCatalog] = useState(true);
  const [keepCompanyAndRate, setKeepCompanyAndRate] = useState(true);
  const [error, setError] = useState('');
  const [resetting, setResetting] = useState(false);

  if (!open) return null;

  const handleClose = () => {
    if (resetting) return;
    setAdminPasscode('');
    setConfirmText('');
    setError('');
    setShowPasscode(false);
    onClose();
  };

  const canSubmit =
    !resetting &&
    adminPasscode.trim().length > 0 &&
    confirmText.trim().toUpperCase() === CONFIRM_WORD;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (confirmText.trim().toUpperCase() !== CONFIRM_WORD) {
      setError(`Escribe la palabra ${CONFIRM_WORD} en mayúsculas para confirmar.`);
      return;
    }
    if (!adminPasscode.trim()) {
      setError('Ingresa tu clave de Administrador.');
      return;
    }
    setResetting(true);
    setError('');
    try {
      const res = await onConfirmReset(adminPasscode, {
        seedStarterCatalog,
        keepCompanyAndRate,
      });
      if (!res.ok) {
        setError(res.error || 'No se pudo reiniciar la base de datos.');
        return;
      }
      setAdminPasscode('');
      setConfirmText('');
      setShowPasscode(false);
      onClose();
    } finally {
      setResetting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[60] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="reset-db-title"
    >
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-md max-h-[92vh] bg-white text-slate-900 rounded-2xl border border-red-200 shadow-2xl overflow-hidden flex flex-col"
      >
        <div className="px-5 py-4 bg-red-700 text-white flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <ShieldAlert className="w-5 h-5 text-red-100 shrink-0" />
            <h3 id="reset-db-title" className="font-display text-2xl font-bold leading-none truncate">
              Reiniciar base de datos
            </h3>
          </div>
          <button
            type="button"
            aria-label="Cerrar"
            onClick={handleClose}
            className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-lg hover:bg-red-800 shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4 overflow-y-auto">
          <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 flex items-start gap-2.5 text-xs text-red-800 leading-relaxed">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
            <div>
              <strong>Acción irreversible:</strong> se eliminarán permanentemente todas las
              boletas de compra y venta, el inventario, contactos, gastos y cierres diarios, y la
              numeración volverá a <strong>#1</strong>. El perfil <strong>{adminName}</strong> y
              las claves de acceso se conservarán.
            </div>
          </div>

          <button
            type="button"
            onClick={onBackupFirst}
            className="w-full min-h-[42px] inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-slate-50 hover:bg-slate-100 text-xs font-bold text-slate-900 transition-colors"
          >
            <Download className="w-4 h-4" />
            <span>Descargar respaldo JSON antes de reiniciar</span>
          </button>

          <div className="space-y-2.5 rounded-xl border border-slate-200 bg-slate-50 p-3.5">
            <label className="flex items-start gap-2.5 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={keepCompanyAndRate}
                onChange={(e) => setKeepCompanyAndRate(e.target.checked)}
                className="mt-0.5 w-4 h-4 accent-[#0F172A] shrink-0"
              />
              <span>
                <strong>Conservar datos de la empresa, logo y precio del dólar</strong> (recomendado)
              </span>
            </label>
            <label className="flex items-start gap-2.5 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={seedStarterCatalog}
                onChange={(e) => setSeedStarterCatalog(e.target.checked)}
                className="mt-0.5 w-4 h-4 accent-[#0F172A] shrink-0"
              />
              <span>
                <strong>Cargar catálogo inicial de 10 materiales</strong> (con stock en 0 kg)
              </span>
            </label>
          </div>

          <label className="block">
            <span className="text-xs font-semibold text-slate-700">
              Clave del Administrador ({adminName}) *
            </span>
            <div className="relative mt-1">
              <input
                type={showPasscode ? 'text' : 'password'}
                required
                autoComplete="off"
                value={adminPasscode}
                onChange={(e) => {
                  setError('');
                  setAdminPasscode(e.target.value);
                }}
                placeholder="Ingresa tu clave de Admin"
                className="w-full min-h-[46px] rounded-xl border border-slate-300 px-3 pr-11 font-mono text-sm focus:outline-none focus:ring-2 focus:ring-red-600"
              />
              <button
                type="button"
                tabIndex={-1}
                aria-label={showPasscode ? 'Ocultar clave' : 'Mostrar clave'}
                onClick={() => setShowPasscode((prev) => !prev)}
                className="absolute right-2 top-1/2 -translate-y-1/2 min-h-[36px] min-w-[36px] inline-flex items-center justify-center text-slate-400 hover:text-slate-700"
              >
                {showPasscode ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </label>

          <label className="block">
            <span className="text-xs font-semibold text-slate-700">
              Escribe <strong className="font-mono text-red-700">{CONFIRM_WORD}</strong> para confirmar *
            </span>
            <input
              type="text"
              required
              autoComplete="off"
              value={confirmText}
              onChange={(e) => {
                setError('');
                setConfirmText(e.target.value);
              }}
              placeholder={CONFIRM_WORD}
              className="mt-1 w-full min-h-[46px] rounded-xl border border-slate-300 px-3 font-mono text-sm font-bold tracking-wider uppercase focus:outline-none focus:ring-2 focus:ring-red-600"
            />
          </label>

          {error && (
            <div className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-xs font-semibold text-red-700 text-center">
              {error}
            </div>
          )}

          <div className="grid grid-cols-2 gap-2.5 pt-1">
            <button
              type="button"
              onClick={handleClose}
              disabled={resetting}
              className="min-h-[46px] rounded-xl border border-slate-300 bg-white text-sm font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-60"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={!canSubmit}
              className="min-h-[46px] inline-flex items-center justify-center gap-2 rounded-xl bg-red-600 text-sm font-bold text-white hover:bg-red-700 disabled:opacity-50 transition-colors"
            >
              <RotateCcw className="w-4 h-4" />
              <span>{resetting ? 'Reiniciando...' : 'Reiniciar ahora'}</span>
            </button>
          </div>
        </div>
      </form>
    </div>
  );
};
