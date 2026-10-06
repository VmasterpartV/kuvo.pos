import React, { useState, useEffect, useRef } from 'react';
import { usePOS } from '../../context/POSContext';
import type { Product } from '../../types/pos';
import { Zap, X, Plus, ArrowRight } from 'lucide-react';

interface CustomItemModalProps {
  isOpen: boolean;
  onClose: () => void;
  onProceedToCheckout?: () => void;
}

const QUICK_AMOUNTS = [50, 100, 150, 200, 250, 300, 500];
const QUICK_CONCEPTS = ['Personalizado', 'Anticipo', 'Servicio 3D', 'Llavero especial', 'Reparación'];

export const CustomItemModal: React.FC<CustomItemModalProps> = ({
  isOpen,
  onClose,
  onProceedToCheckout,
}) => {
  const { addToCart } = usePOS();

  const [amountStr, setAmountStr] = useState<string>('');
  const [concept, setConcept] = useState<string>('Personalizado');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      setAmountStr('');
      setConcept('Personalizado');
      // Focus amount input
      setTimeout(() => {
        inputRef.current?.focus();
      }, 100);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const amountNum = parseFloat(amountStr) || 0;
  const isValid = amountNum > 0;

  const createCustomProduct = (): Product => {
    return {
      id: `custom_${Date.now()}`,
      name: concept.trim() || 'Personalizado',
      price: amountNum,
      cost: 0,
      stock: 999,
      trackStock: false,
      showInCatalog: false,
      color: '#F59E0B', // Amber
      createdAt: Date.now(),
      updatedAt: Date.now(),
      description: 'Ingreso personalizado / cobro libre directo',
    };
  };

  const handleAddToCart = () => {
    if (!isValid) return;
    const prod = createCustomProduct();
    addToCart(prod, 1);
    onClose();
  };

  const handleDirectCheckout = () => {
    if (!isValid) return;
    const prod = createCustomProduct();
    addToCart(prod, 1);
    onClose();
    if (onProceedToCheckout) {
      onProceedToCheckout();
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-slate-900 border border-slate-800 rounded-t-3xl sm:rounded-3xl w-full max-w-md overflow-hidden shadow-2xl flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-400">
              <Zap className="w-5 h-5 fill-current" />
            </div>
            <div>
              <h3 className="font-bold text-base text-white">Cobro Rápido / Personalizado</h3>
              <p className="text-[11px] text-slate-400">Sin stock ni ubicación • Ingreso directo a caja</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-full text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-4 overflow-y-auto">
          {/* Amount input */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-300">Monto a cobrar ($ MXN)</label>
            <div className="relative">
              <span className="absolute left-4 top-1/2 -translate-y-1/2 text-2xl font-black text-amber-400">
                $
              </span>
              <input
                ref={inputRef}
                type="number"
                step="any"
                inputMode="decimal"
                value={amountStr}
                onChange={(e) => setAmountStr(e.target.value)}
                placeholder="0.00"
                className="w-full bg-slate-850 border border-slate-750 focus:border-amber-400 rounded-2xl pl-10 pr-4 py-3.5 text-2xl font-black text-white placeholder-slate-500 focus:outline-none transition-colors tabular-nums shadow-inner"
              />
            </div>

            {/* Quick amount chips */}
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pt-1">
              {QUICK_AMOUNTS.map((val) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => setAmountStr(val.toString())}
                  className={`px-2.5 py-1.5 rounded-xl text-xs font-bold transition-all active:scale-95 cursor-pointer shrink-0 border ${
                    amountStr === val.toString()
                      ? 'bg-amber-500 text-slate-950 border-amber-400 font-black'
                      : 'bg-slate-850 hover:bg-slate-800 text-slate-300 border-slate-750'
                  }`}
                >
                  ${val}
                </button>
              ))}
            </div>
          </div>

          {/* Concept input */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-300">Concepto / Descripción</label>
            <input
              type="text"
              value={concept}
              onChange={(e) => setConcept(e.target.value)}
              placeholder="Ej. Personalizado, Anticipo, Servicio..."
              className="w-full bg-slate-850 border border-slate-750 focus:border-amber-400 rounded-xl px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none transition-colors"
            />

            {/* Quick concept chips */}
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pt-1">
              {QUICK_CONCEPTS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setConcept(c)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-all active:scale-95 cursor-pointer shrink-0 border ${
                    concept === c
                      ? 'bg-slate-750 text-white border-amber-500/50'
                      : 'bg-slate-850 hover:bg-slate-800 text-slate-400 border-slate-800'
                  }`}
                >
                  {c}
                </button>
              ))}
            </div>
          </div>

          {/* Preview info badge */}
          {isValid && (
            <div className="p-3 bg-amber-500/10 border border-amber-500/25 rounded-2xl flex items-center justify-between text-xs">
              <span className="text-slate-300 font-medium">Partida a registrar:</span>
              <span className="font-bold text-amber-300">
                1x {concept || 'Personalizado'} • ${amountNum.toFixed(2)}
              </span>
            </div>
          )}
        </div>

        {/* Footer buttons */}
        <div className="p-4 bg-slate-900 border-t border-slate-800 flex gap-2">
          <button
            type="button"
            onClick={handleAddToCart}
            disabled={!isValid}
            className="flex-1 py-3 px-3 bg-slate-800 hover:bg-slate-750 disabled:opacity-40 text-slate-200 hover:text-white font-bold text-xs rounded-xl border border-slate-700 transition-all active:scale-95 cursor-pointer flex items-center justify-center gap-1.5"
          >
            <Plus className="w-4 h-4 stroke-[2.5]" />
            <span>Al Carrito</span>
          </button>

          <button
            type="button"
            onClick={handleDirectCheckout}
            disabled={!isValid}
            className="flex-1 py-3 px-3 bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-slate-950 font-black text-xs rounded-xl shadow-lg shadow-amber-500/20 transition-all active:scale-95 cursor-pointer flex items-center justify-center gap-1.5"
          >
            <span>Cobrar Directo</span>
            <ArrowRight className="w-4 h-4 stroke-[3]" />
          </button>
        </div>
      </div>
    </div>
  );
};
