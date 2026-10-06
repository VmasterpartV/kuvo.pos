import React, { useState, useEffect } from 'react';
import type { CalculatorSettings } from '../../types/pos';
import {
  getCalculatorSettings,
  saveCalculatorSettings,
  DEFAULT_CALCULATOR_SETTINGS,
} from '../../services/storage';
import { X, Save, RotateCcw, Wrench, Check } from 'lucide-react';

interface CalculatorSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSaved?: () => void;
}

export const CalculatorSettingsModal: React.FC<CalculatorSettingsModalProps> = ({
  isOpen,
  onClose,
  onSaved,
}) => {
  const [settings, setSettings] = useState<CalculatorSettings>(getCalculatorSettings());
  const [savedSuccess, setSavedSuccess] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setSettings(getCalculatorSettings());
      setSavedSuccess(false);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    saveCalculatorSettings(settings);
    setSavedSuccess(true);
    setTimeout(() => {
      setSavedSuccess(false);
      onSaved?.();
      onClose();
    }, 600);
  };

  const handleRestoreDefaults = () => {
    if (confirm('¿Restablecer tarifas y costos a los valores por defecto?')) {
      setSettings({ ...DEFAULT_CALCULATOR_SETTINGS });
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-200">
      <div
        className="bg-slate-850 border border-slate-755 rounded-3xl w-full max-w-md max-h-[90vh] overflow-y-auto shadow-2xl relative flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between p-5 border-b border-slate-800 sticky top-0 bg-slate-850/95 backdrop-blur-md z-10">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-kuvo-blue border border-kuvo-cream/25 flex items-center justify-center text-kuvo-cream">
              <Wrench className="w-4 h-4 stroke-[2.2]" />
            </div>
            <div>
              <h3 className="font-bold text-sm text-white">Tarifas del Cotizador 3D</h3>
              <p className="text-[11px] text-slate-400">Valores base para el cálculo de costos</p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-slate-800 hover:bg-slate-750 text-slate-300 hover:text-white flex items-center justify-center border border-slate-700 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSave} className="p-5 space-y-4">
          {/* 1. Máquina y Electricidad */}
          <div className="space-y-3 p-3.5 bg-slate-900 rounded-2xl border border-slate-800">
            <h4 className="text-xs font-bold text-kuvo-cream uppercase tracking-wider">
              Electricidad y Desgaste
            </h4>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                  Costo luz ($/kWh)
                </label>
                <div className="relative">
                  <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs text-slate-400">$</span>
                  <input
                    type="number"
                    step="0.1"
                    min="0"
                    value={settings.electricityKwhCost}
                    onChange={(e) =>
                      setSettings({ ...settings, electricityKwhCost: parseFloat(e.target.value) || 0 })
                    }
                    className="w-full bg-slate-800 border border-slate-700 rounded-xl pl-6 pr-2.5 py-1.5 text-xs text-white font-bold focus:outline-none focus:border-kuvo-cream"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                  Consumo impresora (kW)
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={settings.printerKw}
                  onChange={(e) =>
                    setSettings({ ...settings, printerKw: parseFloat(e.target.value) || 0 })
                  }
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl px-2.5 py-1.5 text-xs text-white font-bold focus:outline-none focus:border-kuvo-cream"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-1">
              <div>
                <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                  Desgaste ($/hora)
                </label>
                <div className="relative">
                  <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs text-slate-400">$</span>
                  <input
                    type="number"
                    step="0.1"
                    min="0"
                    value={settings.wearPerHour}
                    onChange={(e) =>
                      setSettings({ ...settings, wearPerHour: parseFloat(e.target.value) || 0 })
                    }
                    className="w-full bg-slate-800 border border-slate-700 rounded-xl pl-6 pr-2.5 py-1.5 text-xs text-white font-bold focus:outline-none focus:border-kuvo-cream"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                  Multiplicador por defecto
                </label>
                <input
                  type="number"
                  step="0.5"
                  min="1"
                  value={settings.defaultMultiplier}
                  onChange={(e) =>
                    setSettings({ ...settings, defaultMultiplier: parseFloat(e.target.value) || 1 })
                  }
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl px-2.5 py-1.5 text-xs text-white font-bold focus:outline-none focus:border-kuvo-cream"
                />
              </div>
            </div>

            <p className="text-[10px] text-slate-400 pt-1 border-t border-slate-800">
              Costo por hora calculado:{' '}
              <strong className="text-kuvo-cream">
                ${(settings.printerKw * settings.electricityKwhCost + settings.wearPerHour).toFixed(2)} MXN / h
              </strong>
            </p>
          </div>

          {/* 2. Tarifas de Insumos Extras */}
          <div className="space-y-3 p-3.5 bg-slate-900 rounded-2xl border border-slate-800">
            <h4 className="text-xs font-bold text-kuvo-cream uppercase tracking-wider">
              Precios de Insumos y Extras
            </h4>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                  Pegamento / Adhesivo ($)
                </label>
                <div className="relative">
                  <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs text-slate-400">$</span>
                  <input
                    type="number"
                    step="1"
                    min="0"
                    value={settings.glueCost}
                    onChange={(e) =>
                      setSettings({ ...settings, glueCost: parseFloat(e.target.value) || 0 })
                    }
                    className="w-full bg-slate-800 border border-slate-700 rounded-xl pl-6 pr-2.5 py-1.5 text-xs text-white font-bold focus:outline-none focus:border-kuvo-cream"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                  Argolla de llavero ($ c/u)
                </label>
                <div className="relative">
                  <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs text-slate-400">$</span>
                  <input
                    type="number"
                    step="1"
                    min="0"
                    value={settings.keyringCost}
                    onChange={(e) =>
                      setSettings({ ...settings, keyringCost: parseFloat(e.target.value) || 0 })
                    }
                    className="w-full bg-slate-800 border border-slate-700 rounded-xl pl-6 pr-2.5 py-1.5 text-xs text-white font-bold focus:outline-none focus:border-kuvo-cream"
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-1">
              <div>
                <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                  Imán de neodimio ($ c/u)
                </label>
                <div className="relative">
                  <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs text-slate-400">$</span>
                  <input
                    type="number"
                    step="1"
                    min="0"
                    value={settings.magnetCost}
                    onChange={(e) =>
                      setSettings({ ...settings, magnetCost: parseFloat(e.target.value) || 0 })
                    }
                    className="w-full bg-slate-800 border border-slate-700 rounded-xl pl-6 pr-2.5 py-1.5 text-xs text-white font-bold focus:outline-none focus:border-kuvo-cream"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                  Ensamble ($/minuto)
                </label>
                <div className="relative">
                  <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs text-slate-400">$</span>
                  <input
                    type="number"
                    step="0.5"
                    min="0"
                    value={settings.assemblyPerMinuteCost}
                    onChange={(e) =>
                      setSettings({ ...settings, assemblyPerMinuteCost: parseFloat(e.target.value) || 0 })
                    }
                    className="w-full bg-slate-800 border border-slate-700 rounded-xl pl-6 pr-2.5 py-1.5 text-xs text-white font-bold focus:outline-none focus:border-kuvo-cream"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex items-center gap-2 pt-2">
            <button
              type="button"
              onClick={handleRestoreDefaults}
              className="py-2.5 px-3 bg-slate-800 hover:bg-slate-750 text-slate-400 hover:text-white text-xs font-semibold rounded-xl border border-slate-700 transition-colors flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Restablecer</span>
            </button>

            <button
              type="submit"
              className="flex-1 py-2.5 px-4 bg-kuvo-cream hover:bg-white text-kuvo-blue font-black text-xs rounded-xl shadow-md transition-all flex items-center justify-center gap-1.5 cursor-pointer active:scale-95"
            >
              {savedSuccess ? (
                <>
                  <Check className="w-4 h-4 stroke-[3]" />
                  <span>¡Guardado!</span>
                </>
              ) : (
                <>
                  <Save className="w-4 h-4" />
                  <span>Guardar Tarifas</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
