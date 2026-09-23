import React, { useState } from 'react';
import { usePOS } from '../../context/POSContext';
import { LocationModal } from '../locations/LocationModal';
import {
  ShoppingBag,
  MapPin,
  ChevronDown,
  User as UserIcon,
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
  } = usePOS();

  const [isLocationModalOpen, setIsLocationModalOpen] = useState(false);

  return (
    <>
      <header className="sticky top-0 z-30 bg-slate-900/95 backdrop-blur-md border-b border-slate-800 px-3 py-2 sm:px-4 pt-[calc(env(safe-area-inset-top,0px)+0.5rem)]">
        <div className="flex items-center justify-between gap-2 max-w-7xl mx-auto relative">
          
          {/* Left: User Profile (Click navigates directly to Settings) */}
          <div className="flex items-center min-w-0 z-10">
            <button
              onClick={onNavigateToSettings}
              className="flex items-center gap-1.5 p-1 rounded-xl hover:bg-slate-800 transition-colors group cursor-pointer max-w-[120px] sm:max-w-[180px]"
              title="Ver configuración del vendedor"
            >
              {sellerPhoto ? (
                <img
                  src={sellerPhoto}
                  alt={sellerName}
                  className="w-6 h-6 rounded-full border border-slate-750 object-cover bg-slate-800 shrink-0 shadow-xs"
                  onError={(e) => {
                    e.currentTarget.style.display = 'none';
                  }}
                />
              ) : (
                <div className="w-6 h-6 rounded-full bg-slate-800 border border-slate-700 flex items-center justify-center text-kuvo-cream shrink-0">
                  <UserIcon className="w-3.5 h-3.5" />
                </div>
              )}
              <span className="truncate text-xs font-semibold text-slate-300 group-hover:text-white transition-colors">
                {sellerName}
              </span>
            </button>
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

      {/* Subnavbar: Selector de Lugar Centrado Abajo */}
      <div className="bg-slate-900/90 border-b border-slate-800/80 px-3 py-1.5 flex items-center justify-center">
        <button
          onClick={() => setIsLocationModalOpen(true)}
          className="flex items-center justify-center gap-1.5 px-3.5 py-1 rounded-full bg-slate-850 hover:bg-slate-800 border border-slate-750 text-xs font-semibold text-slate-200 hover:text-white transition-all shadow-xs active:scale-95 group max-w-[280px]"
          title="Cambiar lugar de venta (Tianguis, Bazar, etc.)"
        >
          <MapPin className="w-3.5 h-3.5 text-kuvo-cream shrink-0" />
          <span className="truncate">{activeLocation?.name || 'Seleccionar Lugar'}</span>
          <ChevronDown className="w-3 h-3 text-slate-400 group-hover:text-slate-200 shrink-0" />
        </button>
      </div>

      {/* Location Selector Modal */}
      <LocationModal
        isOpen={isLocationModalOpen}
        onClose={() => setIsLocationModalOpen(false)}
      />
    </>
  );
};
