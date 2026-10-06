import React from 'react';
import type { Product } from '../../types/pos';
import { Plus, Minus, AlertTriangle } from 'lucide-react';

interface ProductCardProps {
  product: Product;
  onAddToCart: (product: Product) => void;
  onDecrease?: (product: Product) => void;
  cartQuantity?: number;
}

export const ProductCard: React.FC<ProductCardProps> = ({
  product,
  onAddToCart,
  onDecrease,
  cartQuantity = 0,
}) => {
  const isOutOfStock = product.trackStock && product.stock <= 0;
  const isLowStock =
    product.trackStock &&
    product.stock > 0 &&
    product.stock <= (product.minStockAlert ?? 3);

  return (
    <div
      onClick={() => onAddToCart(product)}
      role="button"
      tabIndex={0}
      className={`p-2.5 sm:p-3 bg-slate-850 border rounded-2xl flex items-center justify-between gap-3 shadow-sm transition-all select-none cursor-pointer ${
        cartQuantity > 0
          ? 'border-kuvo-cream/40 bg-slate-850 hover:bg-slate-800 shadow-md shadow-kuvo-blue/20'
          : isOutOfStock
          ? 'border-amber-500/30 hover:border-amber-500/60 hover:bg-slate-800 active:scale-[0.99]'
          : 'border-slate-800 hover:border-slate-700 hover:bg-slate-800/80 active:scale-[0.99]'
      }`}
      style={{
        borderLeftColor: product.color || '#003B65',
        borderLeftWidth: '4px',
      }}
    >
      {/* Thumbnail */}
      {product.imageUrl ? (
        <img
          src={product.imageUrl}
          alt={product.name}
          className="w-12 h-12 aspect-square rounded-xl object-cover bg-slate-900 border border-slate-750 shrink-0 shadow-sm"
          loading="lazy"
        />
      ) : (
        <div
          className="w-12 h-12 aspect-square rounded-xl flex items-center justify-center text-sm font-bold bg-slate-800 border border-slate-750 shrink-0 shadow-sm"
          style={{ color: product.color || '#FEFADF' }}
        >
          {product.name.charAt(0).toUpperCase()}
        </div>
      )}

      {/* Details */}
      <div className="flex-1 min-w-0">
        <h4 className="font-bold text-sm text-white leading-snug line-clamp-2">
          {product.name}
        </h4>

        <div className="flex items-center gap-2 mt-0.5 text-xs flex-wrap">
          <span className="font-bold text-base text-kuvo-cream tabular-nums">
            ${product.price.toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </span>

          {product.trackStock && (
            <span
              className={`text-[10px] font-semibold px-1.5 py-0.5 rounded flex items-center gap-0.5 ${
                isOutOfStock
                  ? 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
                  : isLowStock
                  ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                  : 'text-slate-400'
              }`}
              title={isOutOfStock ? 'Stock registrado en 0. Puedes venderlo de todos modos.' : undefined}
            >
              {(isLowStock || isOutOfStock) && <AlertTriangle className="w-2.5 h-2.5" />}
              {isOutOfStock ? '0 stock (Permitido vender)' : `${product.stock} disp.`}
            </span>
          )}
        </div>
      </div>

      {/* Right Controls */}
      <div className="shrink-0 flex items-center">
        {cartQuantity > 0 ? (
          <div
            className="flex items-center gap-1.5 bg-slate-800 border border-kuvo-cream/30 rounded-xl p-1 shadow-sm"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => onDecrease?.(product)}
              className="w-7 h-7 flex items-center justify-center text-slate-300 hover:text-white rounded-lg hover:bg-slate-700 active:scale-90 transition-all cursor-pointer"
              title="Restar 1"
            >
              <Minus className="w-3.5 h-3.5 stroke-[2.5]" />
            </button>
            <span className="w-6 text-center text-xs font-black text-kuvo-cream tabular-nums">
              {cartQuantity}
            </span>
            <button
              type="button"
              onClick={() => onAddToCart(product)}
              className="w-7 h-7 flex items-center justify-center bg-kuvo-cream text-kuvo-blue font-bold rounded-lg hover:bg-white active:scale-90 transition-all shadow-sm cursor-pointer"
              title="Sumar 1"
            >
              <Plus className="w-3.5 h-3.5 stroke-[3]" />
            </button>
          </div>
        ) : isOutOfStock ? (
          <div
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/30 text-amber-300 transition-colors shadow-xs"
            title="Producto sin stock registrado. Toca para vender."
          >
            <Plus className="w-3.5 h-3.5 stroke-[3]" />
            <span className="text-[10px] font-bold">Vender</span>
          </div>
        ) : (
          <div className="w-8 h-8 rounded-xl flex items-center justify-center bg-kuvo-blue/50 border border-kuvo-cream/30 text-kuvo-cream hover:bg-kuvo-cream hover:text-kuvo-blue transition-colors shadow-sm">
            <Plus className="w-4 h-4 stroke-[2.5]" />
          </div>
        )}
      </div>
    </div>
  );
};
