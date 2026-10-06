import React from 'react';
import { ShoppingBag, Package, Calculator, ReceiptText, Settings } from 'lucide-react';

export type ActiveTab = 'pos' | 'inventory' | 'calculator' | 'sales' | 'settings';

interface BottomNavProps {
  activeTab: ActiveTab;
  onTabChange: (tab: ActiveTab) => void;
}

export const BottomNav: React.FC<BottomNavProps> = ({ activeTab, onTabChange }) => {
  return (
    <nav className="fixed bottom-0 left-0 right-0 z-30 bg-slate-900/95 backdrop-blur-md border-t border-slate-800 pb-[env(safe-area-inset-bottom,0px)]">
      <div className="flex items-end justify-between max-w-lg mx-auto px-3 py-1 relative">
        
        {/* 1. Catálogo */}
        <button
          onClick={() => onTabChange('inventory')}
          className={`flex flex-col items-center justify-center flex-1 py-1 px-1 rounded-xl transition-all duration-150 active:scale-95 cursor-pointer ${
            activeTab === 'inventory' ? 'text-kuvo-cream font-bold' : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <div
            className={`p-1.5 rounded-xl transition-colors ${
              activeTab === 'inventory'
                ? 'bg-kuvo-blue border border-kuvo-cream/25 shadow-sm text-kuvo-cream'
                : 'bg-transparent'
            }`}
          >
            <Package className={`w-5 h-5 ${activeTab === 'inventory' ? 'stroke-[2.5px]' : 'stroke-2'}`} />
          </div>
          <span className="text-[10px] mt-0.5 tracking-tight font-medium">Catálogo</span>
        </button>

        {/* 2. Cotizar */}
        <button
          onClick={() => onTabChange('calculator')}
          className={`flex flex-col items-center justify-center flex-1 py-1 px-1 rounded-xl transition-all duration-150 active:scale-95 cursor-pointer ${
            activeTab === 'calculator' ? 'text-kuvo-cream font-bold' : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <div
            className={`p-1.5 rounded-xl transition-colors ${
              activeTab === 'calculator'
                ? 'bg-kuvo-blue border border-kuvo-cream/25 shadow-sm text-kuvo-cream'
                : 'bg-transparent'
            }`}
          >
            <Calculator className={`w-5 h-5 ${activeTab === 'calculator' ? 'stroke-[2.5px]' : 'stroke-2'}`} />
          </div>
          <span className="text-[10px] mt-0.5 tracking-tight font-medium">Cotizar</span>
        </button>

        {/* 3. VENDER (Centro Elevado / Destacado) */}
        <div className="flex-1 flex flex-col items-center justify-center -mt-5 relative z-10">
          <button
            onClick={() => onTabChange('pos')}
            className={`w-14 h-14 rounded-full flex items-center justify-center border-4 border-slate-900 transition-all duration-200 shadow-xl active:scale-90 cursor-pointer ${
              activeTab === 'pos'
                ? 'bg-kuvo-cream text-kuvo-blue ring-2 ring-kuvo-cream shadow-kuvo-cream/30 scale-105'
                : 'bg-kuvo-cream hover:bg-white text-kuvo-blue shadow-kuvo-cream/15'
            }`}
            title="Vender / Cobrar"
          >
            <ShoppingBag className="w-6 h-6 stroke-[2.8]" />
          </button>
          <span
            className={`text-[10px] mt-0.5 tracking-tight ${
              activeTab === 'pos' ? 'text-kuvo-cream font-black' : 'text-slate-300 font-bold'
            }`}
          >
            Vender
          </span>
        </div>

        {/* 4. Historial (antes Tickets) */}
        <button
          onClick={() => onTabChange('sales')}
          className={`flex flex-col items-center justify-center flex-1 py-1 px-1 rounded-xl transition-all duration-150 active:scale-95 cursor-pointer ${
            activeTab === 'sales' ? 'text-kuvo-cream font-bold' : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <div
            className={`p-1.5 rounded-xl transition-colors ${
              activeTab === 'sales'
                ? 'bg-kuvo-blue border border-kuvo-cream/25 shadow-sm text-kuvo-cream'
                : 'bg-transparent'
            }`}
          >
            <ReceiptText className={`w-5 h-5 ${activeTab === 'sales' ? 'stroke-[2.5px]' : 'stroke-2'}`} />
          </div>
          <span className="text-[10px] mt-0.5 tracking-tight font-medium">Historial</span>
        </button>

        {/* 5. Ajustes */}
        <button
          onClick={() => onTabChange('settings')}
          className={`flex flex-col items-center justify-center flex-1 py-1 px-1 rounded-xl transition-all duration-150 active:scale-95 cursor-pointer ${
            activeTab === 'settings' ? 'text-kuvo-cream font-bold' : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <div
            className={`p-1.5 rounded-xl transition-colors ${
              activeTab === 'settings'
                ? 'bg-kuvo-blue border border-kuvo-cream/25 shadow-sm text-kuvo-cream'
                : 'bg-transparent'
            }`}
          >
            <Settings className={`w-5 h-5 ${activeTab === 'settings' ? 'stroke-[2.5px]' : 'stroke-2'}`} />
          </div>
          <span className="text-[10px] mt-0.5 tracking-tight font-medium">Ajustes</span>
        </button>

      </div>
    </nav>
  );
};
