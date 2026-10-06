import React, { useState, useMemo } from 'react';
import { usePOS } from '../../context/POSContext';
import type { Product } from '../../types/pos';
import { ProductCard } from './ProductCard';
import { CustomItemModal } from './CustomItemModal';
import { Search, X, ShoppingBag, ArrowRight, Flame, ArrowUpDown, Zap } from 'lucide-react';

interface ProductGridProps {
  onOpenCart: () => void;
  onProceedToCheckout: () => void;
}

export const ProductGrid: React.FC<ProductGridProps> = ({
  onOpenCart,
  onProceedToCheckout,
}) => {
  const {
    products,
    categories,
    sales,
    cart,
    addToCart,
    updateCartQuantity,
    removeFromCart,
    cartCount,
    cartTotal,
  } = usePOS();

  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [sortBy, setSortBy] = useState<'bestsellers' | 'name'>('bestsellers');
  const [isCustomItemOpen, setIsCustomItemOpen] = useState<boolean>(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Quick temporary toast notification
  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage(null);
    }, 2500);
  };

  // Historical units sold per product
  const productSalesCount = useMemo(() => {
    const counts: Record<string, number> = {};
    if (!sales || !Array.isArray(sales)) return counts;

    for (const sale of sales) {
      if (sale.cancelledAt || sale.status === 'cancelled') continue;
      if (!sale.items || !Array.isArray(sale.items)) continue;

      for (const item of sale.items) {
        if (item.productId) {
          counts[item.productId] = (counts[item.productId] || 0) + (Number(item.quantity) || 1);
        }
      }
    }
    return counts;
  }, [sales]);

  // Category counts and sorted categories (highest product count first)
  const { categoryCounts, sortedCategories } = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const p of products) {
      if (p.categoryId) {
        counts[p.categoryId] = (counts[p.categoryId] || 0) + 1;
      }
    }

    const sorted = [...categories].sort((a, b) => {
      const countA = counts[a.id] || 0;
      const countB = counts[b.id] || 0;
      if (countB !== countA) {
        return countB - countA;
      }
      return a.name.localeCompare(b.name);
    });

    return { categoryCounts: counts, sortedCategories: sorted };
  }, [categories, products]);

  // Quick decrease quantity or remove from cart
  const handleDecrease = (p: Product) => {
    const currentQty = cartQtyMap[p.id] || 0;
    if (currentQty <= 1) {
      removeFromCart(p.id);
      showToast(`-1 ${p.name}`);
    } else {
      updateCartQuantity(p.id, currentQty - 1);
      showToast(`-1 ${p.name}`);
    }
  };

  // Quantity map for quick lookup
  const cartQtyMap = useMemo(() => {
    const map: Record<string, number> = {};
    for (const item of cart) {
      map[item.product.id] = item.quantity;
    }
    return map;
  }, [cart]);

  // Filter products by category & search query, sorted according to sortBy
  const filteredProducts = useMemo(() => {
    const list = products.filter((prod) => {
      const matchesCategory =
        selectedCategory === 'all' || prod.categoryId === selectedCategory;

      const q = searchQuery.toLowerCase().trim();
      const matchesSearch =
        !q ||
        prod.name.toLowerCase().includes(q) ||
        (prod.sku && prod.sku.toLowerCase().includes(q)) ||
        (prod.barcode && prod.barcode.includes(q));

      return matchesCategory && matchesSearch;
    });

    return list.sort((a, b) => {
      if (sortBy === 'bestsellers') {
        const soldA = productSalesCount[a.id] || 0;
        const soldB = productSalesCount[b.id] || 0;
        if (soldB !== soldA) {
          return soldB - soldA; // Highest sold first
        }
        return a.name.localeCompare(b.name);
      }
      return a.name.localeCompare(b.name);
    });
  }, [products, selectedCategory, searchQuery, sortBy, productSalesCount]);

  return (
    <div className="flex flex-col h-full pb-36">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed top-16 left-1/2 -translate-x-1/2 z-50 bg-slate-900 border border-emerald-500/50 text-white px-4 py-2 rounded-2xl shadow-xl text-xs font-semibold flex items-center gap-2 animate-in fade-in slide-in-from-top duration-200">
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Top Search Toolbar */}
      <div className="px-3 pt-3 pb-2 max-w-7xl mx-auto w-full space-y-2">
        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar producto o SKU..."
              className="w-full bg-slate-850 border border-slate-750 rounded-2xl pl-10 pr-9 py-2.5 text-sm text-white placeholder-slate-400 focus:outline-none focus:border-kuvo-cream transition-colors shadow-inner"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="p-1 rounded-full text-slate-400 hover:text-white absolute right-2.5 top-1/2 -translate-y-1/2"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Quick Sort Toggle Button */}
          <button
            type="button"
            onClick={() => setSortBy(prev => prev === 'bestsellers' ? 'name' : 'bestsellers')}
            className={`flex items-center gap-1.5 px-3 py-2.5 rounded-2xl border text-xs font-bold transition-all select-none active:scale-95 cursor-pointer shrink-0 ${
              sortBy === 'bestsellers'
                ? 'bg-amber-500/15 border-amber-500/35 text-amber-300 hover:bg-amber-500/25 shadow-xs'
                : 'bg-slate-850 border-slate-750 text-slate-300 hover:text-white hover:bg-slate-800'
            }`}
            title={sortBy === 'bestsellers' ? 'Orden: Más vendidos histórico (clic para A-Z)' : 'Orden: A-Z (clic para Más vendidos)'}
          >
            {sortBy === 'bestsellers' ? (
              <>
                <Flame className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                <span>Top</span>
              </>
            ) : (
              <>
                <ArrowUpDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                <span>A-Z</span>
              </>
            )}
          </button>

          {/* Quick Custom Item Button (+ Monto) */}
          <button
            type="button"
            onClick={() => setIsCustomItemOpen(true)}
            className="flex items-center gap-1.5 px-3 py-2.5 rounded-2xl border border-amber-500/40 text-xs font-black transition-all select-none active:scale-95 cursor-pointer shrink-0 bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 shadow-xs"
            title="Cobro rápido / Personalizado (+ Monto)"
          >
            <Zap className="w-3.5 h-3.5 fill-current" />
            <span>+ Monto</span>
          </button>
        </div>

        {/* Categories Horizontal Scroll */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-1">
          <button
            onClick={() => setSelectedCategory('all')}
            className={`px-3 py-1.5 rounded-xl text-xs whitespace-nowrap transition-all select-none active:scale-95 ${
              selectedCategory === 'all'
                ? 'bg-kuvo-cream text-kuvo-blue shadow-md shadow-kuvo-cream/15 font-black'
                : 'bg-slate-800 text-slate-400 hover:text-slate-200 border border-slate-750 font-semibold'
            }`}
          >
            Todos ({products.length})
          </button>
          {sortedCategories.map((cat) => {
            const isSelected = selectedCategory === cat.id;
            const count = categoryCounts[cat.id] || 0;
            return (
              <button
                key={cat.id}
                onClick={() => setSelectedCategory(cat.id)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs whitespace-nowrap transition-all select-none active:scale-95 border ${
                  isSelected
                    ? 'bg-kuvo-blue text-kuvo-cream border-kuvo-cream/40 shadow-sm font-bold'
                    : 'bg-slate-850 text-slate-400 hover:text-slate-200 border-slate-750 font-semibold'
                }`}
              >
                <span
                  className="w-2 h-2 rounded-full"
                  style={{ backgroundColor: cat.color || '#003B65' }}
                />
                <span>{cat.name}</span>
                <span className="text-[10px] opacity-60">({count})</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Product Cards List (1 column, compact horizontal cards similar to catalog) */}
      <div className="flex-1 px-3 py-2 max-w-3xl mx-auto w-full">
        {filteredProducts.length === 0 ? (
          <div className="flex flex-col items-center justify-center p-8 text-center text-slate-500 my-8">
            <p className="font-semibold text-sm text-slate-400">
              No se encontraron productos
            </p>
            <p className="text-xs text-slate-500 mt-1">
              Prueba cambiando la búsqueda o revisa la pestaña de Catálogo para agregar productos.
            </p>
          </div>
        ) : (
          <div className="space-y-2">
            {filteredProducts.map((product) => (
              <ProductCard
                key={product.id}
                product={product}
                onAddToCart={(p) => {
                  addToCart(p);
                  if (p.trackStock && p.stock <= 0) {
                    showToast(`+1 ${p.name} (⚠️ Stock en 0)`);
                  } else {
                    showToast(`+1 ${p.name}`);
                  }
                }}
                onDecrease={handleDecrease}
                cartQuantity={cartQtyMap[product.id] || 0}
              />
            ))}
          </div>
        )}
      </div>

      {/* Floating Bottom Cart Bar */}
      {cartCount > 0 && (
        <div className="fixed bottom-[calc(4.85rem+env(safe-area-inset-bottom,0px))] sm:bottom-20 left-3 right-3 sm:left-auto sm:right-6 sm:w-96 z-20 animate-in slide-in-from-bottom duration-250">
          <div className="bg-slate-900/95 backdrop-blur-md border border-kuvo-cream/30 p-2.5 rounded-2xl shadow-2xl flex items-center justify-between gap-3 ring-1 ring-black/40">
            <button
              onClick={onOpenCart}
              className="flex items-center gap-2.5 pl-2 text-left flex-1"
            >
              <div className="relative bg-kuvo-cream text-kuvo-blue p-2 rounded-xl">
                <ShoppingBag className="w-5 h-5 stroke-[2.5]" />
                <span className="absolute -top-1 -right-1 bg-kuvo-blue text-kuvo-cream border border-kuvo-cream font-black text-[10px] w-4 h-4 rounded-full flex items-center justify-center">
                  {cartCount}
                </span>
              </div>
              <div>
                <span className="text-[11px] text-slate-400 font-medium block">
                  {cartCount} {cartCount === 1 ? 'producto' : 'productos'}
                </span>
                <span className="text-base font-black text-white tabular-nums">
                  ${cartTotal.toLocaleString('es-MX', { minimumFractionDigits: 2 })}
                </span>
              </div>
            </button>

            <button
              onClick={onProceedToCheckout}
              className="flex items-center gap-1.5 px-4 py-2.5 bg-kuvo-cream hover:bg-white text-kuvo-blue font-black text-xs sm:text-sm rounded-xl shadow-lg shadow-kuvo-cream/20 active:scale-95 transition-all"
            >
              <span>Cobrar</span>
              <ArrowRight className="w-4 h-4 stroke-[3]" />
            </button>
          </div>
        </div>
      )}

      {/* Quick Custom Item Modal */}
      <CustomItemModal
        isOpen={isCustomItemOpen}
        onClose={() => setIsCustomItemOpen(false)}
        onProceedToCheckout={onProceedToCheckout}
      />
    </div>
  );
};
