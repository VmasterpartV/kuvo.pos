import React, { useState, useRef } from 'react';
import type { Category } from '../../types/pos';
import { usePOS } from '../../context/POSContext';
import { X, Plus, Tag, Trash2, Edit2, Check } from 'lucide-react';

interface CategoryManagerModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const PRESET_COLORS = [
  '#06b6d4', // Cyan
  '#f59e0b', // Amber
  '#8b5cf6', // Violet
  '#ef4444', // Red
  '#10b981', // Emerald
  '#ec4899', // Pink
  '#3b82f6', // Blue
  '#f97316', // Orange
];

export const CategoryManagerModal: React.FC<CategoryManagerModalProps> = ({
  isOpen,
  onClose,
}) => {
  const { categories, saveCategory, deleteCategory } = usePOS();
  const [newCatName, setNewCatName] = useState('');
  const [newCatColor, setNewCatColor] = useState('#06b6d4');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  // Editing category state
  const [editingCatId, setEditingCatId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editColor, setEditColor] = useState('#06b6d4');

  if (!isOpen) return null;

  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    const nameToAdd = newCatName.trim();
    if (!nameToAdd || isSubmitting) return;

    setNewCatName('');
    setIsSubmitting(true);
    try {
      const newCat: Category = {
        id: 'cat_' + Date.now().toString(36) + '_' + Math.random().toString(36).substring(2, 6),
        name: nameToAdd,
        color: newCatColor,
      };
      await saveCategory(newCat);
    } catch (e) {
      console.error('Error saving category:', e);
      setNewCatName(nameToAdd);
    } finally {
      setIsSubmitting(false);
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  };

  const handleSaveEdit = async (cat: Category) => {
    const trimmed = editName.trim();
    if (!trimmed) return;
    try {
      await saveCategory({
        ...cat,
        name: trimmed,
        color: editColor,
      });
      setEditingCatId(null);
    } catch (e) {
      console.error('Error updating category:', e);
    }
  };

  const handleDeleteCategory = async (cat: Category) => {
    if (confirm(`¿Eliminar la categoría "${cat.name}"? Los productos asignados a ella pasarán a "Sin categoría".`)) {
      await deleteCategory(cat.id);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 pt-[calc(env(safe-area-inset-top,0px)+0.75rem)] pb-[calc(env(safe-area-inset-bottom,0px)+0.75rem)] bg-black/80 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-slate-900 border border-slate-800 rounded-3xl w-full max-w-sm overflow-hidden shadow-2xl flex flex-col max-h-[85vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-800 bg-slate-850">
          <div className="flex items-center gap-2">
            <Tag className="w-4 h-4 text-emerald-400" />
            <h3 className="font-bold text-base text-white">Gestionar Categorías</h3>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-full text-slate-400 hover:text-white hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Existing categories list with edit & delete button */}
        <div className="p-4 overflow-y-auto space-y-2 flex-1">
          <label className="block text-xs font-semibold text-slate-400 mb-1">
            Categorías Activas ({categories.length})
          </label>
          {categories.length === 0 ? (
            <p className="text-xs text-slate-500 italic py-2">No hay categorías creadas.</p>
          ) : (
            categories.map((c) => {
              if (editingCatId === c.id) {
                return (
                  <div
                    key={c.id}
                    className="p-2.5 bg-slate-800 border border-emerald-500/50 rounded-xl space-y-2"
                  >
                    <div className="flex items-center gap-1.5">
                      <input
                        type="text"
                        value={editName}
                        onChange={(e) => setEditName(e.target.value)}
                        className="flex-1 bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1 text-xs text-white focus:outline-none focus:border-emerald-500"
                        autoFocus
                      />
                      <button
                        type="button"
                        onClick={() => handleSaveEdit(c)}
                        className="p-1.5 bg-emerald-500 hover:bg-emerald-400 text-slate-950 rounded-lg transition-colors"
                        title="Guardar nombre"
                      >
                        <Check className="w-3.5 h-3.5 stroke-[3]" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingCatId(null)}
                        className="p-1.5 bg-slate-700 hover:bg-slate-600 text-slate-300 rounded-lg transition-colors"
                        title="Cancelar"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div className="flex items-center gap-1.5 overflow-x-auto py-0.5">
                      {PRESET_COLORS.map((col) => (
                        <button
                          key={col}
                          type="button"
                          onClick={() => setEditColor(col)}
                          className={`w-4 h-4 rounded-full transition-transform shrink-0 ${
                            editColor === col ? 'scale-125 ring-2 ring-white' : 'opacity-60'
                          }`}
                          style={{ backgroundColor: col }}
                        />
                      ))}
                    </div>
                  </div>
                );
              }

              return (
                <div
                  key={c.id}
                  className="flex items-center justify-between p-2.5 bg-slate-850 border border-slate-800 rounded-xl group"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className="w-3.5 h-3.5 rounded-full ring-2 ring-white/10 shrink-0"
                      style={{ backgroundColor: c.color || '#06b6d4' }}
                    />
                    <span className="font-semibold text-xs text-white truncate">{c.name}</span>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingCatId(c.id);
                        setEditName(c.name);
                        setEditColor(c.color || '#06b6d4');
                      }}
                      className="p-1 text-slate-400 hover:text-white hover:bg-slate-750 rounded-lg transition-colors"
                      title="Editar nombre de categoría"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteCategory(c)}
                      className="p-1 text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 rounded-lg transition-colors"
                      title="Eliminar categoría"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Create new category form */}
        <form onSubmit={handleAddCategory} className="p-4 bg-slate-850 border-t border-slate-800 space-y-3">
          <label className="block text-xs font-semibold text-slate-300">
            Nueva Categoría
          </label>

          <input
            type="text"
            required
            value={newCatName}
            onChange={(e) => setNewCatName(e.target.value)}
            placeholder="Ej. De $60, Llaveros, Figuras..."
            className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
          />

          <div className="flex items-center gap-1.5 overflow-x-auto py-1">
            {PRESET_COLORS.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setNewCatColor(c)}
                className={`w-6 h-6 rounded-full transition-transform shrink-0 ${
                  newCatColor === c ? 'scale-125 ring-2 ring-white' : 'opacity-70'
                }`}
                style={{ backgroundColor: c }}
              />
            ))}
          </div>

          <button
            type="submit"
            disabled={isSubmitting || !newCatName.trim()}
            className="w-full flex items-center justify-center gap-1.5 py-2.5 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs rounded-xl shadow-md transition-all active:scale-95 disabled:opacity-50"
          >
            <Plus className="w-4 h-4 stroke-[3]" />
            <span>Agregar Categoría</span>
          </button>
        </form>
      </div>
    </div>
  );
};
