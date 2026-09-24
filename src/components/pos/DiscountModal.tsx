import React, { useState } from 'react';
import type { DiscountType } from '../../types/pos';
import { Percent, DollarSign, X, Check, Trash2, BadgePercent } from 'lucide-react';

interface DiscountModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  currentType?: DiscountType;
  currentValue?: number;
  orderSubtotal?: number;
  onApply: (type?: DiscountType, value?: number) => void;
}

export const DiscountModal: React.FC<DiscountModalProps> = ({
  isOpen,
  onClose,
  title,
  currentType = 'percentage',
  currentValue = 0,
  orderSubtotal,
  onApply,
}) => {
  const [mode, setMode] = useState<'percentage' | 'fixed' | 'target'>(
    currentType === 'fixed' ? 'fixed' : 'percentage'
  );
  const [value, setValue] = useState<string>(currentValue > 0 ? currentValue.toString() : '');

  if (!isOpen) return null;

  const handleApply = (e: React.FormEvent) => {
    e.preventDefault();
    const num = parseFloat(value);
    if (!isNaN(num) && num > 0) {
      if (mode === 'target' && orderSubtotal) {
        const discountAmt = Math.max(0, orderSubtotal - num);
        onApply('fixed', discountAmt);
      } else {
        onApply(mode === 'percentage' ? 'percentage' : 'fixed', num);
      }
    } else {
      onApply(undefined, undefined);
    }
    onClose();
  };

  const handleRemove = () => {
    onApply(undefined, undefined);
    onClose();
  };

  const quickPercentages = [5, 10, 15, 20, 25, 50];

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 pt-[calc(env(safe-area-inset-top,0px)+0.5rem)] bg-black/80 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-slate-900 border border-slate-800 rounded-t-3xl sm:rounded-3xl w-full max-w-sm overflow-hidden shadow-2xl p-5 pb-[calc(env(safe-area-inset-bottom,0px)+1.25rem)] sm:pb-5">
        <div className="flex items-center justify-between pb-3 border-b border-slate-800">
          <h3 className="font-bold text-base text-white">{title}</h3>
          <button
            onClick={onClose}
            className="p-1 rounded-full text-slate-400 hover:text-white hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleApply} className="mt-4 space-y-4">
          {/* Switch Type (% vs $ vs Dejar en) */}
          <div className="flex p-1 bg-slate-800 rounded-xl gap-1">
            <button
              type="button"
              onClick={() => setMode('percentage')}
              className={`flex-1 flex items-center justify-center gap-1 py-2 rounded-lg text-xs font-semibold transition-all ${
                mode === 'percentage'
                  ? 'bg-emerald-500 text-slate-950 shadow'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Percent className="w-3.5 h-3.5" />
              <span>Porcentaje</span>
            </button>
            <button
              type="button"
              onClick={() => setMode('fixed')}
              className={`flex-1 flex items-center justify-center gap-1 py-2 rounded-lg text-xs font-semibold transition-all ${
                mode === 'fixed'
                  ? 'bg-emerald-500 text-slate-950 shadow'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <DollarSign className="w-3.5 h-3.5" />
              <span>Monto Fijo</span>
            </button>
            {orderSubtotal !== undefined && orderSubtotal > 0 && (
              <button
                type="button"
                onClick={() => setMode('target')}
                className={`flex-1 flex items-center justify-center gap-1 py-2 rounded-lg text-xs font-semibold transition-all ${
                  mode === 'target'
                    ? 'bg-kuvo-cream text-kuvo-blue shadow font-bold'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <BadgePercent className="w-3.5 h-3.5" />
                <span>Dejar en</span>
              </button>
            )}
          </div>

          {/* Quick % buttons */}
          {mode === 'percentage' && (
            <div className="grid grid-cols-3 gap-2">
              {quickPercentages.map((pct) => (
                <button
                  key={pct}
                  type="button"
                  onClick={() => setValue(pct.toString())}
                  className={`py-2 rounded-xl text-xs font-semibold border transition-all ${
                    value === pct.toString()
                      ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500'
                      : 'bg-slate-800 text-slate-300 border-slate-700 hover:bg-slate-750'
                  }`}
                >
                  {pct}% OFF
                </button>
              ))}
            </div>
          )}

          {/* Custom Input */}
          <div>
            <label className="block text-xs font-medium text-slate-400 mb-1">
              {mode === 'percentage'
                ? 'Porcentaje de descuento'
                : mode === 'target'
                ? `Total final acordado (Subtotal: $${orderSubtotal?.toFixed(2)})`
                : 'Monto en pesos a descontar'}
            </label>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 font-bold">
                {mode === 'percentage' ? '%' : '$'}
              </span>
              <input
                type="number"
                step="any"
                min="0"
                max={mode === 'percentage' ? 100 : undefined}
                value={value}
                onChange={(e) => setValue(e.target.value)}
                placeholder={mode === 'target' && orderSubtotal ? orderSubtotal.toString() : '0'}
                autoFocus
                className="w-full bg-slate-800 border border-slate-700 rounded-xl pl-8 pr-4 py-2.5 text-white font-bold text-lg focus:outline-none focus:border-emerald-500"
              />
            </div>
            {mode === 'target' && orderSubtotal && !isNaN(parseFloat(value)) && parseFloat(value) < orderSubtotal && (
              <p className="mt-1 text-xs text-emerald-400 font-semibold">
                Descuento resultante: -${(orderSubtotal - parseFloat(value)).toFixed(2)}
              </p>
            )}
          </div>

          {/* Buttons */}
          <div className="flex items-center gap-2 pt-2">
            {currentValue > 0 && (
              <button
                type="button"
                onClick={handleRemove}
                className="p-3 bg-rose-500/10 text-rose-400 hover:bg-rose-500/20 border border-rose-500/20 rounded-xl transition-colors"
                title="Quitar Descuento"
              >
                <Trash2 className="w-5 h-5" />
              </button>
            )}
            <button
              type="submit"
              className="flex-1 flex items-center justify-center gap-2 py-3 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-sm rounded-xl transition-all shadow-lg shadow-emerald-500/20 active:scale-95"
            >
              <Check className="w-4 h-4 stroke-[3]" />
              <span>Aplicar Descuento</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
