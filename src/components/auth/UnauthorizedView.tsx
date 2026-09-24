import React, { useState } from 'react';
import { usePOS } from '../../context/POSContext';
import { ShieldAlert, Copy, Check, LogOut, Lock } from 'lucide-react';

export const UnauthorizedView: React.FC = () => {
  const { sellerEmail, logout, cloudError, retryCloudConnection } = usePOS();
  const [copied, setCopied] = useState(false);
  const [isRetrying, setIsRetrying] = useState(false);

  const handleCopyEmail = () => {
    if (sellerEmail) {
      navigator.clipboard.writeText(sellerEmail);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleRetry = async () => {
    setIsRetrying(true);
    try {
      await retryCloudConnection();
    } finally {
      setIsRetrying(false);
    }
  };

  const isServerDown = Boolean(cloudError);

  return (
    <div className="min-h-screen bg-slate-900 text-slate-100 flex flex-col justify-center items-center p-4 pt-[calc(env(safe-area-inset-top,0px)+1rem)] pb-[calc(env(safe-area-inset-bottom,0px)+1rem)] selection:bg-rose-500 selection:text-white">
      <div className="w-full max-w-sm bg-slate-850 border border-slate-800 rounded-3xl p-6 sm:p-8 shadow-2xl space-y-6 animate-in fade-in zoom-in-95 duration-200 text-center">
        
        {/* Brand Logo & Lock Badge */}
        <div className="space-y-3">
          <div className="relative w-24 h-24 mx-auto">
            <img
              src={`${import.meta.env.BASE_URL}brand-logo.png`}
              alt="KUVO Logo"
              className="w-24 h-24 rounded-3xl shadow-2xl shadow-rose-950/40 border border-rose-500/30 object-cover bg-kuvo-blue grayscale-20"
            />
            <div className="absolute -bottom-1 -right-1 w-7 h-7 rounded-full bg-rose-600 flex items-center justify-center border-2 border-slate-850 shadow-md">
              <Lock className="w-3.5 h-3.5 text-white" />
            </div>
          </div>
          <div>
            <h2 className="font-black text-2xl text-white tracking-wider">
              {isServerDown ? 'Servidor Central Inaccesible' : 'Acceso No Autorizado'}
            </h2>
            <p className="text-xs text-slate-400 max-w-xs mx-auto leading-relaxed mt-1">
              {isServerDown
                ? 'Por seguridad, es obligatorio estar conectado a Firebase para validar los permisos de acceso.'
                : 'Esta cuenta de Google no tiene permiso para ingresar a KUVO POS.'}
            </p>
          </div>
        </div>

        {/* Display Current Email */}
        <div className="p-3 bg-slate-900 border border-slate-750 rounded-2xl space-y-1.5 text-left">
          <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider block">
            Cuenta detectada:
          </span>
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-amber-300 truncate font-mono">
              {sellerEmail || 'Sin correo asociado'}
            </span>
            {sellerEmail && (
              <button
                onClick={handleCopyEmail}
                className="p-1.5 rounded-lg bg-slate-850 hover:bg-slate-800 text-slate-300 hover:text-white transition-colors shrink-0"
                title="Copiar correo"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              </button>
            )}
          </div>
        </div>

        {/* Instruction Message */}
        {isServerDown ? (
          <div className="flex items-start gap-2.5 p-3.5 bg-amber-500/10 border border-amber-500/25 rounded-2xl text-left text-xs text-amber-200">
            <ShieldAlert className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <p className="font-semibold text-amber-300 text-xs">Error de Firestore:</p>
              <p className="leading-relaxed text-[11px] text-slate-300">
                {cloudError}
              </p>
            </div>
          </div>
        ) : (
          <div className="flex items-start gap-2.5 p-3.5 bg-rose-500/10 border border-rose-500/25 rounded-2xl text-left text-xs text-rose-200">
            <ShieldAlert className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
            <p className="leading-relaxed text-[11px]">
              Solicita al <strong>Superadmin o Administrador</strong> de KUVO que registre tu correo en el módulo de usuarios para habilitar tu acceso.
            </p>
          </div>
        )}

        {/* Action Buttons */}
        <div className="space-y-2 pt-2">
          {isServerDown && (
            <button
              onClick={handleRetry}
              disabled={isRetrying}
              className="w-full flex items-center justify-center gap-2 py-3 px-4 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs sm:text-sm rounded-xl shadow-lg transition-all active:scale-95 disabled:opacity-60"
            >
              <span>{isRetrying ? 'Reconectando...' : 'Reintentar Conexión'}</span>
            </button>
          )}
          {sellerEmail && (
            <button
              onClick={handleCopyEmail}
              className="w-full flex items-center justify-center gap-2 py-2.5 px-4 bg-slate-800 hover:bg-slate-750 text-slate-200 font-bold text-xs rounded-xl border border-slate-700 transition-colors"
            >
              {copied ? (
                <>
                  <Check className="w-4 h-4 text-emerald-400" />
                  <span>¡Correo Copiado!</span>
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4 text-slate-400" />
                  <span>Copiar mi correo para enviarlo</span>
                </>
              )}
            </button>
          )}

          <button
            onClick={logout}
            className="w-full flex items-center justify-center gap-2 py-3 px-4 bg-rose-600 hover:bg-rose-500 text-white font-black text-xs sm:text-sm rounded-xl shadow-lg shadow-rose-900/20 active:scale-95 transition-all"
          >
            <LogOut className="w-4 h-4" />
            <span>Cerrar Sesión / Usar Otra Cuenta</span>
          </button>
        </div>
      </div>
    </div>
  );
};
