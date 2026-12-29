import React from 'react';
import { SIGNIN_HERO_IMAGE } from '../lib/format';
import { PWAInstallButton } from './PWAInstallButton';

export const SignInView: React.FC<{ onSignIn: () => void }> = ({ onSignIn }) => {
  return (
    <div className="min-h-screen bg-[#0F172A] text-white grid grid-cols-1 lg:grid-cols-12">
      {/* Left Hero Photo */}
      <div className="relative lg:col-span-7 min-h-[260px] lg:min-h-screen overflow-hidden bg-slate-900">
        <img
          src={SIGNIN_HERO_IMAGE}
          alt="Patio de reciclaje organizado con cobre, aluminio y acero"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover opacity-80"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0F172A] via-[#0F172A]/45 to-transparent lg:bg-gradient-to-r lg:from-[#0F172A]/20 lg:via-[#0F172A]/45 lg:to-[#0F172A]" />
        <div className="relative h-full flex flex-col justify-end p-6 sm:p-10 lg:p-14 max-w-2xl">
          <div className="flex items-center gap-2.5 mb-4">
            <img
              src="/assets/aistudio/image_4743df02_8490b180.png"
              alt="ChatarraApp"
              className="w-12 h-12 rounded-xl object-contain bg-[#0F172A] border border-slate-700 p-0.5 shrink-0"
            />
            <span className="font-display text-3xl font-bold tracking-tight">ChatarraApp</span>
          </div>
          <h1
            className="font-display text-4xl sm:text-5xl lg:text-6xl font-bold leading-[1.02] tracking-tight"
            style={{ textWrap: 'balance' }}
          >
            Control total de tu patio de reciclaje y báscula en campo.
          </h1>
          <p className="mt-4 text-sm sm:text-base text-slate-200 max-w-lg leading-relaxed">
            Registra compras por peso bruto, tara y neto en segundos, emite recibos digitales en $ y Bs listos para WhatsApp y controla tu inventario y caja chica desde cualquier teléfono o computadora.
          </p>
        </div>
      </div>

      {/* Right Sign-In Panel */}
      <div className="lg:col-span-5 flex flex-col justify-center p-6 sm:p-10 lg:p-14 bg-[#0F172A]">
        <div className="w-full max-w-sm mx-auto space-y-6">
          <div>
            <h2 className="font-display text-3xl font-bold">Acceder al sistema</h2>
            <p className="mt-2 text-sm text-slate-300 leading-relaxed">
              Inicia sesión con tu cuenta de Google para sincronizar boletas, inventario y tasa del día en la nube.
            </p>
          </div>

          <button
            type="button"
            onClick={onSignIn}
            className="w-full min-h-[52px] inline-flex items-center justify-center gap-3 rounded-lg bg-[#C2410C] px-5 py-3 text-base font-semibold text-white hover:bg-orange-700 active:scale-[0.99] transition-all"
          >
            <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="currentColor"
                d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
              />
              <path
                fill="currentColor"
                d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
              />
              <path
                fill="currentColor"
                d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
              />
              <path
                fill="currentColor"
                d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
              />
            </svg>
            <span>Continuar con Google</span>
          </button>

          <div className="pt-4 border-t border-slate-800 space-y-2 text-xs text-slate-400">
            <div className="flex justify-between">
              <span>Conversión dual</span>
              <span className="text-slate-200 font-medium">Bolívares (Bs) · USD ($)</span>
            </div>
            <div className="flex justify-between">
              <span>Recibos digitales</span>
              <span className="text-slate-200 font-medium">WhatsApp · PNG · PDF · Térmica</span>
            </div>
            <div className="flex justify-between">
              <span>Modo campo</span>
              <span className="text-slate-200 font-medium">Instalable como App (PWA)</span>
            </div>
          </div>

          <div className="pt-2">
            <PWAInstallButton />
          </div>
        </div>
      </div>
    </div>
  );
};
