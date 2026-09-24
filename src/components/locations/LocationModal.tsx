import React, { useState, useRef } from 'react';
import type { Location } from '../../types/pos';
import { usePOS } from '../../context/POSContext';
import { MapPin, Plus, Check, Trash2, X, Edit2 } from 'lucide-react';

interface LocationModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const LocationModal: React.FC<LocationModalProps> = ({ isOpen, onClose }) => {
  const { locations, activeLocationId, setActiveLocation, saveLocation, deleteLocation } = usePOS();

  const [newLocationName, setNewLocationName] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  // Editing location state
  const [editingLocId, setEditingLocId] = useState<string | null>(null);
  const [editLocName, setEditLocName] = useState('');

  if (!isOpen) return null;

  const handleSelect = (locId: string) => {
    setActiveLocation(locId);
    onClose();
  };

  const handleSaveEdit = async (loc: Location) => {
    const trimmed = editLocName.trim();
    if (!trimmed) return;
    try {
      await saveLocation({
        ...loc,
        name: trimmed,
      });
      setEditingLocId(null);
    } catch (e) {
      console.error('Error updating location:', e);
    }
  };

  const handleAddLocation = async (e: React.FormEvent) => {
    e.preventDefault();
    const nameToAdd = newLocationName.trim();
    if (!nameToAdd || isSubmitting) return;

    // Immediately clear input so the user can type the next location right away
    setNewLocationName('');
    setIsSubmitting(true);

    try {
      const newLoc: Location = {
        id: 'loc_' + Date.now().toString(36) + '_' + Math.random().toString(36).substring(2, 6),
        name: nameToAdd,
        createdAt: Date.now(),
      };
      await saveLocation(newLoc);
      setActiveLocation(newLoc.id);
    } catch (e) {
      console.error('Error saving location:', e);
      setNewLocationName(nameToAdd);
    } finally {
      setIsSubmitting(false);
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  };

  const handleDeleteLocation = async (loc: Location) => {
    if (confirm(`¿Eliminar la ubicación "${loc.name}"? Los tickets anteriores conservarán este nombre para tu historial.`)) {
      await deleteLocation(loc.id);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 pt-[calc(env(safe-area-inset-top,0px)+0.75rem)] pb-[calc(env(safe-area-inset-bottom,0px)+0.75rem)] bg-black/80 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-slate-900 border border-slate-800 rounded-3xl w-full max-w-sm overflow-hidden shadow-2xl flex flex-col max-h-[85vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-800 bg-slate-850">
          <div className="flex items-center gap-2">
            <MapPin className="w-5 h-5 text-kuvo-cream" />
            <div>
              <h3 className="font-bold text-base text-white">Lugar de Venta</h3>
              <p className="text-[11px] text-slate-400">Selecciona dónde estás vendiendo hoy</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-full text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Existing locations list */}
        <div className="p-4 overflow-y-auto space-y-2 flex-1">
          <label className="block text-xs font-semibold text-slate-400 mb-1">
            Ubicaciones Registradas
          </label>
          {locations.map((loc) => {
            const isCurrent = loc.id === activeLocationId;

            if (editingLocId === loc.id) {
              return (
                <div
                  key={loc.id}
                  className="flex items-center gap-1.5 p-2.5 bg-slate-800 border border-kuvo-cream/40 rounded-2xl"
                >
                  <input
                    type="text"
                    value={editLocName}
                    onChange={(e) => setEditLocName(e.target.value)}
                    className="flex-1 bg-slate-900 border border-slate-700 rounded-xl px-2.5 py-1.5 text-xs text-white font-bold focus:outline-none focus:border-kuvo-cream"
                    autoFocus
                  />
                  <button
                    type="button"
                    onClick={() => handleSaveEdit(loc)}
                    className="p-2 bg-kuvo-cream hover:bg-white text-kuvo-blue rounded-xl transition-colors"
                    title="Guardar nombre"
                  >
                    <Check className="w-3.5 h-3.5 stroke-[3]" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingLocId(null)}
                    className="p-2 bg-slate-700 hover:bg-slate-600 text-slate-300 rounded-xl transition-colors"
                    title="Cancelar"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            }

            return (
              <div
                key={loc.id}
                className={`flex items-center justify-between p-3 rounded-2xl border transition-all ${
                  isCurrent
                    ? 'bg-kuvo-blue/30 border-kuvo-cream/40 shadow-sm'
                    : 'bg-slate-850 border-slate-800 hover:border-slate-700'
                }`}
              >
                <button
                  type="button"
                  onClick={() => handleSelect(loc.id)}
                  className="flex items-center gap-2.5 flex-1 text-left min-w-0"
                >
                  <div
                    className={`w-7 h-7 rounded-xl flex items-center justify-center shrink-0 ${
                      isCurrent
                        ? 'bg-kuvo-cream text-kuvo-blue font-bold shadow-sm'
                        : 'bg-slate-850 text-slate-400'
                    }`}
                  >
                    <MapPin className="w-4 h-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <span className="font-bold text-sm text-white block truncate">{loc.name}</span>
                    {isCurrent && (
                      <span className="text-[10px] text-kuvo-cream font-semibold block">
                        ● Activo para nuevas ventas
                      </span>
                    )}
                  </div>
                </button>

                <div className="flex items-center gap-1 shrink-0">
                  {isCurrent && (
                    <div className="p-1.5 text-kuvo-cream" title="Lugar activo">
                      <Check className="w-4 h-4 stroke-[3]" />
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      setEditingLocId(loc.id);
                      setEditLocName(loc.name);
                    }}
                    className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-750 rounded-lg transition-colors cursor-pointer"
                    title="Editar nombre"
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                  </button>

                  {locations.length > 1 && (
                    <button
                      type="button"
                      onClick={() => handleDeleteLocation(loc)}
                      className="p-1.5 text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 rounded-lg transition-colors cursor-pointer"
                      title="Eliminar ubicación"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Create new location form */}
        <form onSubmit={handleAddLocation} className="p-4 bg-slate-850 border-t border-slate-800 space-y-2">
          <label className="block text-xs font-semibold text-slate-300">
            Agregar Nueva Ubicación
          </label>
          <div className="flex gap-2">
            <input
              ref={inputRef}
              type="text"
              required
              value={newLocationName}
              onChange={(e) => setNewLocationName(e.target.value)}
              placeholder="Ej. Tianguis del Sol, Bazar Coyoacán..."
              className="flex-1 bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-kuvo-cream"
            />
            <button
              type="submit"
              disabled={isSubmitting || !newLocationName.trim()}
              className="px-3.5 py-2 bg-kuvo-cream hover:bg-white text-kuvo-blue font-bold text-xs rounded-xl shadow-md transition-all active:scale-95 disabled:opacity-50 flex items-center gap-1"
            >
              <Plus className="w-4 h-4 stroke-[3]" />
              <span>{isSubmitting ? 'Creando...' : 'Crear'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
