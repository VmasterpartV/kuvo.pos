import React from 'react';
import { useUpdate } from '../../context/UpdateContext';
import { Sparkles, RefreshCw, X } from 'lucide-react';

export const UpdatePromptModal: React.FC = () => {
  const { needRefresh, isUpdating, updateApp, dismissPrompt } = useUpdate();

  if (!needRefresh) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-slate-900 border border-slate-750 rounded-3xl w-full max-w-sm overflow-hidden shadow-2xl p-5 sm:p-6 text-center space-y-4 relative">
        {/* Close / Dismiss button */}
        <button
          onClick={dismissPrompt}
          disabled={isUpdating}
          className="absolute top-4 right-4 p-1 rounded-full text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
          title="Cerrar (recordar más tarde)"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Animated Icon */}
        <div className="w-14 h-14 rounded-2xl bg-kuvo-blue/40 border border-kuvo-cream/30 flex items-center justify-center mx-auto text-kuvo-cream shadow-lg shadow-kuvo-blue/20">
          <Sparkles className="w-7 h-7 text-kuvo-cream animate-pulse" />
        </div>

        {/* Content */}
        <div className="space-y-1.5">
          <h3 className="text-base sm:text-lg font-black text-white">
            ¡Nueva versión disponible!
          </h3>
          <p className="text-xs text-slate-300 leading-relaxed px-2">
            Hay una actualización de KUVO lista para instalar. Toca el botón para aplicar las mejoras al instante sin necesidad de cerrar la app.
          </p>
        </div>

        {/* Actions */}
        <div className="space-y-2 pt-1">
          <button
            onClick={updateApp}
            disabled={isUpdating}
            className="w-full py-3.5 px-4 bg-kuvo-cream hover:bg-white text-kuvo-blue font-black text-sm rounded-2xl shadow-lg shadow-kuvo-cream/20 transition-all active:scale-95 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
          >
            {isUpdating ? (
              <>
                <RefreshCw className="w-4 h-4 animate-spin text-kuvo-blue" />
                <span>Actualizando KUVO...</span>
              </>
            ) : (
              <>
                <RefreshCw className="w-4 h-4 text-kuvo-blue" />
                <span>Actualizar ahora</span>
              </>
            )}
          </button>

          <button
            onClick={dismissPrompt}
            disabled={isUpdating}
            className="w-full py-2 text-xs font-semibold text-slate-400 hover:text-slate-200 transition-colors cursor-pointer"
          >
            Recordarme más tarde
          </button>
        </div>
      </div>
    </div>
  );
};
