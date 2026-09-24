import React, { useState } from 'react';
import type { Promotion } from '../../types/pos';
import { usePOS } from '../../context/POSContext';
import { X, Plus, BadgePercent, Trash2, CheckCircle2, AlertCircle } from 'lucide-react';

interface PromotionModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const PromotionModal: React.FC<PromotionModalProps> = ({
  isOpen,
  onClose,
}) => {
  const { promotions, categories, savePromotion, deletePromotion } = usePOS();

  const [name, setName] = useState('');
  const [selectedCategoryIds, setSelectedCategoryIds] = useState<string[]>(() =>
    categories[0]?.id ? [categories[0].id] : []
  );
  const [quantityRequired, setQuantityRequired] = useState('3');
  const [bundlePrice, setBundlePrice] = useState('100');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState('');

  if (!isOpen) return null;

  const handleToggleActive = async (promo: Promotion) => {
    try {
      await savePromotion({
        ...promo,
        active: !promo.active,
      });
    } catch (e) {
      console.error('Error toggling promotion active state:', e);
    }
  };

  const handleDelete = async (promo: Promotion) => {
    if (confirm(`¿Eliminar la promoción "${promo.name}"?`)) {
      await deletePromotion(promo.id);
    }
  };

  const toggleCategorySelection = (catId: string) => {
    if (selectedCategoryIds.includes(catId)) {
      if (selectedCategoryIds.length > 1) {
        setSelectedCategoryIds(selectedCategoryIds.filter((id) => id !== catId));
      }
    } else {
      setSelectedCategoryIds([...selectedCategoryIds, catId]);
    }
  };

  const handleCreatePromotion = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    const trimmedName = name.trim();
    const qty = parseInt(quantityRequired, 10);
    const price = parseFloat(bundlePrice);

    if (!trimmedName) {
      setFormError('Ingresa un nombre para la promoción');
      return;
    }
    if (selectedCategoryIds.length === 0) {
      setFormError('Selecciona al menos una categoría');
      return;
    }
    if (isNaN(qty) || qty < 2) {
      setFormError('La cantidad mínima del paquete debe ser 2');
      return;
    }
    if (isNaN(price) || price <= 0) {
      setFormError('Ingresa un precio válido para el paquete');
      return;
    }

    setIsSubmitting(true);
    try {
      const newPromo: Promotion = {
        id: 'promo_' + Date.now().toString(36) + '_' + Math.random().toString(36).substring(2, 6),
        name: trimmedName,
        targetCategoryIds: selectedCategoryIds,
        targetCategoryId: selectedCategoryIds[0],
        quantityRequired: qty,
        bundlePrice: price,
        active: true,
        createdAt: Date.now(),
      };

      await savePromotion(newPromo);
      setName('');
      setQuantityRequired('3');
      setBundlePrice('100');
    } catch (e) {
      console.error('Error creating promotion:', e);
      setFormError('Error al crear la promoción. Intenta de nuevo.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 pt-[calc(env(safe-area-inset-top,0px)+0.75rem)] pb-[calc(env(safe-area-inset-bottom,0px)+0.75rem)] bg-black/80 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-slate-900 border border-slate-800 rounded-3xl w-full max-w-md overflow-hidden shadow-2xl flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800 bg-slate-850">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-xl bg-kuvo-cream/15 flex items-center justify-center text-kuvo-cream">
              <BadgePercent className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-bold text-base text-white">Promociones & Paquetes</h3>
              <p className="text-[11px] text-slate-400">Se aplican automáticamente en el carrito</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-full text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-4 sm:p-5 overflow-y-auto space-y-5 flex-1">
          {/* Active Promotions List */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-300 uppercase tracking-wider">
                Promociones Disponibles ({promotions.length})
              </span>
              <span className="text-[10px] text-emerald-400 font-semibold bg-emerald-500/10 px-2 py-0.5 rounded-full">
                {promotions.filter((p) => p.active).length} activas
              </span>
            </div>

            {promotions.length === 0 ? (
              <div className="p-4 bg-slate-850 border border-slate-800 rounded-2xl text-center text-slate-500 text-xs">
                No hay promociones configuradas aún.
              </div>
            ) : (
              <div className="space-y-2">
                {promotions.map((promo) => {
                  const promoCatIds =
                    promo.targetCategoryIds && promo.targetCategoryIds.length > 0
                      ? promo.targetCategoryIds
                      : promo.targetCategoryId
                      ? [promo.targetCategoryId]
                      : [];
                  const matchedCats = categories.filter((c) => promoCatIds.includes(c.id));

                  return (
                    <div
                      key={promo.id}
                      className={`p-3 rounded-2xl border transition-all flex items-center justify-between gap-3 ${
                        promo.active
                          ? 'bg-slate-850 border-slate-750'
                          : 'bg-slate-900/60 border-slate-800 opacity-60'
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="font-bold text-sm text-white">
                            {promo.name}
                          </span>
                          {matchedCats.map((cat) => (
                            <span
                              key={cat.id}
                              className="text-[10px] font-semibold px-2 py-0.5 rounded-md"
                              style={{
                                backgroundColor: `${cat.color || '#06b6d4'}20`,
                                color: cat.color || '#06b6d4',
                              }}
                            >
                              {cat.name}
                            </span>
                          ))}
                        </div>
                        <div className="text-xs text-slate-400 mt-0.5">
                          {promo.quantityRequired} piezas por <strong className="text-kuvo-cream">${promo.bundlePrice.toFixed(2)}</strong>
                        </div>
                      </div>

                      {/* Controls: Active Toggle & Delete */}
                      <div className="flex items-center gap-2 shrink-0">
                        {/* Custom On/Off Toggle Button */}
                        <button
                          type="button"
                          onClick={() => handleToggleActive(promo)}
                          className={`flex items-center gap-1 px-2.5 py-1 rounded-xl text-xs font-bold transition-all ${
                            promo.active
                              ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 hover:bg-emerald-500/30'
                              : 'bg-slate-800 text-slate-400 border border-slate-700 hover:text-slate-300'
                          }`}
                          title={promo.active ? 'Desactivar promoción' : 'Activar promoción'}
                        >
                          <CheckCircle2 className={`w-3.5 h-3.5 ${promo.active ? 'text-emerald-400' : 'text-slate-500'}`} />
                          <span>{promo.active ? 'Activa' : 'Pausada'}</span>
                        </button>

                        {/* Delete button */}
                        <button
                          type="button"
                          onClick={() => handleDelete(promo)}
                          className="p-1.5 text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 rounded-lg transition-colors"
                          title="Eliminar promoción"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* New Promotion Form */}
          <div className="pt-3 border-t border-slate-800">
            <h4 className="text-xs font-bold text-slate-300 uppercase tracking-wider mb-3 flex items-center gap-1.5">
              <Plus className="w-3.5 h-3.5 text-kuvo-cream" />
              <span>Crear Nueva Promoción</span>
            </h4>

            {formError && (
              <div className="mb-3 p-2.5 bg-rose-500/15 border border-rose-500/30 rounded-xl text-rose-300 text-xs flex items-center gap-1.5">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{formError}</span>
              </div>
            )}

            <form onSubmit={handleCreatePromotion} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-400 mb-1">
                  Nombre de la promoción
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ej: 3 x $100, 2 x $100..."
                  className="w-full bg-slate-850 border border-slate-750 rounded-xl px-3 py-2 text-xs sm:text-sm text-white placeholder-slate-500 focus:outline-none focus:border-kuvo-cream"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-400 mb-1">
                  Categorías que aplican (selecciona una o varias para mezclar)
                </label>
                <div className="flex flex-wrap gap-1.5 p-2 bg-slate-850 border border-slate-750 rounded-xl">
                  {categories.map((c) => {
                    const isSelected = selectedCategoryIds.includes(c.id);
                    return (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => toggleCategorySelection(c.id)}
                        className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                          isSelected
                            ? 'bg-kuvo-cream text-kuvo-blue shadow-sm'
                            : 'bg-slate-800 text-slate-400 hover:text-slate-200 border border-slate-700'
                        }`}
                      >
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: c.color || '#06b6d4' }}
                        />
                        <span>{c.name}</span>
                        {isSelected && <CheckCircle2 className="w-3 h-3 stroke-[2.5]" />}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-400 mb-1">
                    Cantidad de piezas
                  </label>
                  <input
                    type="number"
                    min="2"
                    step="1"
                    value={quantityRequired}
                    onChange={(e) => setQuantityRequired(e.target.value)}
                    placeholder="3"
                    className="w-full bg-slate-850 border border-slate-750 rounded-xl px-3 py-2 text-xs sm:text-sm text-white placeholder-slate-500 focus:outline-none focus:border-kuvo-cream tabular-nums"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-400 mb-1">
                    Precio total del combo ($)
                  </label>
                  <input
                    type="number"
                    min="1"
                    step="0.5"
                    value={bundlePrice}
                    onChange={(e) => setBundlePrice(e.target.value)}
                    placeholder="100"
                    className="w-full bg-slate-850 border border-slate-750 rounded-xl px-3 py-2 text-xs sm:text-sm text-white placeholder-slate-500 focus:outline-none focus:border-kuvo-cream tabular-nums"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full flex items-center justify-center gap-1.5 py-2.5 bg-kuvo-cream hover:bg-white text-kuvo-blue font-black text-xs sm:text-sm rounded-xl shadow-md shadow-kuvo-cream/15 active:scale-95 transition-all disabled:opacity-50"
              >
                <BadgePercent className="w-4 h-4 stroke-[2.5]" />
                <span>Guardar Promoción</span>
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
};
