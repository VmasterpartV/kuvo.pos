import React, { useState, useEffect } from 'react';
import type { PaymentMethod, Sale } from '../../types/pos';
import { usePOS } from '../../context/POSContext';
import { Banknote, CreditCard, ArrowLeftRight, Check, X } from 'lucide-react';
import confetti from 'canvas-confetti';

interface CheckoutModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (sale: Sale) => void;
}

export const CheckoutModal: React.FC<CheckoutModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
}) => {
  const { cartTotal, cartDiscountAmount, completeSale, sellerName } = usePOS();

  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cash');
  const [amountPaidStr, setAmountPaidStr] = useState<string>('');
  const [notes, setNotes] = useState<string>('');
  const [isProcessing, setIsProcessing] = useState(false);

  // Bargain / Agreed price adjustment state
  const [isBargainOpen, setIsBargainOpen] = useState(false);
  const [bargainInput, setBargainInput] = useState('');

  // Effective total to pay
  const effectiveTotal = React.useMemo(() => {
    const custom = parseFloat(bargainInput);
    if (!isNaN(custom) && custom >= 0 && isBargainOpen) {
      return custom;
    }
    return cartTotal;
  }, [bargainInput, isBargainOpen, cartTotal]);

  // Set default cash amount to total when opening
  useEffect(() => {
    if (isOpen) {
      setAmountPaidStr(cartTotal.toString());
      setNotes('');
      setIsProcessing(false);
      setIsBargainOpen(false);
      setBargainInput('');
    }
  }, [isOpen, cartTotal]);

  if (!isOpen) return null;

  const amountPaidNum = parseFloat(amountPaidStr) || 0;
  const change = Math.max(0, amountPaidNum - effectiveTotal);
  const isShort = paymentMethod === 'cash' && amountPaidNum < effectiveTotal;

  // Bill suggestions
  const billOptions = [
    { label: 'Exacto', value: effectiveTotal },
    { label: '$50', value: 50 },
    { label: '$100', value: 100 },
    { label: '$200', value: 200 },
    { label: '$500', value: 500 },
    { label: '$1,000', value: 1000 },
  ].filter((b) => b.value >= effectiveTotal || b.label === 'Exacto');

  const handleQuickBill = (val: number) => {
    setAmountPaidStr(val.toString());
  };

  const handleComplete = async () => {
    if (isShort) return;
    setIsProcessing(true);

    try {
      const customTotal =
        isBargainOpen && !isNaN(parseFloat(bargainInput)) ? parseFloat(bargainInput) : undefined;
      const finalSale = await completeSale(paymentMethod, amountPaidNum, notes, customTotal);

      // Trigger celebratory confetti
      confetti({
        particleCount: 50,
        spread: 60,
        origin: { y: 0.8 },
      });

      onSuccess(finalSale);
    } catch (e) {
      console.error('Checkout error:', e);
      const msg = e instanceof Error ? e.message : 'Error desconocido';
      alert(`Ocurrió un error al registrar la venta: ${msg}. Intenta nuevamente.`);
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 pt-[calc(env(safe-area-inset-top,0px)+0.5rem)] bg-black/80 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-slate-900 border border-slate-800 rounded-t-3xl sm:rounded-3xl w-full max-w-md overflow-hidden shadow-2xl flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800">
          <div>
            <h3 className="font-bold text-lg text-white">Completar Cobro</h3>
            <p className="text-xs text-slate-400">Vendedor: {sellerName}</p>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-full text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-4">
          {/* Big Total Display */}
          <div className="text-center py-3 px-4 bg-slate-850 rounded-2xl border border-slate-800">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Total a Pagar
            </span>
            <div className="text-3xl sm:text-4xl font-black text-kuvo-cream tabular-nums mt-0.5">
              ${effectiveTotal.toLocaleString('es-MX', { minimumFractionDigits: 2 })}
            </div>

            {/* If agreed price is active */}
            {isBargainOpen && !isNaN(parseFloat(bargainInput)) && parseFloat(bargainInput) < cartTotal ? (
              <div className="mt-1 text-xs text-emerald-400 font-bold flex items-center justify-center gap-1.5">
                <span className="line-through text-slate-500">${cartTotal.toFixed(2)}</span>
                <span>⚡ Regateo: -${(cartTotal - parseFloat(bargainInput)).toFixed(2)}</span>
              </div>
            ) : cartDiscountAmount > 0 ? (
              <div className="mt-1 text-xs text-emerald-400 font-bold flex items-center justify-center gap-1">
                <span>🎉 Ahorro aplicado: -${cartDiscountAmount.toFixed(2)}</span>
              </div>
            ) : null}

            {/* Toggle Regateo Button / Form */}
            {!isBargainOpen ? (
              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setIsBargainOpen(true);
                    setBargainInput(cartTotal.toString());
                  }}
                  className="inline-flex items-center gap-1 px-3 py-1 bg-slate-800 hover:bg-slate-750 text-slate-300 text-xs font-semibold rounded-xl border border-slate-700 transition-colors"
                >
                  <span>⚡ Ajustar total / Regateo</span>
                </button>
              </div>
            ) : (
              <div className="mt-3 p-3 bg-slate-900 border border-kuvo-cream/30 rounded-2xl text-left space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-kuvo-cream flex items-center gap-1">
                    <span>⚡ ¿En cuánto se lo dejas?</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setIsBargainOpen(false);
                      setBargainInput('');
                      setAmountPaidStr(cartTotal.toString());
                    }}
                    className="text-[11px] text-slate-400 hover:text-rose-400 font-semibold"
                  >
                    Restablecer
                  </button>
                </div>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-kuvo-cream font-bold">$</span>
                  <input
                    type="number"
                    step="any"
                    min="0"
                    value={bargainInput}
                    onChange={(e) => {
                      const valStr = e.target.value;
                      setBargainInput(valStr);
                      const val = parseFloat(valStr);
                      if (!isNaN(val)) {
                        setAmountPaidStr(val.toString());
                      }
                    }}
                    placeholder={cartTotal.toString()}
                    autoFocus
                    className="w-full bg-slate-800 border border-slate-700 rounded-xl pl-7 pr-3 py-2 text-white font-black text-lg focus:outline-none focus:border-kuvo-cream"
                  />
                </div>
              </div>
            )}
          </div>

          {/* Payment Method Selector */}
          <div>
            <label className="block text-xs font-medium text-slate-400 mb-2">
              Método de Pago
            </label>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => {
                  setPaymentMethod('cash');
                  setAmountPaidStr(cartTotal.toString());
                }}
                className={`flex flex-col items-center justify-center gap-1.5 p-3 rounded-2xl border transition-all ${
                  paymentMethod === 'cash'
                    ? 'bg-kuvo-blue text-kuvo-cream border-kuvo-cream/50 font-bold shadow'
                    : 'bg-slate-800 text-slate-400 border-slate-700 hover:bg-slate-750'
                }`}
              >
                <Banknote className="w-6 h-6" />
                <span className="text-xs">Efectivo</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setPaymentMethod('transfer');
                  setAmountPaidStr(cartTotal.toString());
                }}
                className={`flex flex-col items-center justify-center gap-1.5 p-3 rounded-2xl border transition-all ${
                  paymentMethod === 'transfer'
                    ? 'bg-kuvo-blue text-kuvo-cream border-kuvo-cream/50 font-bold shadow'
                    : 'bg-slate-800 text-slate-400 border-slate-700 hover:bg-slate-750'
                }`}
              >
                <ArrowLeftRight className="w-6 h-6" />
                <span className="text-xs">Transferencia</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setPaymentMethod('card');
                  setAmountPaidStr(cartTotal.toString());
                }}
                className={`flex flex-col items-center justify-center gap-1.5 p-3 rounded-2xl border transition-all ${
                  paymentMethod === 'card'
                    ? 'bg-kuvo-blue text-kuvo-cream border-kuvo-cream/50 font-bold shadow'
                    : 'bg-slate-800 text-slate-400 border-slate-700 hover:bg-slate-750'
                }`}
              >
                <CreditCard className="w-6 h-6" />
                <span className="text-xs">Tarjeta / Clip</span>
              </button>
            </div>
          </div>

          {/* Cash Calculations */}
          {paymentMethod === 'cash' && (
            <div className="space-y-3 bg-slate-850 p-4 rounded-2xl border border-slate-800">
              <label className="block text-xs font-medium text-slate-300">
                Efectivo Recibido
              </label>

              {/* Quick Bill Chips */}
              <div className="flex flex-wrap gap-1.5">
                {billOptions.map((opt) => (
                  <button
                    key={opt.label}
                    type="button"
                    onClick={() => handleQuickBill(opt.value)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all ${
                      amountPaidNum === opt.value
                        ? 'bg-kuvo-cream text-kuvo-blue border-kuvo-cream font-black shadow-sm'
                        : 'bg-slate-800 text-slate-300 border-slate-750 hover:bg-slate-750'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              {/* Input for custom received amount */}
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 font-bold text-lg">
                  $
                </span>
                <input
                  type="number"
                  step="any"
                  value={amountPaidStr}
                  onChange={(e) => setAmountPaidStr(e.target.value)}
                  placeholder="0.00"
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl pl-8 pr-4 py-2.5 text-white font-bold text-xl tabular-nums focus:outline-none focus:border-emerald-500"
                />
              </div>

              {/* Change / Short Alert */}
              <div className="pt-1">
                {isShort ? (
                  <div className="flex items-center justify-between text-rose-400 text-sm font-semibold bg-rose-500/10 px-3 py-2 rounded-xl border border-rose-500/20">
                    <span>Faltan por cobrar:</span>
                    <span className="tabular-nums">
                      ${(effectiveTotal - amountPaidNum).toLocaleString('es-MX', { minimumFractionDigits: 2 })}
                    </span>
                  </div>
                ) : (
                  <div className="flex items-center justify-between text-emerald-300 text-base font-bold bg-emerald-500/10 px-3 py-2 rounded-xl border border-emerald-500/20">
                    <span>Cambio a devolver:</span>
                    <span className="text-xl text-emerald-400 tabular-nums">
                      ${change.toLocaleString('es-MX', { minimumFractionDigits: 2 })}
                    </span>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Optional Notes */}
          <div>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Nota opcional (ej. Nombre del cliente, número de mesa)"
              className="w-full bg-slate-800/80 border border-slate-750 rounded-xl px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
            />
          </div>
        </div>

        {/* Footer Confirmation */}
        <div className="p-4 pb-[calc(env(safe-area-inset-bottom,0px)+1rem)] sm:pb-4 bg-slate-850 border-t border-slate-800">
          <button
            onClick={handleComplete}
            disabled={isShort || isProcessing}
            className={`w-full flex items-center justify-center gap-2 py-3.5 rounded-2xl font-black text-base transition-all active:scale-[0.98] shadow-lg ${
              isShort || isProcessing
                ? 'bg-slate-800 text-slate-500 cursor-not-allowed shadow-none'
                : 'bg-kuvo-cream hover:bg-white text-kuvo-blue shadow-xl shadow-kuvo-cream/15'
            }`}
          >
            <Check className="w-5 h-5 stroke-[3]" />
            <span>
              {isProcessing
                ? 'Registrando...'
                : `Cobrar $${effectiveTotal.toLocaleString('es-MX', { minimumFractionDigits: 2 })}`}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};
