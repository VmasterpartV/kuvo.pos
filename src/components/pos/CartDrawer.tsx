import React, { useState, useMemo } from 'react';
import { usePOS } from '../../context/POSContext';
import type { CartItem } from '../../types/pos';
import { DiscountModal } from './DiscountModal';
import {
  X,
  Trash2,
  Plus,
  Minus,
  Percent,
  ShoppingBag,
  ArrowRight,
  Tag,
  BadgePercent,
  AlertTriangle,
} from 'lucide-react';

interface CartDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  onProceedToCheckout: () => void;
}

export const CartDrawer: React.FC<CartDrawerProps> = ({
  isOpen,
  onClose,
  onProceedToCheckout,
}) => {
  const {
    cart,
    cartCount,
    cartSubtotal,
    cartDiscountAmount,
    cartTotal,
    cartDiscount,
    promotions,
    appliedPromotions,
    updateCartQuantity,
    removeFromCart,
    clearCart,
    setItemDiscount,
    setOrderDiscount,
  } = usePOS();

  // Upsell tip for promotions
  const promoTip = useMemo(() => {
    for (const promo of promotions) {
      if (!promo.active || promo.quantityRequired <= 1) continue;
      const targetCats =
        promo.targetCategoryIds && promo.targetCategoryIds.length > 0
          ? promo.targetCategoryIds
          : promo.targetCategoryId
          ? [promo.targetCategoryId]
          : [];
      const count = cart
        .filter((i) => i.product.categoryId && targetCats.includes(i.product.categoryId))
        .reduce((s, i) => s + i.quantity, 0);
      if (count > 0) {
        const remainder = count % promo.quantityRequired;
        const needed = promo.quantityRequired - remainder;
        if (needed === 1) {
          return `¡Agrega 1 artículo más para aprovechar la promo "${promo.name}"!`;
        }
      }
    }
    return null;
  }, [cart, promotions]);

  // Total promo discount
  const promoDiscountSum = useMemo(
    () => appliedPromotions.reduce((s, p) => s + p.discountAmount, 0),
    [appliedPromotions]
  );
  const extraDiscountSum = Math.max(0, cartDiscountAmount - promoDiscountSum);

  // Discount modal state
  const [discountTarget, setDiscountTarget] = useState<{
    isOrder: boolean;
    item?: CartItem;
  } | null>(null);

  // Confirm clear cart state
  const [confirmClear, setConfirmClear] = useState(false);

  if (!isOpen) return null;

  return (
    <>
      <div className="fixed inset-0 z-40 bg-black/75 backdrop-blur-sm animate-in fade-in duration-200">
        <div
          className="fixed inset-y-0 right-0 z-40 w-full max-w-md bg-slate-900 border-l border-slate-800 shadow-2xl flex flex-col animate-in slide-in-from-right duration-250"
        >
          {/* Drawer Header */}
          <div className="flex items-center justify-between px-4 pt-[calc(env(safe-area-inset-top,0px)+0.85rem)] pb-3.5 border-b border-slate-800 bg-slate-850">
            <div className="flex items-center gap-2">
              <div className="w-6 h-6 rounded-lg bg-kuvo-blue flex items-center justify-center border border-kuvo-cream/30 text-kuvo-cream">
                <ShoppingBag className="w-3.5 h-3.5" />
              </div>
              <h2 className="font-extrabold text-base text-white">Carrito de Compra</h2>
              <span className="text-xs bg-slate-800 text-kuvo-cream px-2 py-0.5 rounded-full font-bold">
                {cartCount} {cartCount === 1 ? 'artículo' : 'artículos'}
              </span>
            </div>
            <div className="flex items-center gap-1">
              {cart.length > 0 && (
                confirmClear ? (
                  <div className="flex items-center gap-1.5 mr-1">
                    <span className="text-xs text-slate-300 font-medium">¿Cancelar venta?</span>
                    <button
                      onClick={() => { clearCart(); setConfirmClear(false); onClose(); }}
                      className="text-xs font-bold px-2 py-1 rounded-lg bg-rose-600 hover:bg-rose-500 text-white transition-colors"
                    >
                      Sí
                    </button>
                    <button
                      onClick={() => setConfirmClear(false)}
                      className="text-xs font-bold px-2 py-1 rounded-lg bg-slate-700 hover:bg-slate-600 text-slate-200 transition-colors"
                    >
                      No
                    </button>
                  </div>
                ) : (
                  <button
                    onClick={() => setConfirmClear(true)}
                    className="p-1.5 rounded-full text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 transition-colors"
                    title="Cancelar venta"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )
              )}
              <button
                onClick={() => { setConfirmClear(false); onClose(); }}
                className="p-1 rounded-full text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Cart Item List */}
          <div className="flex-1 overflow-y-auto p-4 space-y-3">
            {cart.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center p-6 text-slate-500 pb-[calc(env(safe-area-inset-bottom,0px)+2rem)]">
                <ShoppingBag className="w-16 h-16 stroke-1 mb-3 text-slate-600" />
                <p className="font-semibold text-base text-slate-300">El carrito está vacío</p>
                <p className="text-xs text-slate-500 mt-1 max-w-xs">
                  Toca cualquier producto del catálogo para agregarlo a la orden.
                </p>
              </div>
            ) : (
              cart.map((item) => {
                const lineSubtotal = item.product.price * item.quantity;
                let lineDiscount = 0;
                if (item.discountType && item.discountValue) {
                  if (item.discountType === 'percentage') {
                    lineDiscount = (lineSubtotal * item.discountValue) / 100;
                  } else {
                    lineDiscount = Math.min(lineSubtotal, item.discountValue);
                  }
                }
                const lineTotal = lineSubtotal - lineDiscount;

                return (
                  <div
                    key={item.product.id}
                    className="p-3 bg-slate-850 border border-slate-800 rounded-2xl flex flex-col gap-2 shadow-sm"
                  >
                    <div className="flex items-start justify-between gap-2.5">
                      {item.product.imageUrl && (
                        <img
                          src={item.product.imageUrl}
                          alt={item.product.name}
                          className="w-10 h-10 rounded-xl object-cover bg-slate-900 border border-slate-700 shrink-0 mt-0.5 shadow-sm"
                        />
                      )}
                      <div className="flex-1 min-w-0">
                        <h4 className="font-bold text-sm text-white leading-tight">
                          {item.product.name}
                        </h4>
                        <div className="flex items-center gap-2 mt-0.5">
                          <span className="text-xs text-slate-400">
                            ${item.product.price.toFixed(2)} c/u
                          </span>
                          {lineDiscount > 0 && (
                            <span className="text-[10px] font-semibold text-rose-400 bg-rose-500/10 px-1.5 py-0.5 rounded">
                              {item.discountType === 'percentage'
                                ? `-${item.discountValue}%`
                                : `-$${item.discountValue}`}
                            </span>
                          )}
                        </div>
                        {item.product.trackStock && item.product.stock <= 0 && (
                          <div className="flex items-center gap-1 text-[10px] font-semibold text-amber-300 bg-amber-500/15 border border-amber-500/25 px-1.5 py-0.5 rounded w-fit mt-1">
                            <AlertTriangle className="w-2.5 h-2.5 text-amber-400 shrink-0" />
                            <span>Stock 0 (recuerda actualizar)</span>
                          </div>
                        )}
                      </div>

                      <div className="text-right">
                        <span className="font-bold text-sm text-emerald-400 tabular-nums">
                          ${lineTotal.toFixed(2)}
                        </span>
                        {lineDiscount > 0 && (
                          <div className="text-[10px] text-slate-500 line-through">
                            ${lineSubtotal.toFixed(2)}
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Stepper & Item Discount Action */}
                    <div className="flex items-center justify-between pt-1 border-t border-slate-800/80">
                      {/* Quantity Stepper */}
                      <div className="flex items-center gap-1 bg-slate-800 rounded-xl p-0.5 border border-slate-755">
                        <button
                          onClick={() => updateCartQuantity(item.product.id, item.quantity - 1)}
                          className="w-7 h-7 flex items-center justify-center rounded-lg text-slate-300 hover:text-white hover:bg-slate-700 transition-colors"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className="w-8 text-center text-xs font-bold text-white tabular-nums">
                          {item.quantity}
                        </span>
                        <button
                          onClick={() => updateCartQuantity(item.product.id, item.quantity + 1)}
                          className="w-7 h-7 flex items-center justify-center rounded-lg text-slate-300 hover:text-white hover:bg-slate-700 transition-colors"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      {/* Item Discount button */}
                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={() => setDiscountTarget({ isOrder: false, item })}
                          className={`flex items-center gap-1 px-2.5 py-1 rounded-xl text-xs font-medium transition-colors ${
                            lineDiscount > 0
                              ? 'bg-rose-500/15 text-rose-300 border border-rose-500/30'
                              : 'bg-slate-800 text-slate-400 hover:text-slate-200 border border-slate-700/60'
                          }`}
                        >
                          <Percent className="w-3 h-3" />
                          <span>{lineDiscount > 0 ? 'Editar Dcto.' : 'Dcto.'}</span>
                        </button>

                        <button
                          onClick={() => removeFromCart(item.product.id)}
                          className="p-1.5 text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 rounded-lg transition-colors"
                          title="Eliminar del carrito"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Cart Footer */}
          {cart.length > 0 && (
            <div className="p-4 pb-[calc(env(safe-area-inset-bottom,0px)+1rem)] bg-slate-850 border-t border-slate-800 space-y-3">
              {/* Promo Tip Banner */}
              {promoTip && (
                <div className="p-2.5 bg-amber-500/10 border border-amber-500/25 rounded-2xl text-amber-300 text-xs flex items-center gap-2">
                  <span className="text-base shrink-0">💡</span>
                  <span className="font-medium leading-tight">{promoTip}</span>
                </div>
              )}

              {/* Applied Promotions List */}
              {appliedPromotions.length > 0 && (
                <div className="p-3 bg-kuvo-blue/20 border border-kuvo-cream/30 rounded-2xl space-y-1.5 shadow-sm">
                  <div className="flex items-center gap-1.5 text-xs font-black text-kuvo-cream uppercase tracking-wider">
                    <BadgePercent className="w-3.5 h-3.5 text-kuvo-cream" />
                    <span>Promociones Aplicadas</span>
                  </div>
                  {appliedPromotions.map((ap) => (
                    <div key={ap.promotionId} className="flex justify-between items-center text-xs">
                      <span className="text-white font-semibold">
                        {ap.promotionName} {ap.timesApplied > 1 && `(x${ap.timesApplied})`}
                      </span>
                      <span className="text-emerald-400 font-black tabular-nums">
                        -${ap.discountAmount.toFixed(2)}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              {/* Order Level Discount Button */}
              <div className="flex items-center">
                <button
                  onClick={() => setDiscountTarget({ isOrder: true })}
                  className={`flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-xl border transition-colors ${
                    cartDiscount
                      ? 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                      : 'bg-slate-800 text-slate-300 border-slate-700 hover:bg-slate-750'
                  }`}
                >
                  <Tag className="w-3.5 h-3.5" />
                  <span>
                    {cartDiscount
                      ? `Descuento Global: ${
                          cartDiscount.type === 'percentage'
                            ? `${cartDiscount.value}%`
                            : `$${cartDiscount.value}`
                        }`
                      : '+ Descuento a la Orden'}
                  </span>
                </button>
              </div>

              {/* Price Breakdown */}
              <div className="space-y-1.5 text-xs pt-1 border-t border-slate-800">
                <div className="flex justify-between text-slate-400">
                  <span>Subtotal:</span>
                  <span className="tabular-nums font-semibold">${cartSubtotal.toFixed(2)}</span>
                </div>
                {promoDiscountSum > 0 && (
                  <div className="flex justify-between text-emerald-400 font-semibold">
                    <span className="flex items-center gap-1">
                      <BadgePercent className="w-3 h-3 text-emerald-400" />
                      Ahorro por Promociones:
                    </span>
                    <span className="tabular-nums">-${promoDiscountSum.toFixed(2)}</span>
                  </div>
                )}
                {extraDiscountSum > 0 && (
                  <div className="flex justify-between text-rose-400 font-semibold">
                    <span>Descuentos Adicionales:</span>
                    <span className="tabular-nums">-${extraDiscountSum.toFixed(2)}</span>
                  </div>
                )}
                <div className="flex justify-between text-base font-black text-white pt-1 border-t border-slate-750">
                  <span>TOTAL:</span>
                  <span className="text-xl text-emerald-400 tabular-nums">
                    ${cartTotal.toLocaleString('es-MX', { minimumFractionDigits: 2 })}
                  </span>
                </div>
              </div>

              {/* Checkout Action Button */}
              <button
                onClick={() => {
                  onProceedToCheckout();
                  onClose();
                }}
                className="w-full flex items-center justify-center gap-2 py-3.5 bg-kuvo-cream hover:bg-white text-kuvo-blue font-black text-base rounded-2xl shadow-xl shadow-kuvo-cream/15 active:scale-[0.98] transition-all"
              >
                <span>Cobrar ${cartTotal.toLocaleString('es-MX', { minimumFractionDigits: 2 })}</span>
                <ArrowRight className="w-5 h-5 stroke-[3]" />
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Discount Modal */}
      {discountTarget && (
        <DiscountModal
          isOpen={true}
          onClose={() => setDiscountTarget(null)}
          title={
            discountTarget.isOrder
              ? 'Descuento a la Orden Completa'
              : `Descuento para ${discountTarget.item?.product.name}`
          }
          currentType={
            discountTarget.isOrder
              ? cartDiscount?.type
              : discountTarget.item?.discountType
          }
          currentValue={
            discountTarget.isOrder
              ? cartDiscount?.value
              : discountTarget.item?.discountValue
          }
          orderSubtotal={discountTarget.isOrder ? cartSubtotal : undefined}
          onApply={(type, value) => {
            if (discountTarget.isOrder) {
              setOrderDiscount(type, value);
            } else if (discountTarget.item) {
              setItemDiscount(discountTarget.item.product.id, type, value);
            }
          }}
        />
      )}
    </>
  );
};
