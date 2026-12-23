import React, { useState } from 'react';
import {
  KeyRound,
  Lock,
  Pencil,
  RotateCcw,
  ShieldCheck,
  User,
  UserCheck,
  UserX,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  MAX_PASSCODE_LENGTH,
  MAX_PROFILE_NAME_LENGTH,
  MIN_PASSCODE_LENGTH,
  type AccessProfileRecord,
} from '../lib/accessProfiles';

export const AccessProfilesManager: React.FC = () => {
  const {
    accessProfiles,
    adminUpdateOperatorProfile,
    adminResetOperatorProfile,
    adminChangePasscode,
  } = useApp();

  // Admin passcode change state
  const [currentPin, setCurrentPin] = useState('');
  const [newAdminPin, setNewAdminPin] = useState('');
  const [confirmAdminPin, setConfirmAdminPin] = useState('');
  const [savingAdminPin, setSavingAdminPin] = useState(false);
  const [adminPinError, setAdminPinError] = useState('');

  // Operator edit modal state
  const [editing, setEditing] = useState<AccessProfileRecord | null>(null);
  const [editName, setEditName] = useState('');
  const [editActive, setEditActive] = useState(true);
  const [editPasscode, setEditPasscode] = useState('');
  const [editError, setEditError] = useState('');
  const [savingOp, setSavingOp] = useState(false);

  const operators = accessProfiles.filter((p) => p.role === 'usuario');
  const configuredCount = operators.filter((p) => p.configured).length;

  const openEditor = (profile: AccessProfileRecord) => {
    setEditing(profile);
    setEditName(profile.configured ? profile.name : '');
    setEditActive(profile.active);
    setEditPasscode('');
    setEditError('');
  };

  const handleSaveAdminPin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAdminPinError('');
    if (newAdminPin.length < MIN_PASSCODE_LENGTH) {
      setAdminPinError(`La nueva clave debe tener al menos ${MIN_PASSCODE_LENGTH} caracteres.`);
      return;
    }
    if (newAdminPin !== confirmAdminPin) {
      setAdminPinError('Las nuevas claves no coinciden.');
      return;
    }
    setSavingAdminPin(true);
    try {
      const res = await adminChangePasscode(currentPin, newAdminPin);
      if (!res.ok) {
        setAdminPinError(res.error || 'No se pudo cambiar la clave.');
      } else {
        setCurrentPin('');
        setNewAdminPin('');
        setConfirmAdminPin('');
      }
    } finally {
      setSavingAdminPin(false);
    }
  };

  const handleSaveOperator = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    setEditError('');

    const cleanName = editName.trim();
    if (!cleanName) {
      setEditError('Escribe el nombre del usuario.');
      return;
    }
    if (!editing.configured && editPasscode.length < MIN_PASSCODE_LENGTH) {
      setEditError(
        `Asigna una clave inicial de al menos ${MIN_PASSCODE_LENGTH} caracteres.`
      );
      return;
    }
    if (editPasscode && editPasscode.length < MIN_PASSCODE_LENGTH) {
      setEditError(`La clave debe tener al menos ${MIN_PASSCODE_LENGTH} caracteres.`);
      return;
    }

    setSavingOp(true);
    try {
      const res = await adminUpdateOperatorProfile(editing.id, {
        name: cleanName,
        active: editActive,
        newPasscode: editPasscode || undefined,
      });
      if (!res.ok) {
        setEditError(res.error || 'No se pudo guardar el perfil.');
      } else {
        setEditing(null);
      }
    } finally {
      setSavingOp(false);
    }
  };

  const handleResetSlot = (profile: AccessProfileRecord) => {
    const res = adminResetOperatorProfile(profile.id);
    if (!res.ok && res.error) {
      setEditError(res.error);
    } else if (editing?.id === profile.id) {
      setEditing(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* Top Info + Admin Key Card */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-5 bg-[#0F172A] text-white rounded-xl p-5 space-y-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-lg bg-[#C2410C] flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5 text-white" />
            </div>
            <div>
              <h2 className="font-display text-2xl font-bold leading-none">Perfil Admin</h2>
              <p className="text-xs text-slate-300 mt-1">
                Único perfil con acceso a datos de la empresa, logotipo y gestión de usuarios.
              </p>
            </div>
          </div>

          <form onSubmit={handleSaveAdminPin} className="space-y-3 pt-2 border-t border-slate-800">
            <div className="text-xs font-semibold text-slate-200 flex items-center gap-1.5">
              <KeyRound className="w-3.5 h-3.5 text-[#F97316]" />
              <span>Cambiar clave de Admin</span>
            </div>
            <input
              type="password"
              required
              autoComplete="current-password"
              maxLength={MAX_PASSCODE_LENGTH}
              value={currentPin}
              onChange={(e) => {
                setAdminPinError('');
                setCurrentPin(e.target.value);
              }}
              placeholder="Clave actual"
              className="w-full min-h-[42px] rounded-lg border border-slate-700 bg-slate-900 px-3 font-mono text-sm text-white placeholder:text-slate-500"
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <input
                type="password"
                required
                autoComplete="new-password"
                maxLength={MAX_PASSCODE_LENGTH}
                value={newAdminPin}
                onChange={(e) => {
                  setAdminPinError('');
                  setNewAdminPin(e.target.value);
                }}
                placeholder="Nueva clave"
                className="w-full min-h-[42px] rounded-lg border border-slate-700 bg-slate-900 px-3 font-mono text-sm text-white placeholder:text-slate-500"
              />
              <input
                type="password"
                required
                autoComplete="new-password"
                maxLength={MAX_PASSCODE_LENGTH}
                value={confirmAdminPin}
                onChange={(e) => {
                  setAdminPinError('');
                  setConfirmAdminPin(e.target.value);
                }}
                placeholder="Confirmar nueva"
                className="w-full min-h-[42px] rounded-lg border border-slate-700 bg-slate-900 px-3 font-mono text-sm text-white placeholder:text-slate-500"
              />
            </div>
            {adminPinError && (
              <div className="text-xs font-semibold text-red-400">{adminPinError}</div>
            )}
            <button
              type="submit"
              disabled={savingAdminPin}
              className="w-full min-h-[44px] rounded-lg bg-[#C2410C] text-xs font-bold text-white hover:bg-orange-700 disabled:opacity-60 transition-colors"
            >
              {savingAdminPin ? 'Actualizando...' : 'Actualizar clave de Admin'}
            </button>
          </form>
        </div>

        {/* Summary & Restrictions Notice */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-2xl font-bold text-slate-900">
                12 perfiles de usuario
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                {configuredCount} de 12 configurados · Los cupos vacíos pueden ser configurados por el usuario al entrar con su nombre y clave.
              </p>
            </div>
            <div className="font-mono text-sm font-bold text-slate-900 bg-slate-100 px-3 py-1.5 rounded-lg border border-slate-200">
              {configuredCount} / 12
            </div>
          </div>

          <div className="p-3.5 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-start gap-2.5">
            <Lock className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
            <span>
              <strong>Restricción activa:</strong> Todos los perfiles de usuario tienen bloqueado el apartado <strong>Datos de la empresa y logo</strong> y este panel de <strong>Perfiles y accesos</strong>. Pueden operar normalmente Báscula, Compras, Ventas, Recibos, Inventario, Materiales, Contactos, Caja y Resumen financiero.
            </span>
          </div>

          <p className="text-[11px] text-slate-500">
            Todas las claves se guardan cifradas de forma local en este dispositivo y nunca se muestran en texto plano.
          </p>
        </div>
      </div>

      {/* 12 User Slots Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
        {operators.map((op) => (
          <div
            key={op.id}
            className={`bg-white rounded-xl border p-4 flex flex-col justify-between gap-3 ${
              !op.active
                ? 'border-slate-200 opacity-70'
                : op.configured
                ? 'border-slate-200'
                : 'border-dashed border-slate-300'
            }`}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${
                    !op.active
                      ? 'bg-slate-100 text-slate-400'
                      : op.configured
                      ? 'bg-slate-900 text-white'
                      : 'bg-slate-100 text-slate-500'
                  }`}
                >
                  {!op.active ? (
                    <UserX className="w-4 h-4" />
                  ) : op.configured ? (
                    <UserCheck className="w-4 h-4" />
                  ) : (
                    <User className="w-4 h-4" />
                  )}
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-bold text-slate-900 truncate">{op.name}</div>
                  <div className="text-[11px] text-slate-500">
                    Cupo #{String(op.slotNumber).padStart(2, '0')} ·{' '}
                    {!op.active
                      ? 'Desactivado'
                      : op.configured
                      ? 'Con clave'
                      : 'Sin configurar'}
                  </div>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => openEditor(op)}
                className="flex-1 min-h-[38px] inline-flex items-center justify-center gap-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-slate-900 transition-colors"
              >
                <Pencil className="w-3.5 h-3.5" />
                <span>{op.configured ? 'Editar' : 'Configurar'}</span>
              </button>
              {op.configured && (
                <button
                  type="button"
                  title="Liberar cupo (borra nombre y clave)"
                  onClick={() => handleResetSlot(op)}
                  className="min-h-[38px] px-3 inline-flex items-center justify-center gap-1.5 rounded-lg border border-red-200 bg-white hover:bg-red-50 text-xs font-semibold text-red-700 transition-colors"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Liberar</span>
                </button>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Edit Operator Modal */}
      {editing && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveOperator}
            className="w-full max-w-sm bg-white rounded-2xl border border-slate-200 p-5 space-y-4 shadow-xl"
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-display text-2xl font-bold text-slate-900 leading-none">
                  Usuario #{String(editing.slotNumber).padStart(2, '0')}
                </h3>
                <p className="text-[11px] text-slate-500 mt-1">
                  Sin acceso a datos de empresa y logo
                </p>
              </div>
              <button
                type="button"
                aria-label="Cerrar"
                onClick={() => setEditing(null)}
                className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-lg hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <label className="block">
              <span className="text-xs font-semibold text-slate-700">Nombre del usuario *</span>
              <input
                type="text"
                required
                autoFocus
                maxLength={MAX_PROFILE_NAME_LENGTH}
                value={editName}
                onChange={(e) => {
                  setEditError('');
                  setEditName(e.target.value);
                }}
                placeholder="Ej: María Gómez"
                className="mt-1 w-full min-h-[44px] rounded-lg border border-slate-300 px-3 text-sm"
              />
            </label>

            <label className="block">
              <span className="text-xs font-semibold text-slate-700">
                {editing.configured
                  ? 'Nueva clave (dejar vacío para mantener la actual)'
                  : `Clave de acceso (mín. ${MIN_PASSCODE_LENGTH} caracteres) *`}
              </span>
              <input
                type="password"
                autoComplete="new-password"
                required={!editing.configured}
                maxLength={MAX_PASSCODE_LENGTH}
                value={editPasscode}
                onChange={(e) => {
                  setEditError('');
                  setEditPasscode(e.target.value);
                }}
                placeholder={editing.configured ? '••••••••' : 'Ej: 4321'}
                className="mt-1 w-full min-h-[44px] rounded-lg border border-slate-300 px-3 font-mono text-sm"
              />
            </label>

            <label className="flex items-center justify-between gap-3 p-3 rounded-lg bg-slate-50 border border-slate-200 cursor-pointer">
              <div>
                <div className="text-xs font-semibold text-slate-900">Perfil habilitado</div>
                <div className="text-[11px] text-slate-500">
                  Desactívalo para impedir temporalmente el ingreso
                </div>
              </div>
              <input
                type="checkbox"
                checked={editActive}
                onChange={(e) => setEditActive(e.target.checked)}
                className="w-5 h-5 accent-[#C2410C]"
              />
            </label>

            {editError && (
              <div className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-xs font-semibold text-red-700">
                {editError}
              </div>
            )}

            <button
              type="submit"
              disabled={savingOp}
              className="w-full min-h-[46px] rounded-lg bg-[#0F172A] text-sm font-bold text-white hover:bg-slate-800 disabled:opacity-60"
            >
              {savingOp ? 'Guardando...' : 'Guardar cambios'}
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
