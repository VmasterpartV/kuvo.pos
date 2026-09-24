import React, { useState, useEffect } from 'react';
import type { Product } from '../../types/pos';
import { usePOS } from '../../context/POSContext';
import { compressProductImage } from '../../utils/imageUtils';
import { X, Camera, Check, Trash2, Image as ImageIcon } from 'lucide-react';

interface ProductFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  productToEdit?: Product | null;
}

const PRESET_COLORS = [
  '#ef4444', // Red
  '#f97316', // Orange
  '#f59e0b', // Amber
  '#10b981', // Emerald
  '#06b6d4', // Cyan
  '#3b82f6', // Blue
  '#8b5cf6', // Violet
  '#ec4899', // Pink
];

export const ProductFormModal: React.FC<ProductFormModalProps> = ({
  isOpen,
  onClose,
  productToEdit,
}) => {
  const { categories, saveProduct, deleteProduct } = usePOS();

  const [name, setName] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [isUploadingImage, setIsUploadingImage] = useState(false);
  const [sku, setSku] = useState('');
  const [price, setPrice] = useState('');
  const [stock, setStock] = useState('0');
  const [trackStock, setTrackStock] = useState(true);
  const [minStockAlert, setMinStockAlert] = useState('3');
  const [categoryId, setCategoryId] = useState('');
  const [color, setColor] = useState('#3b82f6');
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (productToEdit) {
      setName(productToEdit.name);
      setImageUrl(productToEdit.imageUrl || '');
      setSku(productToEdit.sku || '');
      setPrice(productToEdit.price.toString());
      setStock(productToEdit.stock.toString());
      setTrackStock(productToEdit.trackStock);
      setMinStockAlert((productToEdit.minStockAlert ?? 3).toString());
      setCategoryId(productToEdit.categoryId || '');
      setColor(productToEdit.color || '#3b82f6');
    } else {
      setName('');
      setImageUrl('');
      setSku('');
      setPrice('');
      setStock('10');
      setTrackStock(true);
      setMinStockAlert('3');
      setCategoryId(categories.length > 0 ? categories[0].id : '');
      setColor('#3b82f6');
    }
  }, [productToEdit, isOpen, categories]);

  const handleImageSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      alert('Por favor selecciona un archivo de imagen válido.');
      return;
    }

    setIsUploadingImage(true);
    try {
      const compressedDataUrl = await compressProductImage(file, 450, 0.8);
      setImageUrl(compressedDataUrl);
    } catch (err) {
      console.error('Error compressing image:', err);
      alert('No se pudo procesar la imagen seleccionada.');
    } finally {
      setIsUploadingImage(false);
      e.target.value = '';
    }
  };

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !price) {
      alert('Ingresa el nombre y el precio del producto.');
      return;
    }

    const priceNum = parseFloat(price);
    const stockNum = parseInt(stock, 10) || 0;
    const minAlertNum = parseInt(minStockAlert, 10) || 3;

    if (isNaN(priceNum) || priceNum < 0) {
      alert('Precio inválido.');
      return;
    }

    setIsSaving(true);
    try {
      const productData: Product = {
        id: productToEdit ? productToEdit.id : 'prod_' + Date.now().toString(36) + '_' + Math.random().toString(36).substring(2, 6),
        name: name.trim(),
        price: priceNum,
        stock: trackStock ? stockNum : 9999,
        trackStock,
        minStockAlert: minAlertNum,
        color,
        createdAt: productToEdit ? productToEdit.createdAt : Date.now(),
        updatedAt: Date.now(),
      };

      if (sku.trim()) productData.sku = sku.trim();
      if (productToEdit?.barcode) productData.barcode = productToEdit.barcode;
      if (categoryId) productData.categoryId = categoryId;
      if (imageUrl) productData.imageUrl = imageUrl;

      await saveProduct(productData);
      onClose();
    } catch (err) {
      console.error('Error saving product:', err);
      alert('Error al guardar el producto');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!productToEdit) return;
    if (confirm(`¿Eliminar definitivamente "${productToEdit.name}"?`)) {
      await deleteProduct(productToEdit.id);
      onClose();
    }
  };

  return (
    <>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 pt-[calc(env(safe-area-inset-top,0px)+0.75rem)] pb-[calc(env(safe-area-inset-bottom,0px)+0.75rem)] bg-black/80 backdrop-blur-sm animate-in fade-in duration-200">
        <div className="bg-slate-900 border border-slate-800 rounded-3xl w-full max-w-md overflow-hidden shadow-2xl flex flex-col max-h-[92vh]">
          {/* Header */}
          <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-800 bg-slate-850">
            <h3 className="font-bold text-base text-white">
              {productToEdit ? 'Editar Producto' : 'Nuevo Producto'}
            </h3>
            <button
              onClick={onClose}
              className="p-1 rounded-full text-slate-400 hover:text-white hover:bg-slate-800"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Form fields */}
          <form onSubmit={handleSubmit} className="p-5 overflow-y-auto space-y-4">
            {/* Product Image Uploader */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
                  <ImageIcon className="w-3.5 h-3.5 text-kuvo-cream" />
                  <span>Foto del Producto (Siempre 1:1 Cuadrada)</span>
                </label>
                {imageUrl && (
                  <button
                    type="button"
                    onClick={() => setImageUrl('')}
                    className="text-[11px] text-rose-400 hover:text-rose-300 flex items-center gap-1 cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" />
                    <span>Quitar foto</span>
                  </button>
                )}
              </div>

              {imageUrl ? (
                <div className="relative w-36 h-36 aspect-square mx-auto rounded-2xl overflow-hidden border-2 border-slate-750 bg-slate-950 flex items-center justify-center group shadow-md">
                  <img
                    src={imageUrl}
                    alt="Vista previa"
                    className="w-full h-full aspect-square object-cover"
                  />
                  <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
                    <label className="px-3 py-1.5 bg-kuvo-cream hover:bg-white text-kuvo-blue text-xs font-black rounded-xl cursor-pointer shadow flex items-center gap-1.5 transition-transform active:scale-95">
                      <Camera className="w-3.5 h-3.5" />
                      <span>Cambiar</span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={handleImageSelect}
                        disabled={isUploadingImage}
                      />
                    </label>
                  </div>
                </div>
              ) : (
                <label className="border-2 border-dashed border-slate-700 hover:border-kuvo-cream/60 rounded-2xl p-4 flex flex-col items-center justify-center gap-2 bg-slate-800/40 hover:bg-slate-800/70 transition-all cursor-pointer group">
                  <div className="w-10 h-10 rounded-xl bg-slate-800 border border-slate-700 flex items-center justify-center text-slate-400 group-hover:text-kuvo-cream group-hover:scale-105 transition-all shadow-sm">
                    {isUploadingImage ? (
                      <div className="w-5 h-5 border-2 border-kuvo-cream border-t-transparent rounded-full animate-spin" />
                    ) : (
                      <Camera className="w-5 h-5" />
                    )}
                  </div>
                  <div className="text-center">
                    <span className="text-xs font-semibold text-slate-200 group-hover:text-kuvo-cream transition-colors block">
                      {isUploadingImage ? 'Procesando imagen cuadrada...' : 'Subir foto o tomar con cámara'}
                    </span>
                    <span className="text-[10px] text-slate-500 block">
                      Recorte 1:1 automático sin deformar la foto
                    </span>
                  </div>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={handleImageSelect}
                    disabled={isUploadingImage}
                  />
                </label>
              )}
            </div>

            {/* Name */}
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">
                Nombre del Producto *
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ej. Aretes Flor Dorados"
                className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-kuvo-cream"
              />
            </div>

            {/* Category & Color */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Categoría
                </label>
                <select
                  value={categoryId}
                  onChange={(e) => setCategoryId(e.target.value)}
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-kuvo-cream"
                >
                  <option value="">Sin categoría</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Color de Identificación
                </label>
                <div className="flex items-center gap-1.5 pt-0.5 overflow-x-auto no-scrollbar">
                  {PRESET_COLORS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setColor(c)}
                      className={`w-6 h-6 rounded-full transition-transform shrink-0 ${
                        color === c ? 'scale-125 ring-2 ring-white ring-offset-2 ring-offset-slate-900' : 'opacity-70 hover:opacity-100'
                      }`}
                      style={{ backgroundColor: c }}
                    />
                  ))}
                </div>
              </div>
            </div>

            {/* Price and SKU */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Precio de Venta ($) *
                </label>
                <input
                  type="number"
                  step="any"
                  required
                  min="0"
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                  placeholder="0.00"
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-sm font-bold text-kuvo-cream placeholder-slate-500 focus:outline-none focus:border-kuvo-cream"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  SKU / Clave (Opcional)
                </label>
                <input
                  type="text"
                  value={sku}
                  onChange={(e) => setSku(e.target.value)}
                  placeholder="Ej. MOD-01"
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-xs font-mono text-white placeholder-slate-500 focus:outline-none focus:border-kuvo-cream uppercase"
                />
              </div>
            </div>

            {/* Inventory Controls */}
            <div className="p-3 bg-slate-850 rounded-2xl border border-slate-800 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-xs font-bold text-white block">
                    Controlar Stock
                  </span>
                  <span className="text-[10px] text-slate-400">
                    Descontar unidades automáticamente al vender
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={trackStock}
                  onChange={(e) => setTrackStock(e.target.checked)}
                  className="w-4 h-4 accent-emerald-500 rounded cursor-pointer"
                />
              </div>

              {trackStock && (
                <div className="grid grid-cols-2 gap-3 pt-2 border-t border-slate-800">
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1">
                      Stock Actual
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={stock}
                      onChange={(e) => setStock(e.target.value)}
                      className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-1.5 text-xs font-bold text-white focus:outline-none focus:border-emerald-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1">
                      Alerta de Stock Bajo
                    </label>
                    <input
                      type="number"
                      min="1"
                      value={minStockAlert}
                      onChange={(e) => setMinStockAlert(e.target.value)}
                      className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-1.5 text-xs text-white focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Actions */}
            <div className="flex items-center gap-2 pt-2">
              {productToEdit && (
                <button
                  type="button"
                  onClick={handleDelete}
                  className="p-3 bg-rose-500/10 text-rose-400 hover:bg-rose-500/20 border border-rose-500/20 rounded-xl transition-colors"
                  title="Eliminar producto"
                >
                  <Trash2 className="w-5 h-5" />
                </button>
              )}
              <button
                type="submit"
                disabled={isSaving}
                className="flex-1 flex items-center justify-center gap-2 py-3 bg-kuvo-cream hover:bg-white text-kuvo-blue font-black text-sm rounded-xl transition-all shadow-lg shadow-kuvo-cream/15 active:scale-95 disabled:opacity-50"
              >
                <Check className="w-4 h-4 stroke-[3]" />
                <span>{isSaving ? 'Guardando...' : 'Guardar Producto'}</span>
              </button>
            </div>
          </form>
        </div>
      </div>
    </>
  );
};
