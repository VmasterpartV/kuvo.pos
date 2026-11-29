import React, { useState, useEffect, useMemo } from 'react';
import type { Product, Category } from '../../types/pos';
import { usePOS } from '../../context/POSContext';
import { ensureAnonymousAuth } from '../../services/firebase';
import { SAMPLE_PRODUCTS, SAMPLE_CATEGORIES } from '../../services/storage';
import {
  Search,
  X,
  ChevronLeft,
  ChevronRight,
  Image as ImageIcon,
  Layers,
  ArrowLeft,
  Share2,
  Sparkles,
  ArrowUpDown,
  ChevronDown,
} from 'lucide-react';
import { ShareCatalogModal } from './ShareCatalogModal';

type CatalogSort = 'relevance' | 'newest' | 'az';

const SORT_OPTIONS: { value: CatalogSort; label: string }[] = [
  { value: 'relevance', label: 'Relevancia' },
  { value: 'newest', label: 'Más nuevos' },
  { value: 'az', label: 'A–Z' },
];

const byName = (a: Product, b: Product) => (a.name || '').localeCompare(b.name || '', 'es');

function compareForCatalog(a: Product, b: Product, sortBy: CatalogSort): number {
  if (sortBy === 'newest') {
    return (b.createdAt || 0) - (a.createdAt || 0) || byName(a, b);
  }
  if (sortBy === 'relevance') {
    // Products without a rank yet (new ones) go after ranked ones.
    const ra = a.catalogRank ?? Number.MAX_SAFE_INTEGER;
    const rb = b.catalogRank ?? Number.MAX_SAFE_INTEGER;
    return ra - rb || byName(a, b);
  }
  return byName(a, b);
}

interface PublicCatalogViewProps {
  onBackToPos?: () => void;
  onSellerLogin?: () => void;
}

export const PublicCatalogView: React.FC<PublicCatalogViewProps> = ({
  onBackToPos,
  onSellerLogin,
}) => {
  const { products, categories, currentUser, persistedUser } = usePOS();

  const [staticFallback, setStaticFallback] = useState<{ products: Product[]; categories: Category[] }>({
    products: SAMPLE_PRODUCTS,
    categories: SAMPLE_CATEGORIES,
  });

  // Fetch catalog.json fallback in background
  useEffect(() => {
    fetch(`${import.meta.env.BASE_URL}catalog.json`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data && Array.isArray(data.products) && data.products.length > 0) {
          setStaticFallback({
            products: data.products,
            categories:
              Array.isArray(data.categories) && data.categories.length > 0
                ? data.categories
                : SAMPLE_CATEGORIES,
          });
        }
      })
      .catch((err) => {
        console.debug('Static catalog load fallback', err);
      });
  }, []);

  // Effective products: prioritize live context products when available, fallback to static catalog
  const effectiveProducts = useMemo(() => {
    if (products && products.length > 0) {
      return products;
    }
    return staticFallback.products;
  }, [products, staticFallback.products]);

  // Effective categories: prioritize live context categories when available, fallback to static categories
  const effectiveCategories = useMemo(() => {
    if (categories && categories.length > 0) {
      return categories;
    }
    return staticFallback.categories;
  }, [categories, staticFallback.categories]);

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>('all');
  const [sortBy, setSortBy] = useState<CatalogSort>('relevance');
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [activePhotoIndex, setActivePhotoIndex] = useState(0);
  const [isShareModalOpen, setIsShareModalOpen] = useState(false);

  // Authenticate anonymously in the background if visitor is unauthenticated
  useEffect(() => {
    ensureAnonymousAuth().catch(() => {});
  }, []);

  // Reset active photo index when opening a new product
  useEffect(() => {
    setActivePhotoIndex(0);
  }, [selectedProduct]);

  // Create a quick lookup map for categories
  const categoryMap = useMemo(() => {
    const map = new Map<string, Category>();
    effectiveCategories.forEach((c) => map.set(c.id, c));
    return map;
  }, [effectiveCategories]);

  // Only products visible in public catalog (showInCatalog !== false)
  const catalogVisibleProducts = useMemo(() => {
    return effectiveProducts.filter((p) => p.showInCatalog !== false);
  }, [effectiveProducts]);

  // Filter products based on search query and category
  const filteredProducts = useMemo(() => {
    return catalogVisibleProducts.filter((p) => {
      // Category filter
      if (selectedCategoryId !== 'all' && p.categoryId !== selectedCategoryId) {
        return false;
      }

      // Search filter (name, SKU, description)
      if (searchQuery.trim()) {
        const query = searchQuery.toLowerCase().trim();
        const matchesName = (p.name || '').toLowerCase().includes(query);
        const matchesSku = p.sku ? p.sku.toLowerCase().includes(query) : false;
        const matchesDesc = p.description ? p.description.toLowerCase().includes(query) : false;
        if (!matchesName && !matchesSku && !matchesDesc) {
          return false;
        }
      }

      return true;
    }).sort((a, b) => compareForCatalog(a, b, sortBy));
  }, [catalogVisibleProducts, selectedCategoryId, searchQuery, sortBy]);

  // Category counts
  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = { all: catalogVisibleProducts.length };
    catalogVisibleProducts.forEach((p) => {
      if (p.categoryId) {
        counts[p.categoryId] = (counts[p.categoryId] || 0) + 1;
      }
    });
    return counts;
  }, [catalogVisibleProducts]);

  // Category pills: most products first, then by name
  const sortedCategories = useMemo(() => {
    return [...effectiveCategories].sort(
      (a, b) =>
        (categoryCounts[b.id] || 0) - (categoryCounts[a.id] || 0) ||
        (a.name || '').localeCompare(b.name || '', 'es')
    );
  }, [effectiveCategories, categoryCounts]);

  // Handle image list for a product (fallback to single imageUrl)
  const getProductImages = (product: Product): string[] => {
    if (product.images && product.images.length > 0) {
      return product.images;
    }
    if (product.imageUrl) {
      return [product.imageUrl];
    }
    return [];
  };

  const [logoClickCount, setLogoClickCount] = useState(0);

  const handleLogoClick = () => {
    if (!onSellerLogin) return;
    const nextCount = logoClickCount + 1;
    if (nextCount >= 3) {
      setLogoClickCount(0);
      onSellerLogin();
    } else {
      setLogoClickCount(nextCount);
      setTimeout(() => setLogoClickCount(0), 1500);
    }
  };

  const isStaffLoggedIn = Boolean(currentUser || persistedUser);

  return (
    <div className="min-h-screen bg-slate-900 text-slate-100 flex flex-col font-sans selection:bg-kuvo-cream selection:text-kuvo-blue">
      {/* Top Header */}
      <header className="sticky top-0 z-30 bg-slate-900/95 backdrop-blur-md border-b border-slate-800 px-4 py-3 pt-[calc(env(safe-area-inset-top,0px)+0.75rem)] shadow-md">
        <div className="max-w-6xl mx-auto flex items-center justify-between gap-3">
          {/* Logo & Brand */}
          <div
            className="flex items-center gap-3 cursor-pointer select-none"
            onClick={handleLogoClick}
            title={onSellerLogin ? 'KUVO' : undefined}
          >
            <div className="relative">
              <img
                src={`${import.meta.env.BASE_URL}brand-logo.png`}
                alt="KUVO"
                className="w-10 h-10 rounded-2xl shadow-md shadow-kuvo-blue/50 border border-kuvo-cream/20 object-cover bg-kuvo-blue"
              />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="font-black text-lg tracking-wider text-white">KUVO</h1>
                <span className="text-[10px] font-bold text-kuvo-cream bg-kuvo-blue/60 border border-kuvo-cream/30 px-2 py-0.5 rounded-full uppercase tracking-wider">
                  Catálogo
                </span>
              </div>
              <p className="text-xs text-slate-400 font-medium">Galería de piezas y accesorios</p>
            </div>
          </div>

          {/* Right Action Buttons */}
          <div className="flex items-center gap-2">
            <button
              onClick={() => setIsShareModalOpen(true)}
              className="p-2 sm:px-3 sm:py-2 bg-slate-800 hover:bg-slate-750 text-slate-200 hover:text-white rounded-xl text-xs font-semibold flex items-center gap-1.5 border border-slate-700 transition-colors shadow-xs cursor-pointer"
              title="Compartir catálogo"
            >
              <Share2 className="w-4 h-4 text-kuvo-cream" />
              <span className="hidden sm:inline">Compartir</span>
            </button>

            {isStaffLoggedIn && onBackToPos && (
              <button
                onClick={onBackToPos}
                className="px-3.5 py-2 bg-kuvo-cream hover:bg-white text-kuvo-blue font-bold text-xs rounded-xl flex items-center gap-1.5 shadow-md transition-all active:scale-95 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5 stroke-[2.5]" />
                <span>Volver al POS</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 max-w-6xl w-full mx-auto p-4 sm:p-6 space-y-5">
        {/* Search Bar + Sort */}
        <div className="flex items-stretch gap-2">
        <div className="relative flex-1 min-w-0">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Buscar por nombre, código o material..."
            className="w-full bg-slate-850 border border-slate-750 focus:border-kuvo-cream/60 rounded-2xl pl-10 pr-10 py-3 text-sm text-white placeholder-slate-400 focus:outline-none transition-colors shadow-inner"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery('')}
              className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white p-1 rounded-full hover:bg-slate-800 transition-colors"
              title="Borrar búsqueda"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
          <div className="relative shrink-0">
            <ArrowUpDown className="w-3.5 h-3.5 text-kuvo-cream absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as CatalogSort)}
              aria-label="Ordenar productos"
              className="h-full appearance-none bg-slate-850 border border-slate-750 focus:border-kuvo-cream/60 rounded-2xl pl-8 pr-8 text-xs font-semibold text-slate-200 focus:outline-none cursor-pointer"
            >
              {SORT_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>
        </div>

        {/* Category Filter Pills (Horizontal Scroll) */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar pt-0.5">
          <button
            onClick={() => setSelectedCategoryId('all')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all shrink-0 cursor-pointer flex items-center gap-1.5 ${
              selectedCategoryId === 'all'
                ? 'bg-kuvo-cream text-kuvo-blue shadow-md font-black shadow-kuvo-cream/15'
                : 'bg-slate-850 hover:bg-slate-800 text-slate-300 border border-slate-750'
            }`}
          >
            <span>Todos</span>
            <span
              className={`text-[10px] px-1.5 py-0.2 rounded-full ${
                selectedCategoryId === 'all'
                  ? 'bg-kuvo-blue text-kuvo-cream font-black'
                  : 'bg-slate-800 text-slate-400'
              }`}
            >
              {categoryCounts.all || 0}
            </span>
          </button>

          {sortedCategories.map((cat) => {
            const count = categoryCounts[cat.id] || 0;
            const isSelected = selectedCategoryId === cat.id;
            return (
              <button
                key={cat.id}
                onClick={() => setSelectedCategoryId(cat.id)}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all shrink-0 cursor-pointer flex items-center gap-2 ${
                  isSelected
                    ? 'bg-kuvo-cream text-kuvo-blue shadow-md font-black shadow-kuvo-cream/15'
                    : 'bg-slate-850 hover:bg-slate-800 text-slate-300 border border-slate-750'
                }`}
              >
                {cat.color && (
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0 shadow-xs"
                    style={{ backgroundColor: cat.color }}
                  />
                )}
                <span>{cat.name}</span>
                <span
                  className={`text-[10px] px-1.5 py-0.2 rounded-full ${
                    isSelected
                      ? 'bg-kuvo-blue text-kuvo-cream font-black'
                      : 'bg-slate-800 text-slate-400'
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Product Grid */}
        {filteredProducts.length === 0 ? (
          <div className="py-20 text-center space-y-3 bg-slate-850/50 border border-slate-800 rounded-3xl p-8">
            <div className="w-16 h-16 rounded-3xl bg-slate-800 border border-slate-700 mx-auto flex items-center justify-center text-slate-500 shadow-inner">
              <Sparkles className="w-7 h-7 text-kuvo-cream/40" />
            </div>
            <h3 className="font-bold text-base text-slate-300">No se encontraron productos</h3>
            <p className="text-xs text-slate-500 max-w-sm mx-auto">
              {searchQuery
                ? `No hay coincidencias para "${searchQuery}". Intenta con otra palabra clave.`
                : 'Aún no hay productos disponibles en esta categoría.'}
            </p>
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="px-4 py-2 bg-slate-800 hover:bg-slate-750 text-xs font-semibold text-kuvo-cream rounded-xl border border-slate-700 transition-colors"
              >
                Limpiar búsqueda
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3.5 sm:gap-4">
            {filteredProducts.map((product) => {
              const productImages = getProductImages(product);
              const coverImage = productImages[0];
              const category = product.categoryId ? categoryMap.get(product.categoryId) : undefined;
              const hasMultiplePhotos = productImages.length > 1;

              return (
                <div
                  key={product.id}
                  onClick={() => setSelectedProduct(product)}
                  className="bg-slate-850 border border-slate-800 hover:border-kuvo-cream/40 rounded-2xl overflow-hidden shadow-sm hover:shadow-lg transition-all duration-200 cursor-pointer flex flex-col group active:scale-[0.98]"
                >
                  {/* Photo container */}
                  <div className="aspect-square relative bg-slate-900 overflow-hidden flex items-center justify-center">
                    {coverImage ? (
                      <img
                        src={coverImage}
                        alt={product.name}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        loading="lazy"
                      />
                    ) : (
                      <div className="flex flex-col items-center justify-center text-slate-600 gap-1.5 p-4 text-center">
                        <ImageIcon className="w-8 h-8 opacity-40 text-kuvo-cream" />
                        <span className="text-[10px] text-slate-500 font-medium">Sin imagen</span>
                      </div>
                    )}

                    {/* Multiple photos badge */}
                    {hasMultiplePhotos && (
                      <div className="absolute bottom-2 right-2 px-2 py-0.5 rounded-full bg-slate-900/80 backdrop-blur-xs text-[10px] font-bold text-white flex items-center gap-1 border border-white/10 shadow">
                        <Layers className="w-3 h-3 text-kuvo-cream" />
                        <span>{productImages.length}</span>
                      </div>
                    )}

                    {/* Category pill indicator */}
                    {category && (
                      <div className="absolute top-2 left-2 max-w-[80%] truncate px-2 py-0.5 rounded-md bg-slate-900/85 backdrop-blur-xs text-[9px] font-bold text-slate-200 border border-white/10 shadow flex items-center gap-1">
                        {category.color && (
                          <span
                            className="w-1.5 h-1.5 rounded-full shrink-0"
                            style={{ backgroundColor: category.color }}
                          />
                        )}
                        <span className="truncate">{category.name}</span>
                      </div>
                    )}
                  </div>

                  {/* Product Details (Card Body) */}
                  <div className="p-3 flex-1 flex flex-col justify-between space-y-1.5">
                    <div>
                      <h3 className="font-bold text-xs text-white line-clamp-2 leading-snug group-hover:text-kuvo-cream transition-colors">
                        {product.name}
                      </h3>
                      {product.sku && (
                        <span className="text-[10px] text-slate-500 font-mono block mt-0.5">
                          SKU: {product.sku}
                        </span>
                      )}
                    </div>

                    <div className="pt-1 border-t border-slate-800/80 flex items-center justify-between">
                      <span className="text-sm font-black text-kuvo-cream">
                        ${product.price.toLocaleString('es-MX', {
                          minimumFractionDigits: 0,
                          maximumFractionDigits: 2,
                        })}
                      </span>
                      <span className="text-[10px] text-slate-400 font-medium">Ver pieza →</span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>

      {/* Product Detail Modal */}
      {selectedProduct && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 animate-in fade-in duration-200">
          <div
            className="bg-slate-850 border border-slate-755 rounded-3xl w-full max-w-lg max-h-[90vh] overflow-y-auto shadow-2xl relative flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Close button */}
            <button
              onClick={() => setSelectedProduct(null)}
              className="absolute top-3.5 right-3.5 z-20 w-8 h-8 rounded-full bg-slate-900/80 hover:bg-slate-900 text-slate-300 hover:text-white flex items-center justify-center border border-slate-700 transition-colors shadow cursor-pointer"
              title="Cerrar"
            >
              <X className="w-4 h-4" />
            </button>

            {/* Gallery Section */}
            {(() => {
              const images = getProductImages(selectedProduct);
              const currentImg = images[activePhotoIndex] || images[0];

              return (
                <div className="relative bg-slate-900/90 rounded-t-3xl overflow-hidden border-b border-slate-800">
                  {/* Large Image Preview */}
                  <div className="aspect-square w-full max-h-[380px] sm:max-h-[420px] flex items-center justify-center relative select-none">
                    {currentImg ? (
                      <img
                        src={currentImg}
                        alt={selectedProduct.name}
                        className="w-full h-full object-contain bg-slate-950"
                      />
                    ) : (
                      <div className="flex flex-col items-center justify-center text-slate-600 gap-2 p-8">
                        <ImageIcon className="w-12 h-12 opacity-40 text-kuvo-cream" />
                        <span className="text-xs text-slate-500 font-medium">Sin imagen</span>
                      </div>
                    )}

                    {/* Prev / Next buttons if multiple */}
                    {images.length > 1 && (
                      <>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setActivePhotoIndex((prev) => (prev > 0 ? prev - 1 : images.length - 1));
                          }}
                          className="absolute left-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-slate-900/80 hover:bg-slate-900 text-white flex items-center justify-center border border-slate-700/80 transition-all shadow-md active:scale-95 cursor-pointer"
                          title="Foto anterior"
                        >
                          <ChevronLeft className="w-5 h-5" />
                        </button>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setActivePhotoIndex((prev) => (prev < images.length - 1 ? prev + 1 : 0));
                          }}
                          className="absolute right-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-slate-900/80 hover:bg-slate-900 text-white flex items-center justify-center border border-slate-700/80 transition-all shadow-md active:scale-95 cursor-pointer"
                          title="Foto siguiente"
                        >
                          <ChevronRight className="w-5 h-5" />
                        </button>

                        {/* Image Counter Badge */}
                        <div className="absolute bottom-3 left-1/2 -translate-x-1/2 px-3 py-1 rounded-full bg-slate-950/80 backdrop-blur-xs text-xs font-bold text-white border border-white/10 shadow">
                          {activePhotoIndex + 1} / {images.length}
                        </div>
                      </>
                    )}
                  </div>

                  {/* Thumbnail Row if > 1 photo */}
                  {images.length > 1 && (
                    <div className="p-3 bg-slate-900/90 flex items-center gap-2 overflow-x-auto no-scrollbar border-t border-slate-800/80">
                      {images.map((img, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => setActivePhotoIndex(idx)}
                          className={`w-14 h-14 rounded-xl overflow-hidden shrink-0 border-2 transition-all cursor-pointer ${
                            activePhotoIndex === idx
                              ? 'border-kuvo-cream scale-105 shadow-md'
                              : 'border-slate-800 opacity-60 hover:opacity-100'
                          }`}
                        >
                          <img
                            src={img}
                            alt={`Miniatura ${idx + 1}`}
                            className="w-full h-full object-cover"
                          />
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              );
            })()}

            {/* Modal Body: Information */}
            <div className="p-5 sm:p-6 space-y-4">
              <div className="space-y-1">
                {/* Category Pill */}
                {selectedProduct.categoryId && categoryMap.get(selectedProduct.categoryId) && (
                  <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-800 border border-slate-700 text-xs font-semibold text-slate-300">
                    {categoryMap.get(selectedProduct.categoryId)?.color && (
                      <span
                        className="w-2 h-2 rounded-full"
                        style={{ backgroundColor: categoryMap.get(selectedProduct.categoryId)!.color }}
                      />
                    )}
                    <span>{categoryMap.get(selectedProduct.categoryId)?.name}</span>
                  </div>
                )}

                <h2 className="text-xl sm:text-2xl font-black text-white leading-tight">
                  {selectedProduct.name}
                </h2>

                {selectedProduct.sku && (
                  <span className="text-xs font-mono text-slate-400 block">
                    Código / SKU: {selectedProduct.sku}
                  </span>
                )}
              </div>

              {/* Price */}
              <div className="p-3.5 rounded-2xl bg-slate-900/70 border border-slate-750 flex items-baseline justify-between">
                <span className="text-xs font-semibold text-slate-400">Precio:</span>
                <div className="text-right">
                  <span className="text-2xl font-black text-kuvo-cream tracking-tight">
                    ${selectedProduct.price.toLocaleString('es-MX', {
                      minimumFractionDigits: 0,
                      maximumFractionDigits: 2,
                    })}
                  </span>
                  <span className="text-xs font-bold text-slate-400 ml-1">MXN</span>
                </div>
              </div>

              {/* Description Field */}
              {selectedProduct.description ? (
                <div className="space-y-1.5 pt-1">
                  <h4 className="text-xs font-bold text-slate-300 uppercase tracking-wider">
                    Detalles y Materiales
                  </h4>
                  <div className="p-3.5 rounded-2xl bg-slate-900/40 border border-slate-800 text-xs text-slate-200 leading-relaxed whitespace-pre-line">
                    {selectedProduct.description}
                  </div>
                </div>
              ) : (
                <div className="py-2 text-center text-xs text-slate-500 italic">
                  Pieza disponible en catálogo KUVO.
                </div>
              )}

              {/* Close Button */}
              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => setSelectedProduct(null)}
                  className="w-full py-3 bg-slate-800 hover:bg-slate-750 text-slate-200 font-bold text-xs rounded-xl border border-slate-700 transition-colors cursor-pointer"
                >
                  Cerrar
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Share Catalog Modal */}
      <ShareCatalogModal
        isOpen={isShareModalOpen}
        onClose={() => setIsShareModalOpen(false)}
      />

      {/* Footer */}
      <footer className="mt-auto border-t border-slate-800/80 py-6 text-center text-xs text-slate-500 space-y-1 px-4">
        <p className="font-semibold text-slate-400">KUVO • Catálogo Digital</p>
        <p className="text-[11px] text-slate-500">
          Los precios y disponibilidad son sujetos a venta en bazar o punto de entrega.
        </p>
      </footer>
    </div>
  );
};
