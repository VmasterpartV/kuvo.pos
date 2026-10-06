import React, { useState, useMemo } from 'react';
import { usePOS } from '../../context/POSContext';
import type { Product } from '../../types/pos';
import { ProductFormModal } from './ProductFormModal';
import { CategoryManagerModal } from './CategoryManagerModal';
import { PromotionModal } from '../promotions/PromotionModal';
import { ShareCatalogModal } from '../catalog/ShareCatalogModal';
import {
  Plus,
  Search,
  Tag,
  AlertTriangle,
  Minus,
  Edit2,
  X,
  BadgePercent,
  Share2,
  Eye,
  QrCode,
} from 'lucide-react';

interface ProductListProps {
  onOpenPublicCatalog?: () => void;
}

export const ProductList: React.FC<ProductListProps> = ({ onOpenPublicCatalog }) => {
  const { products, categories, saveProduct } = usePOS();

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [isCategoryModalOpen, setIsCategoryModalOpen] = useState(false);
  const [isPromotionModalOpen, setIsPromotionModalOpen] = useState(false);
  const [isShareModalOpen, setIsShareModalOpen] = useState(false);

  // Filter products
  const filteredProducts = useMemo(() => {
    return products.filter((prod) => {
      const matchesCat =
        selectedCategory === 'all' || prod.categoryId === selectedCategory;
      const q = searchQuery.toLowerCase().trim();
      const matchesQuery =
        !q ||
        prod.name.toLowerCase().includes(q) ||
        (prod.sku && prod.sku.toLowerCase().includes(q)) ||
        (prod.barcode && prod.barcode.includes(q));
      return matchesCat && matchesQuery;
    });
  }, [products, selectedCategory, searchQuery]);

  // Inventory stats
  const stats = useMemo(() => {
    let outOfStock = 0;
    let lowStock = 0;
    let totalStock = 0;

    for (const p of products) {
      if (p.trackStock) {
        totalStock += p.stock;
        if (p.stock <= 0) outOfStock++;
        else if (p.stock <= (p.minStockAlert ?? 3)) lowStock++;
      }
    }

    return { outOfStock, lowStock, totalStock };
  }, [products]);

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

  // Quick stock adjustment (+1 / -1)
  const handleAdjustStock = async (product: Product, delta: number) => {
    if (!product.trackStock) return;
    const newStock = Math.max(0, product.stock + delta);
    await saveProduct({
      ...product,
      stock: newStock,
      updatedAt: Date.now(),
    });
  };

  return (
    <div className="flex flex-col h-full pb-[calc(7rem+env(safe-area-inset-bottom,0px))] max-w-7xl mx-auto w-full px-3 py-3 space-y-3">
      {/* Public Catalog Header Banner */}
      <div className="bg-slate-850 border border-kuvo-cream/20 rounded-2xl p-3 sm:p-4 flex items-center justify-between gap-3 shadow-md bg-gradient-to-r from-kuvo-blue/40 via-slate-850 to-slate-850">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-2xl bg-kuvo-blue border border-kuvo-cream/25 flex items-center justify-center text-kuvo-cream shadow-sm shrink-0">
            <QrCode className="w-5 h-5 stroke-[2.2]" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <h3 className="font-bold text-xs sm:text-sm text-white truncate">Catálogo Digital para Clientes</h3>
              <span className="text-[9px] font-black text-kuvo-cream bg-kuvo-blue/90 border border-kuvo-cream/30 px-1.5 py-0.2 rounded-full uppercase tracking-wider">
                Público
              </span>
            </div>
            <p className="text-[11px] text-slate-400 truncate">
              Comparte el enlace o código QR para que tus clientes vean fotos y precios sin ver stock.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {onOpenPublicCatalog && (
            <button
              onClick={onOpenPublicCatalog}
              className="px-3 py-1.5 sm:px-3.5 sm:py-2 bg-slate-800 hover:bg-slate-750 text-slate-200 hover:text-white font-bold text-xs rounded-xl border border-slate-700 transition-all flex items-center gap-1.5 shadow-xs cursor-pointer active:scale-95"
              title="Ver cómo ven el catálogo tus clientes"
            >
              <Eye className="w-3.5 h-3.5 text-kuvo-cream stroke-[2.2]" />
              <span className="whitespace-nowrap">Ver Catálogo</span>
            </button>
          )}

          <button
            onClick={() => setIsShareModalOpen(true)}
            className="px-3 py-1.5 sm:px-3.5 sm:py-2 bg-kuvo-cream hover:bg-white text-kuvo-blue font-black text-xs rounded-xl shadow-md shadow-kuvo-cream/15 transition-all flex items-center gap-1.5 cursor-pointer active:scale-95"
            title="Compartir link y código QR"
          >
            <Share2 className="w-3.5 h-3.5 stroke-[2.5]" />
            <span className="whitespace-nowrap">Compartir</span>
          </button>
        </div>
      </div>

      {/* Top Banner Stats */}
      <div className="grid grid-cols-3 gap-2">
        <div className="p-3 bg-slate-850 border border-slate-800 rounded-2xl">
          <span className="text-[10px] text-slate-400 font-semibold block uppercase">
            Productos
          </span>
          <span className="text-xl font-bold text-white tabular-nums">
            {products.length}
          </span>
        </div>

        <div className="p-3 bg-slate-850 border border-slate-800 rounded-2xl">
          <span className="text-[10px] text-amber-400 font-semibold block uppercase flex items-center gap-1">
            <AlertTriangle className="w-3 h-3" />
            Stock Bajo
          </span>
          <span className="text-xl font-bold text-amber-400 tabular-nums">
            {stats.lowStock}
          </span>
        </div>

        <div className="p-3 bg-slate-850 border border-slate-800 rounded-2xl">
          <span className="text-[10px] text-rose-400 font-semibold block uppercase">
            Agotados
          </span>
          <span className="text-xl font-bold text-rose-400 tabular-nums">
            {stats.outOfStock}
          </span>
        </div>
      </div>

      {/* Action Toolbar */}
      <div className="flex items-center gap-2">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Buscar por nombre o categoría..."
            className="w-full bg-slate-850 border border-slate-750 rounded-2xl pl-9 pr-8 py-2 text-xs sm:text-sm text-white placeholder-slate-400 focus:outline-none focus:border-emerald-500"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery('')}
              className="p-1 text-slate-400 hover:text-white absolute right-2.5 top-1/2 -translate-y-1/2"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <button
          onClick={() => setIsCategoryModalOpen(true)}
          className="p-2 sm:px-3 sm:py-2 bg-slate-800 hover:bg-slate-750 text-slate-300 rounded-2xl border border-slate-700 text-xs font-semibold flex items-center gap-1.5 transition-colors"
          title="Gestionar Categorías"
        >
          <Tag className="w-4 h-4 text-emerald-400" />
          <span className="hidden sm:inline">Categorías</span>
        </button>

        <button
          onClick={() => setIsPromotionModalOpen(true)}
          className="p-2 sm:px-3 sm:py-2 bg-slate-800 hover:bg-slate-750 text-slate-300 rounded-2xl border border-slate-700 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
          title="Gestionar Promociones"
        >
          <BadgePercent className="w-4 h-4 text-kuvo-cream" />
          <span className="hidden sm:inline">Promociones</span>
        </button>

        <button
          onClick={() => setIsShareModalOpen(true)}
          className="p-2 sm:px-3 sm:py-2 bg-slate-800 hover:bg-slate-750 text-slate-300 rounded-2xl border border-slate-700 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
          title="Compartir Catálogo Digital con Clientes"
        >
          <Share2 className="w-4 h-4 text-kuvo-cream" />
          <span className="hidden md:inline">Compartir</span>
        </button>

        <button
          onClick={() => {
            setEditingProduct(null);
            setIsFormOpen(true);
          }}
          className="p-2 sm:px-3 sm:py-2 bg-kuvo-cream hover:bg-white text-kuvo-blue rounded-2xl font-black text-xs sm:text-sm flex items-center gap-1.5 shadow-md shadow-kuvo-cream/15 active:scale-95 transition-all"
        >
          <Plus className="w-4 h-4 stroke-[3]" />
          <span>Nuevo</span>
        </button>
      </div>

      {/* Category Pills */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5">
        <button
          onClick={() => setSelectedCategory('all')}
          className={`px-3 py-1 rounded-xl text-xs whitespace-nowrap transition-colors ${
            selectedCategory === 'all'
              ? 'bg-kuvo-cream text-kuvo-blue font-black shadow-sm'
              : 'bg-slate-800 text-slate-400 hover:text-slate-200 font-semibold'
          }`}
        >
          Todos ({products.length})
        </button>
        {sortedCategories.map((c) => {
          const count = categoryCounts[c.id] || 0;
          return (
            <button
              key={c.id}
              onClick={() => setSelectedCategory(c.id)}
              className={`flex items-center gap-1.5 px-3 py-1 rounded-xl text-xs whitespace-nowrap transition-colors ${
                selectedCategory === c.id
                  ? 'bg-kuvo-blue text-kuvo-cream border border-kuvo-cream/40 font-bold'
                  : 'bg-slate-850 text-slate-400 hover:text-slate-200 border border-slate-800 font-semibold'
              }`}
            >
              <span>{c.name}</span>
              <span className="text-[10px] opacity-60">({count})</span>
            </button>
          );
        })}
      </div>

      {/* Product List */}
      <div className="space-y-2">
        {filteredProducts.length === 0 ? (
          <div className="text-center py-12 text-slate-500 text-xs">
            No hay productos que coincidan con la búsqueda.
          </div>
        ) : (
          filteredProducts.map((p) => {
            const category = categories.find((c) => c.id === p.categoryId);
            const isOutOfStock = p.trackStock && p.stock <= 0;
            const isLowStock =
              p.trackStock && p.stock > 0 && p.stock <= (p.minStockAlert ?? 3);

            return (
              <div
                key={p.id}
                className="p-3 bg-slate-850 border border-slate-800 rounded-2xl flex items-center justify-between gap-3 shadow-sm hover:border-slate-700 transition-colors"
                style={{
                  borderLeftColor: p.color || '#3b82f6',
                  borderLeftWidth: '4px',
                }}
              >
                {/* Thumbnail */}
                {p.imageUrl ? (
                  <img
                    src={p.imageUrl}
                    alt={p.name}
                    className="w-11 h-11 aspect-square rounded-xl object-cover bg-slate-900 border border-slate-750 shrink-0 shadow-sm"
                    loading="lazy"
                  />
                ) : (
                  <div
                    className="w-11 h-11 aspect-square rounded-xl flex items-center justify-center text-xs font-bold bg-slate-800 border border-slate-750 shrink-0 shadow-sm"
                    style={{ color: p.color || '#10b981' }}
                  >
                    {p.name.charAt(0).toUpperCase()}
                  </div>
                )}

                {/* Details */}
                <div className="flex-1 min-w-0">
                  <h4 className="font-bold text-sm text-white leading-snug line-clamp-2">
                    {p.name}
                  </h4>

                  <div className="flex items-center gap-2 mt-1 text-xs">
                    <span className="font-bold text-kuvo-cream tabular-nums">
                      ${p.price.toFixed(2)}
                    </span>
                    {category && (
                      <span className="text-[10px] text-slate-400 bg-slate-800 px-1.5 py-0.5 rounded shrink-0">
                        {category.name}
                      </span>
                    )}
                  </div>
                </div>

                {/* Stock Controls & Edit */}
                <div className="flex items-center gap-2">
                  {p.trackStock ? (
                    <div className="flex items-center gap-1 bg-slate-800 rounded-xl p-0.5 border border-slate-750">
                      <button
                        onClick={() => handleAdjustStock(p, -1)}
                        className="w-6 h-6 flex items-center justify-center text-slate-300 hover:text-white rounded hover:bg-slate-700"
                        title="Restar 1"
                      >
                        <Minus className="w-3 h-3" />
                      </button>
                      <span
                        className={`w-9 text-center text-xs font-bold tabular-nums ${
                          isOutOfStock
                            ? 'text-rose-400'
                            : isLowStock
                            ? 'text-amber-400'
                            : 'text-white'
                        }`}
                      >
                        {p.stock}
                      </span>
                      <button
                        onClick={() => handleAdjustStock(p, 1)}
                        className="w-6 h-6 flex items-center justify-center text-slate-300 hover:text-white rounded hover:bg-slate-700"
                        title="Sumar 1"
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                    </div>
                  ) : (
                    <span className="text-[11px] text-slate-500 italic px-2">
                      Sin límite
                    </span>
                  )}

                  <button
                    onClick={() => {
                      setEditingProduct(p);
                      setIsFormOpen(true);
                    }}
                    className="p-2 text-slate-400 hover:text-emerald-400 hover:bg-slate-800 rounded-xl transition-colors"
                    title="Editar producto"
                  >
                    <Edit2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Product Form Modal */}
      <ProductFormModal
        isOpen={isFormOpen}
        onClose={() => setIsFormOpen(false)}
        productToEdit={editingProduct}
      />

      {/* Category Manager Modal */}
      <CategoryManagerModal
        isOpen={isCategoryModalOpen}
        onClose={() => setIsCategoryModalOpen(false)}
      />

      {/* Promotion Manager Modal */}
      <PromotionModal
        isOpen={isPromotionModalOpen}
        onClose={() => setIsPromotionModalOpen(false)}
      />

      {/* Share Catalog Modal */}
      <ShareCatalogModal
        isOpen={isShareModalOpen}
        onClose={() => setIsShareModalOpen(false)}
        onOpenCatalog={onOpenPublicCatalog}
      />
    </div>
  );
};
