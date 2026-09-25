import React, { useState } from 'react';
import { usePOS } from '../../context/POSContext';
import { LocationModal } from '../locations/LocationModal';
import {
  ShoppingBag,
  MapPin,
  ChevronDown,
  User as UserIcon,
  Cloud,
  CloudOff,
  RefreshCw,
  WifiOff,
} from 'lucide-react';

interface NavbarProps {
  onOpenCart?: () => void;
  onNavigateToSettings?: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({ onOpenCart, onNavigateToSettings }) => {
  const {
    cartCount,
    cartTotal,
    sellerName,
    sellerPhoto,
    activeLocation,
    isOnline,
    isSyncing,
    pendingSyncCount,
    cloudError,
    retryCloudConnection,
  } = usePOS();

  const [isLocationModalOpen, setIsLocationModalOpen] = useState(false);

  return (
    <>
      <header className="sticky top-0 z-30 bg-slate-900/95 backdrop-blur-md border-b border-slate-800 px-3 py-2 sm:px-4 pt-[calc(env(safe-area-inset-top,0px)+0.5rem)]">
        <div className="flex items-center justify-between gap-2 max-w-7xl mx-auto relative">
          
          {/* Left: Cloud Sync Indicator */}
          <div className="flex items-center min-w-0 z-10">
            {isSyncing ? (
              <div
                className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-blue-500/15 border border-blue-500/30 text-blue-400 shadow-sm"
                title={pendingSyncCount > 0 ? `Sincronizando ${pendingSyncCount} cambios pendientes...` : 'Sincronizando datos con Firebase Firestore...'}
              >
                <RefreshCw className="w-3.5 h-3.5 animate-spin text-blue-400 shrink-0" />
                <span className="hidden sm:inline text-xs font-semibold text-blue-300">
                  {pendingSyncCount > 0 ? `Subiendo (${pendingSyncCount})` : 'Sincronizando'}
                </span>
              </div>
            ) : !isOnline ? (
              <div
                className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-400 shadow-sm"
                title={pendingSyncCount > 0 ? `Modo offline: ${pendingSyncCount} cambios pendientes de sincronizar` : 'Sin conexión a internet'}
              >
                <WifiOff className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                <span className="text-xs font-semibold text-amber-300">
                  {pendingSyncCount > 0 ? `${pendingSyncCount} pend.` : 'Sin red'}
                </span>
              </div>
            ) : pendingSyncCount > 0 ? (
              <button
                onClick={() => retryCloudConnection()}
                className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/30 text-amber-400 transition-colors shadow-sm cursor-pointer"
                title={`${pendingSyncCount} cambios pendientes de subir a la nube. Haz clic para sincronizar ahora.`}
              >
                <RefreshCw className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                <span className="text-xs font-semibold text-amber-300">
                  {pendingSyncCount} pend.
                </span>
              </button>
            ) : cloudError ? (
              <button
                onClick={() => retryCloudConnection()}
                className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 text-rose-400 transition-colors shadow-sm cursor-pointer"
                title={`Error de nube: ${cloudError}. Haz clic para reintentar.`}
              >
                <CloudOff className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                <span className="hidden sm:inline text-xs font-semibold text-rose-300">
                  Reintentar
                </span>
              </button>
            ) : (
              <div
                className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 shadow-sm"
                title="Conectado y sincronizado con Firebase Firestore"
              >
                <span className="relative flex h-2 w-2 shrink-0">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
                </span>
                <Cloud className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                <span className="hidden sm:inline text-xs font-semibold text-emerald-300">
                  En nube
                </span>
              </div>
            )}
          </div>

          {/* Center: Kuvo Brand (Centrado absoluto) */}
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
            <div className="flex items-center gap-1.5 pointer-events-auto">
              <img
                src={`${import.meta.env.BASE_URL}brand-logo.png`}
                alt="Kuvo"
                className="w-7 h-7 rounded-lg object-cover shadow-sm bg-kuvo-blue border border-kuvo-cream/20"
              />
              <span className="font-black text-lg tracking-wider text-white">
                Kuvo
              </span>
            </div>
          </div>

          {/* Right: Cart Button */}
          <div className="flex items-center gap-2 z-10">
            <button
              onClick={onOpenCart}
              className={`relative flex items-center gap-2 px-3 py-1.5 rounded-xl font-bold text-sm transition-all duration-200 active:scale-95 shadow-md ${
                cartCount > 0
                  ? 'bg-kuvo-cream hover:bg-white text-kuvo-blue shadow-lg shadow-kuvo-cream/15 font-black ring-1 ring-kuvo-cream/50'
                  : 'bg-slate-800 hover:bg-slate-750 text-slate-300'
              }`}
            >
              <ShoppingBag className="w-4 h-4" />
              <span className="tabular-nums font-black">
                ${cartTotal.toLocaleString('es-MX', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}
              </span>
              {cartCount > 0 && (
                <span className="absolute -top-1.5 -right-1.5 bg-kuvo-blue text-kuvo-cream text-[11px] font-black w-5 h-5 rounded-full flex items-center justify-center border-2 border-kuvo-cream shadow">
                  {cartCount}
                </span>
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Subnavbar: Usuario a la izquierda y Selector de Lugar a la derecha */}
      <div className="bg-slate-900/90 border-b border-slate-800/80 px-3 py-1.5">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-2">
          
          {/* User Profile (Click navigates directly to Settings) */}
          <button
            onClick={onNavigateToSettings}
            className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-800/80 hover:bg-slate-800 border border-slate-750 text-xs font-semibold text-slate-200 hover:text-white transition-all shadow-xs active:scale-95 group max-w-[150px] sm:max-w-[220px]"
            title="Ver configuración del vendedor"
          >
            {sellerPhoto ? (
              <img
                src={sellerPhoto}
                alt={sellerName}
                className="w-4 h-4 rounded-full border border-slate-700 object-cover bg-slate-800 shrink-0"
                onError={(e) => {
                  e.currentTarget.style.display = 'none';
                }}
              />
            ) : (
              <div className="w-4 h-4 rounded-full bg-slate-800 flex items-center justify-center text-kuvo-cream shrink-0">
                <UserIcon className="w-3 h-3" />
              </div>
            )}
            <span className="truncate">{sellerName}</span>
          </button>

          {/* Location Selector */}
          <button
            onClick={() => setIsLocationModalOpen(true)}
            className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-850 hover:bg-slate-800 border border-slate-750 text-xs font-semibold text-slate-200 hover:text-white transition-all shadow-xs active:scale-95 group max-w-[170px] sm:max-w-[260px]"
            title="Cambiar lugar de venta (Tianguis, Bazar, etc.)"
          >
            <MapPin className="w-3.5 h-3.5 text-kuvo-cream shrink-0" />
            <span className="truncate">{activeLocation?.name || 'Seleccionar Lugar'}</span>
            <ChevronDown className="w-3 h-3 text-slate-400 group-hover:text-slate-200 shrink-0" />
          </button>
        </div>
      </div>

      {/* Location Selector Modal */}
      <LocationModal
        isOpen={isLocationModalOpen}
        onClose={() => setIsLocationModalOpen(false)}
      />
    </>
  );
};
