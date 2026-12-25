import React from 'react';
import { Power, X } from 'lucide-react';

interface ExitConfirmModalProps {
  open: boolean;
  onCancel: () => void;
  onConfirm: () => void;
  isDesktop: boolean;
}

export const ExitConfirmModal: React.FC<ExitConfirmModalProps> = ({
  open,
  onCancel,
  onConfirm,
  isDesktop,
}) => {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[60] bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="exit-modal-title"
    >
      <div className="w-full max-w-sm bg-white text-slate-900 rounded-2xl border border-slate-200 shadow-2xl overflow-hidden">
        <div className="px-5 py-4 bg-[#0F172A] text-white flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-red-600/25 border border-red-500/40 flex items-center justify-center">
              <Power className="w-4 h-4 text-red-400" />
            </div>
            <h3 id="exit-modal-title" className="font-display text-2xl font-bold leading-none">
              Salir y cerrar
            </h3>
          </div>
          <button
            type="button"
            aria-label="Cancelar"
            onClick={onCancel}
            className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-lg hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <p className="text-sm text-slate-700 leading-relaxed">
            {isDesktop
              ? '¿Deseas cerrar ChatarraApp por completo? Todos los datos, recibos y el precio del dólar configurado permanecerán guardados en este equipo.'
              : '¿Deseas cerrar la sesión actual y salir de ChatarraApp? Todos tus datos y el precio del dólar permanecerán guardados en este equipo.'}
          </p>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={onCancel}
              className="min-h-[46px] rounded-xl border border-slate-300 bg-white text-sm font-semibold text-slate-700 hover:bg-slate-100 transition-colors"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={onConfirm}
              className="min-h-[46px] inline-flex items-center justify-center gap-2 rounded-xl bg-red-600 text-sm font-bold text-white hover:bg-red-700 transition-colors"
            >
              <Power className="w-4 h-4" />
              <span>Salir</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
