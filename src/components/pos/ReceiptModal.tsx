import React, { useState } from 'react';
import type { Sale } from '../../types/pos';
import { usePOS } from '../../context/POSContext';
import {
  CheckCircle2,
  MessageCircle,
  Printer,
  Plus,
  X,
  MapPin,
  Ban,
  AlertTriangle,
} from 'lucide-react';

interface ReceiptModalProps {
  sale: Sale | null;
  isOpen: boolean;
  onClose: () => void;
  onNewSale?: () => void;
}

export const ReceiptModal: React.FC<ReceiptModalProps> = ({
  sale,
  isOpen,
  onClose,
  onNewSale,
}) => {
  const { cancelSale } = usePOS();
  const [isConfirmCancelOpen, setIsConfirmCancelOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
  const [isCancelling, setIsCancelling] = useState(false);

  if (!isOpen || !sale) return null;

  const isCancelled = sale.status === 'cancelled';

  const paymentLabels = {
    cash: 'Efectivo',
    card: 'Tarjeta / Clip',
    transfer: 'Transferencia SPEI',
    other: 'Otro',
  };

  const formattedDate = new Date(sale.createdAt).toLocaleString('es-MX', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });

  // Prepare text for WhatsApp ticket sharing
  const generateWhatsAppText = () => {
    let text = isCancelled
      ? `*⚠️ [VENTA CANCELADA] - KUVO*\n`
      : `*🛍️ KUVO - COMPROBANTE DE COMPRA*\n`;
    text += `Folio: ${sale.folio}\n`;
    text += `Fecha: ${formattedDate}\n`;
    if (isCancelled && sale.cancelledAt) {
      text += `Cancelado el: ${new Date(sale.cancelledAt).toLocaleString('es-MX', {
        dateStyle: 'short',
        timeStyle: 'short',
      })}\n`;
      if (sale.cancellationReason) {
        text += `Motivo: ${sale.cancellationReason}\n`;
      }
    }
    if (sale.locationName) {
      text += `Lugar: ${sale.locationName}\n`;
    }
    text += `Vendedor: ${sale.deviceName}\n`;
    text += `--------------------------------\n`;

    for (const item of sale.items) {
      text += `${item.quantity}x ${item.productName} - $${item.total.toFixed(2)}\n`;
    }

    text += `--------------------------------\n`;
    if (sale.discountAmount > 0) {
      text += `Subtotal: $${sale.subtotal.toFixed(2)}\n`;
      if (sale.appliedPromotions && sale.appliedPromotions.length > 0) {
        for (const promo of sale.appliedPromotions) {
          text += `🏷️ Promo ${promo.promotionName}: -$${promo.discountAmount.toFixed(2)}\n`;
        }
      } else {
        text += `Descuento: -$${sale.discountAmount.toFixed(2)}\n`;
      }
    }

    if (isCancelled) {
      text += `*TOTAL: $0.00 (VENTA CANCELADA)*\n`;
    } else {
      text += `*TOTAL: $${sale.total.toFixed(2)}*\n`;
      text += `Pago: ${paymentLabels[sale.paymentMethod]}\n`;
      if (sale.paymentMethod === 'cash') {
        text += `Recibido: $${sale.amountPaid.toFixed(2)}\n`;
        text += `Cambio: $${sale.change.toFixed(2)}\n`;
      }
      text += `\n¡Gracias por tu compra en KUVO! ✨`;
    }

    return encodeURIComponent(text);
  };

  const handleShareWhatsApp = () => {
    const text = generateWhatsAppText();
    window.open(`https://wa.me/?text=${text}`, '_blank');
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 pt-[calc(env(safe-area-inset-top,0px)+0.75rem)] pb-[calc(env(safe-area-inset-bottom,0px)+0.75rem)] bg-black/85 backdrop-blur-md animate-in fade-in duration-200">
      <div className="bg-slate-900 border border-slate-800 rounded-3xl w-full max-w-sm overflow-hidden shadow-2xl flex flex-col max-h-[92vh]">
        {/* Top Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-slate-800 bg-slate-850">
          <div className="flex items-center gap-1.5 font-bold text-sm">
            {isCancelled ? (
              <>
                <Ban className="w-4 h-4 text-rose-400" />
                <span className="text-rose-400">Venta Cancelada</span>
              </>
            ) : (
              <>
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                <span className="text-kuvo-cream">Venta Registrada</span>
              </>
            )}
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-full text-slate-400 hover:text-white hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Printable Ticket Receipt */}
        <div className="p-5 overflow-y-auto font-mono text-xs text-slate-300 space-y-3 bg-white text-slate-900 rounded-2xl mx-4 my-3 shadow-inner">
          {/* Cancelled Banner on Paper */}
          {isCancelled && (
            <div className="p-2.5 bg-rose-50 border-2 border-dashed border-rose-300 rounded-xl text-center font-sans">
              <span className="text-xs font-black text-rose-600 uppercase tracking-widest flex items-center justify-center gap-1">
                <Ban className="w-3.5 h-3.5 text-rose-600" />
                Ticket Cancelado
              </span>
              {sale.cancelledAt && (
                <span className="text-[10px] text-rose-500 block mt-0.5">
                  Cancelado el {new Date(sale.cancelledAt).toLocaleString('es-MX', {
                    dateStyle: 'short',
                    timeStyle: 'short',
                  })}
                </span>
              )}
              {sale.cancellationReason && (
                <span className="text-[10px] text-rose-700 italic block mt-0.5 font-medium">
                  Motivo: "{sale.cancellationReason}"
                </span>
              )}
            </div>
          )}

          <div className="text-center pb-2 border-b border-dashed border-slate-300">
            <div className="flex items-center justify-center gap-2 mb-1">
              <img
                src={`${import.meta.env.BASE_URL}brand-logo.png`}
                alt="KUVO"
                className="w-8 h-8 rounded-lg object-cover shadow-sm bg-kuvo-blue"
              />
              <h4 className="font-black text-xl text-slate-950 uppercase tracking-widest font-sans">
                KUVO
              </h4>
            </div>
            <p className="text-[10px] text-slate-500 uppercase tracking-wider font-semibold font-sans">Comprobante de Compra</p>
            <p className="text-[11px] text-slate-500 mt-0.5">{formattedDate}</p>
            <p className="text-[11px] font-bold text-slate-700 mt-0.5">{sale.folio}</p>
            {sale.locationName && (
              <div className="flex items-center justify-center gap-1 text-[11px] text-kuvo-blue font-semibold mt-1">
                <MapPin className="w-3 h-3 text-kuvo-blue" />
                <span>{sale.locationName}</span>
              </div>
            )}
            <p className="text-[10px] text-slate-500 mt-0.5">Vendedor: {sale.deviceName}</p>
          </div>

          {/* Items */}
          <div className="space-y-1.5 py-1 border-b border-dashed border-slate-300">
            {sale.items.map((item, idx) => (
              <div key={idx} className="flex justify-between items-start text-xs">
                <div className="pr-2">
                  <span className="font-bold">{item.quantity}x</span> {item.productName}
                </div>
                <div className="font-bold tabular-nums">
                  ${item.total.toLocaleString('es-MX', { minimumFractionDigits: 2 })}
                </div>
              </div>
            ))}
          </div>

          {/* Totals */}
          <div className="space-y-1 pt-1 text-xs">
            {sale.discountAmount > 0 && (
              <div className="flex justify-between text-slate-600">
                <span>Subtotal:</span>
                <span>${sale.subtotal.toFixed(2)}</span>
              </div>
            )}

            {sale.appliedPromotions && sale.appliedPromotions.length > 0 && (
              <div className="py-0.5 space-y-0.5">
                {sale.appliedPromotions.map((p, idx) => (
                  <div key={idx} className="flex justify-between text-emerald-700 font-semibold text-[11px]">
                    <span>🏷️ {p.promotionName}{p.timesApplied > 1 ? ` (x${p.timesApplied})` : ''}:</span>
                    <span>-${p.discountAmount.toFixed(2)}</span>
                  </div>
                ))}
              </div>
            )}

            {sale.discountAmount > 0 && (!sale.appliedPromotions || sale.appliedPromotions.length === 0) && (
              <div className="flex justify-between text-rose-600 font-semibold">
                <span>Descuento:</span>
                <span>-${sale.discountAmount.toFixed(2)}</span>
              </div>
            )}

            <div className="flex justify-between font-black text-sm text-slate-950 pt-1 border-t border-slate-200">
              <span>TOTAL:</span>
              <div className="text-right">
                {isCancelled ? (
                  <>
                    <span className="line-through text-slate-400 text-xs mr-1.5">
                      ${sale.total.toLocaleString('es-MX', { minimumFractionDigits: 2 })}
                    </span>
                    <span className="text-rose-600 font-bold">$0.00</span>
                  </>
                ) : (
                  <span>${sale.total.toLocaleString('es-MX', { minimumFractionDigits: 2 })}</span>
                )}
              </div>
            </div>

            <div className="pt-2 text-[11px] text-slate-600 space-y-0.5">
              <div className="flex justify-between">
                <span>Método de Pago:</span>
                <span className="font-bold">{paymentLabels[sale.paymentMethod]}</span>
              </div>
              {sale.paymentMethod === 'cash' && (
                <>
                  <div className="flex justify-between">
                    <span>Recibido:</span>
                    <span>${sale.amountPaid.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between font-bold text-slate-900">
                    <span>Cambio:</span>
                    <span>${sale.change.toFixed(2)}</span>
                  </div>
                </>
              )}
            </div>

            {sale.notes && (
              <div className="pt-2 text-[10px] text-slate-500 italic text-center">
                "{sale.notes}"
              </div>
            )}
          </div>

          <div className="text-center pt-2 text-[10px] text-slate-500">
            ¡Muchas gracias por su preferencia!
          </div>
        </div>

        {/* Action Buttons */}
        <div className="p-4 bg-slate-850 border-t border-slate-800 space-y-2">
          {isConfirmCancelOpen ? (
            <div className="p-3 bg-rose-500/10 border border-rose-500/30 rounded-2xl space-y-2 animate-in fade-in">
              <div className="flex items-start gap-2 text-rose-200 text-xs">
                <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold text-rose-300">¿Cancelar ticket {sale.folio}?</p>
                  <p className="text-[11px] text-slate-300 mt-0.5">
                    Se devolverán <strong>{sale.items.reduce((acc, i) => acc + i.quantity, 0)} piezas</strong> al inventario y el importe no se contará en los ingresos.
                  </p>
                </div>
              </div>
              <input
                type="text"
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                placeholder="Motivo (opcional, ej. cambio de parecer, cambio de modelo...)"
                className="w-full bg-slate-900 border border-slate-750 rounded-xl px-2.5 py-1.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-rose-400 font-sans"
              />
              <div className="flex gap-2 justify-end pt-1">
                <button
                  type="button"
                  onClick={() => setIsConfirmCancelOpen(false)}
                  className="px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
                >
                  Regresar
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    setIsCancelling(true);
                    try {
                      await cancelSale(sale.id, cancelReason);
                      setIsConfirmCancelOpen(false);
                    } finally {
                      setIsCancelling(false);
                    }
                  }}
                  disabled={isCancelling}
                  className="px-3 py-1.5 bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs rounded-lg shadow transition-all active:scale-95 disabled:opacity-50"
                >
                  {isCancelling ? 'Cancelando...' : 'Confirmar Cancelación'}
                </button>
              </div>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={handleShareWhatsApp}
                  className="flex items-center justify-center gap-1.5 py-2.5 px-3 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs rounded-xl transition-all shadow-md active:scale-95"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>WhatsApp</span>
                </button>
                <button
                  onClick={handlePrint}
                  className="flex items-center justify-center gap-1.5 py-2.5 px-3 bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-xs rounded-xl transition-all active:scale-95"
                >
                  <Printer className="w-4 h-4" />
                  <span>Imprimir</span>
                </button>
              </div>

              <button
                onClick={() => { onNewSale?.(); onClose(); }}
                className="w-full flex items-center justify-center gap-2 py-3 bg-kuvo-cream hover:bg-white text-kuvo-blue font-black text-sm rounded-xl shadow-lg shadow-kuvo-cream/15 transition-all active:scale-95"
              >
                <Plus className="w-4 h-4 stroke-[3px]" />
                <span>{isCancelled ? 'Cerrar' : 'Nueva Venta'}</span>
              </button>

              {!isCancelled ? (
                <div className="pt-1 border-t border-slate-800/60 text-center">
                  <button
                    type="button"
                    onClick={() => setIsConfirmCancelOpen(true)}
                    className="text-[11px] text-rose-400 hover:text-rose-300 transition-colors font-medium"
                  >
                    Cancelar esta venta y devolver piezas
                  </button>
                </div>
              ) : (
                <div className="text-center py-0.5 text-[11px] text-rose-400 font-semibold flex items-center justify-center gap-1">
                  <Ban className="w-3.5 h-3.5" />
                  <span>Ticket cancelado (Piezas devueltas al inventario)</span>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
