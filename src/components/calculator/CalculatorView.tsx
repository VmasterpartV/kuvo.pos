import React, { useState, useMemo } from 'react';
import { usePOS } from '../../context/POSContext';
import { getCalculatorSettings } from '../../services/storage';
import {
  Calculator,
  Zap,
  Clock,
  Layers,
  Sparkles,
  Copy,
  Check,
  ShoppingBag,
  RotateCcw,
  Wrench,
  Key,
  Magnet,
  Flame,
  Plus,
  Minus,
} from 'lucide-react';

interface CalculatorViewProps {
  onNavigateToPos?: () => void;
}

export const CalculatorView: React.FC<CalculatorViewProps> = ({ onNavigateToPos }) => {
  const { addToCart } = usePOS();
  const settings = getCalculatorSettings();

  // Primary printing inputs
  const [weightGrams, setWeightGrams] = useState<string>('');
  const [hours, setHours] = useState<string>('');
  const [minutes, setMinutes] = useState<string>('');

  // Filament pricing selection
  const [filamentType, setFilamentType] = useState<number>(settings.defaultFilamentCostKg);
  const [customFilamentCost, setCustomFilamentCost] = useState<string>('350');
  const [isCustomFilament, setIsCustomFilament] = useState<boolean>(false);

  // Multiplier selection
  const [multiplier, setMultiplier] = useState<number>(settings.defaultMultiplier);
  const [customMultiplier, setCustomMultiplier] = useState<string>('4.0');
  const [isCustomMultiplier, setIsCustomMultiplier] = useState<boolean>(false);

  // Extras
  const [hasGlue, setHasGlue] = useState<boolean>(false);
  const [keyringQty, setKeyringQty] = useState<number>(0);
  const [magnetQty, setMagnetQty] = useState<number>(0);
  const [assemblyMinutes, setAssemblyMinutes] = useState<number>(0);
  const [customExtraName, setCustomExtraName] = useState<string>('');
  const [customExtraCost, setCustomExtraCost] = useState<string>('');

  // Copy feedback
  const [copied, setCopied] = useState<boolean>(false);
  const [addedToCartToast, setAddedToCartToast] = useState<boolean>(false);

  // Numerical calculations
  const weightNum = parseFloat(weightGrams) || 0;
  const hoursNum = parseFloat(hours) || 0;
  const minutesNum = parseFloat(minutes) || 0;
  const totalHours = hoursNum + minutesNum / 60.0;

  const activeFilamentCostKg = isCustomFilament
    ? parseFloat(customFilamentCost) || settings.defaultFilamentCostKg
    : filamentType;

  const activeMultiplier = isCustomMultiplier
    ? parseFloat(customMultiplier) || settings.defaultMultiplier
    : multiplier;

  const customExtraNum = parseFloat(customExtraCost) || 0;

  // Calculation breakdown
  const calculations = useMemo(() => {
    // 1. Electricity Cost: totalHours * (printerKw * electricityKwhCost)
    const costPerHourElectricity = settings.printerKw * settings.electricityKwhCost;
    const electricityCost = totalHours * costPerHourElectricity;

    // 2. Machine Wear: totalHours * wearPerHour
    const wearCost = totalHours * settings.wearPerHour;

    // 3. Total Machine Cost
    const machineCost = electricityCost + wearCost;

    // 4. Filament Cost: grams * (costKg / 1000)
    const filamentCostPerGram = activeFilamentCostKg / 1000.0;
    const filamentCost = weightNum * filamentCostPerGram;

    // 5. Base Printing Cost (Machine + Filament)
    const basePrintingCost = machineCost + filamentCost;

    // 6. Final Print Price with multiplier
    const printPrice = basePrintingCost * activeMultiplier;

    // 7. Extras
    const gluePrice = hasGlue ? settings.glueCost : 0;
    const keyringsPrice = keyringQty * settings.keyringCost;
    const magnetsPrice = magnetQty * settings.magnetCost;
    const assemblyPrice = assemblyMinutes * settings.assemblyPerMinuteCost;
    const totalExtras = gluePrice + keyringsPrice + magnetsPrice + assemblyPrice + customExtraNum;

    // 8. Total Suggested Customer Price
    const finalPrice = Math.round(printPrice + totalExtras);
    const totalRealCost = Math.round(basePrintingCost + (gluePrice * 0.3) + (keyringsPrice * 0.5) + (magnetsPrice * 0.5));

    return {
      costPerHourElectricity,
      electricityCost,
      wearCost,
      machineCost,
      filamentCostPerGram,
      filamentCost,
      basePrintingCost,
      printPrice,
      gluePrice,
      keyringsPrice,
      magnetsPrice,
      assemblyPrice,
      totalExtras,
      finalPrice,
      totalRealCost,
    };
  }, [
    totalHours,
    weightNum,
    activeFilamentCostKg,
    activeMultiplier,
    hasGlue,
    keyringQty,
    magnetQty,
    assemblyMinutes,
    customExtraNum,
    settings,
  ]);

  const handleReset = () => {
    setWeightGrams('');
    setHours('');
    setMinutes('');
    setHasGlue(false);
    setKeyringQty(0);
    setMagnetQty(0);
    setAssemblyMinutes(0);
    setCustomExtraName('');
    setCustomExtraCost('');
    setIsCustomFilament(false);
    setIsCustomMultiplier(false);
    setFilamentType(settings.defaultFilamentCostKg);
    setMultiplier(settings.defaultMultiplier);
  };

  const handleCopyWhatsApp = async () => {
    if (calculations.finalPrice <= 0) return;

    const extrasList: string[] = [];
    if (hasGlue) extrasList.push('• Adhesivo y pegado especial');
    if (keyringQty > 0) extrasList.push(`• ${keyringQty}x Argolla de llavero`);
    if (magnetQty > 0) extrasList.push(`• ${magnetQty}x Imán de neodimio`);
    if (assemblyMinutes > 0) extrasList.push(`• Ensamble y detallado manual`);
    if (customExtraName.trim()) extrasList.push(`• ${customExtraName.trim()}`);

    const extrasText = extrasList.length > 0 ? `\n🛠️ *Incluye:*\n${extrasList.join('\n')}\n` : '';

    const text =
      `👋 *¡Hola! Te comparto la cotización de tu pieza 3D:*\n\n` +
      `📦 *Detalles:*\n` +
      (weightNum > 0 ? `• Material: ${weightNum.toFixed(1)}g filamento de alta definición\n` : '') +
      (totalHours > 0 ? `• Tiempo de impresión: ${Math.floor(totalHours)}h ${Math.round((totalHours % 1) * 60)}m\n` : '') +
      extrasText +
      `\n💰 *Total: $${calculations.finalPrice.toLocaleString('es-MX', { minimumFractionDigits: 2 })} MXN*\n\n` +
      `🚀 *¿Deseas que iniciemos con la producción de tu pedido?*`;

    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch (err) {
      console.error('Error al copiar al portapapeles:', err);
    }
  };

  const handleAddToCart = () => {
    if (calculations.finalPrice <= 0) return;

    const customProduct = {
      id: 'custom_3d_' + Date.now().toString(36),
      name: `Pieza 3D Personalizada (${weightNum > 0 ? weightNum + 'g' : 'A medida'})`,
      price: calculations.finalPrice,
      stock: 9999,
      trackStock: false,
      color: '#003B65',
      createdAt: Date.now(),
      updatedAt: Date.now(),
      description: `Cotización: ${weightNum}g, ${hoursNum}h ${minutesNum}m. Multiplicador: ${activeMultiplier}x.`,
    };

    addToCart(customProduct, 1);
    setAddedToCartToast(true);
    setTimeout(() => {
      setAddedToCartToast(false);
      if (onNavigateToPos) {
        onNavigateToPos();
      }
    }, 800);
  };

  return (
    <div className="flex flex-col h-full pb-[calc(7.5rem+env(safe-area-inset-bottom,0px))] max-w-4xl mx-auto w-full px-3 py-3 space-y-4">
      {/* Toast Alert */}
      {addedToCartToast && (
        <div className="fixed top-16 left-1/2 -translate-x-1/2 z-50 bg-kuvo-blue border border-kuvo-cream/60 text-white px-4 py-2.5 rounded-2xl shadow-2xl text-xs font-bold flex items-center gap-2 animate-in fade-in slide-in-from-top">
          <Check className="w-4 h-4 text-emerald-400 stroke-[3]" />
          <span>¡Cotización agregada al carrito de cobro!</span>
        </div>
      )}

      {/* Header */}
      <div className="flex items-center justify-between p-4 bg-slate-850 border border-slate-800 rounded-3xl shadow-sm">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-kuvo-blue border border-kuvo-cream/25 flex items-center justify-center text-kuvo-cream shadow-sm">
            <Calculator className="w-6 h-6 stroke-[2.2]" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="font-black text-lg text-white">Cotizador 3D</h2>
              <span className="text-[9px] font-black text-kuvo-cream bg-kuvo-blue/90 border border-kuvo-cream/30 px-1.5 py-0.2 rounded-full uppercase">
                Fórmula 5X
              </span>
            </div>
            <p className="text-xs text-slate-400">Calcula costos reales y precio al cliente al instante</p>
          </div>
        </div>

        <button
          onClick={handleReset}
          className="p-2.5 bg-slate-800 hover:bg-slate-750 text-slate-400 hover:text-white rounded-2xl border border-slate-750 transition-colors cursor-pointer"
          title="Limpiar calculadora"
        >
          <RotateCcw className="w-4 h-4" />
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Left Column: Form Inputs (7 cols on desktop) */}
        <div className="lg:col-span-7 space-y-4">
          
          {/* 1. Slicer Data (Gramos y Tiempo) */}
          <div className="bg-slate-850 border border-slate-800 rounded-3xl p-4 sm:p-5 space-y-3.5 shadow-sm">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-sm text-white flex items-center gap-1.5">
                <Layers className="w-4 h-4 text-kuvo-cream" />
                <span>Datos de Impresión (Slicer)</span>
              </h3>
              <span className="text-[11px] text-slate-400">Bambu / Orca / Cura</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {/* Peso en gramos */}
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Peso total (g) *
                </label>
                <div className="relative">
                  <input
                    type="number"
                    step="0.1"
                    min="0"
                    value={weightGrams}
                    onChange={(e) => setWeightGrams(e.target.value)}
                    placeholder="Ej. 120.5"
                    className="w-full bg-slate-900 border border-slate-750 focus:border-kuvo-cream rounded-xl px-3 py-2 text-sm text-white font-bold placeholder-slate-500 focus:outline-none"
                  />
                  <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-400 font-bold">
                    g
                  </span>
                </div>
              </div>

              {/* Horas */}
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Horas
                </label>
                <div className="relative">
                  <input
                    type="number"
                    min="0"
                    value={hours}
                    onChange={(e) => setHours(e.target.value)}
                    placeholder="0"
                    className="w-full bg-slate-900 border border-slate-750 focus:border-kuvo-cream rounded-xl px-3 py-2 text-sm text-white font-bold placeholder-slate-500 focus:outline-none"
                  />
                  <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-400 font-bold">
                    hrs
                  </span>
                </div>
              </div>

              {/* Minutos */}
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Minutos
                </label>
                <div className="relative">
                  <input
                    type="number"
                    min="0"
                    max="59"
                    value={minutes}
                    onChange={(e) => setMinutes(e.target.value)}
                    placeholder="0"
                    className="w-full bg-slate-900 border border-slate-750 focus:border-kuvo-cream rounded-xl px-3 py-2 text-sm text-white font-bold placeholder-slate-500 focus:outline-none"
                  />
                  <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-400 font-bold">
                    min
                  </span>
                </div>
              </div>
            </div>

            {/* Presets de Filamento */}
            <div className="space-y-1.5 pt-1">
              <label className="block text-xs font-semibold text-slate-300">
                Precio de Filamento
              </label>
              <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                <button
                  type="button"
                  onClick={() => { setFilamentType(300); setIsCustomFilament(false); }}
                  className={`py-2 px-2.5 rounded-xl text-xs font-bold transition-all border cursor-pointer ${
                    !isCustomFilament && filamentType === 300
                      ? 'bg-kuvo-cream text-kuvo-blue border-kuvo-cream shadow-sm font-black'
                      : 'bg-slate-900 hover:bg-slate-800 text-slate-300 border-slate-750'
                  }`}
                >
                  $300/kg
                </button>

                <button
                  type="button"
                  onClick={() => { setFilamentType(400); setIsCustomFilament(false); }}
                  className={`py-2 px-2.5 rounded-xl text-xs font-bold transition-all border cursor-pointer ${
                    !isCustomFilament && filamentType === 400
                      ? 'bg-kuvo-cream text-kuvo-blue border-kuvo-cream shadow-sm font-black'
                      : 'bg-slate-900 hover:bg-slate-800 text-slate-300 border-slate-750'
                  }`}
                >
                  $400/kg
                </button>

                <button
                  type="button"
                  onClick={() => { setFilamentType(450); setIsCustomFilament(false); }}
                  className={`py-2 px-2.5 rounded-xl text-xs font-bold transition-all border cursor-pointer ${
                    !isCustomFilament && filamentType === 450
                      ? 'bg-kuvo-cream text-kuvo-blue border-kuvo-cream shadow-sm font-black'
                      : 'bg-slate-900 hover:bg-slate-800 text-slate-300 border-slate-750'
                  }`}
                >
                  $450/kg
                </button>

                <button
                  type="button"
                  onClick={() => setIsCustomFilament(true)}
                  className={`py-2 px-2.5 rounded-xl text-xs font-bold transition-all border cursor-pointer ${
                    isCustomFilament
                      ? 'bg-kuvo-cream text-kuvo-blue border-kuvo-cream shadow-sm font-black'
                      : 'bg-slate-900 hover:bg-slate-800 text-slate-300 border-slate-750'
                  }`}
                >
                  Otro
                </button>
              </div>

              {isCustomFilament && (
                <div className="pt-1.5 flex items-center gap-2">
                  <span className="text-xs text-slate-400">Costo personalizado:</span>
                  <div className="relative w-36">
                    <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs text-slate-400">$</span>
                    <input
                      type="number"
                      min="0"
                      value={customFilamentCost}
                      onChange={(e) => setCustomFilamentCost(e.target.value)}
                      placeholder="350"
                      className="w-full bg-slate-900 border border-slate-750 rounded-xl pl-6 pr-8 py-1 text-xs text-white font-bold focus:outline-none focus:border-kuvo-cream"
                    />
                    <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[10px] text-slate-400">/kg</span>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* 2. Extras e Insumos (Herrajes, Pegamento, Ensamble) */}
          <div className="bg-slate-850 border border-slate-800 rounded-3xl p-4 sm:p-5 space-y-3.5 shadow-sm">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-sm text-white flex items-center gap-1.5">
                <Wrench className="w-4 h-4 text-kuvo-cream" />
                <span>Insumos y Extras Opcionales</span>
              </h3>
              <span className="text-[11px] text-slate-400">Suma directa</span>
            </div>

            <div className="space-y-2.5">
              {/* Pegamento */}
              <div className="p-3 bg-slate-900 rounded-2xl border border-slate-755 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-slate-800 flex items-center justify-center text-kuvo-cream">
                    <Flame className="w-4 h-4" />
                  </div>
                  <div>
                    <span className="text-xs font-bold text-white block">Pegamento / Cianocrilato</span>
                    <span className="text-[11px] text-slate-400">+${settings.glueCost.toFixed(2)} MXN</span>
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={hasGlue}
                  onChange={(e) => setHasGlue(e.target.checked)}
                  className="w-4 h-4 accent-kuvo-cream rounded cursor-pointer shrink-0"
                />
              </div>

              {/* Argollas de Llavero */}
              <div className="p-3 bg-slate-900 rounded-2xl border border-slate-755 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-slate-800 flex items-center justify-center text-kuvo-cream">
                    <Key className="w-4 h-4" />
                  </div>
                  <div>
                    <span className="text-xs font-bold text-white block">Argolla de Llavero</span>
                    <span className="text-[11px] text-slate-400">+${settings.keyringCost.toFixed(2)} MXN c/u</span>
                  </div>
                </div>

                <div className="flex items-center gap-2 bg-slate-800 rounded-xl p-1 border border-slate-700">
                  <button
                    type="button"
                    onClick={() => setKeyringQty((prev) => Math.max(0, prev - 1))}
                    className="w-6 h-6 flex items-center justify-center text-slate-300 hover:text-white rounded hover:bg-slate-700 cursor-pointer"
                  >
                    <Minus className="w-3 h-3 stroke-[2.5]" />
                  </button>
                  <span className="w-5 text-center text-xs font-bold text-white tabular-nums">
                    {keyringQty}
                  </span>
                  <button
                    type="button"
                    onClick={() => setKeyringQty((prev) => prev + 1)}
                    className="w-6 h-6 flex items-center justify-center text-slate-300 hover:text-white rounded hover:bg-slate-700 cursor-pointer"
                  >
                    <Plus className="w-3 h-3 stroke-[2.5]" />
                  </button>
                </div>
              </div>

              {/* Imanes de Neodimio */}
              <div className="p-3 bg-slate-900 rounded-2xl border border-slate-755 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-slate-800 flex items-center justify-center text-kuvo-cream">
                    <Magnet className="w-4 h-4" />
                  </div>
                  <div>
                    <span className="text-xs font-bold text-white block">Imán de Neodimio</span>
                    <span className="text-[11px] text-slate-400">+${settings.magnetCost.toFixed(2)} MXN c/u</span>
                  </div>
                </div>

                <div className="flex items-center gap-2 bg-slate-800 rounded-xl p-1 border border-slate-700">
                  <button
                    type="button"
                    onClick={() => setMagnetQty((prev) => Math.max(0, prev - 1))}
                    className="w-6 h-6 flex items-center justify-center text-slate-300 hover:text-white rounded-lg hover:bg-slate-700 cursor-pointer"
                  >
                    <Minus className="w-3 h-3 stroke-[2.5]" />
                  </button>
                  <span className="w-5 text-center text-xs font-bold text-white tabular-nums">
                    {magnetQty}
                  </span>
                  <button
                    type="button"
                    onClick={() => setMagnetQty((prev) => prev + 1)}
                    className="w-6 h-6 flex items-center justify-center text-slate-300 hover:text-white rounded-lg hover:bg-slate-700 cursor-pointer"
                  >
                    <Plus className="w-3 h-3 stroke-[2.5]" />
                  </button>
                </div>
              </div>

              {/* Ensamble / Limpieza manual */}
              <div className="p-3 bg-slate-900 rounded-2xl border border-slate-755 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-slate-800 flex items-center justify-center text-kuvo-cream">
                    <Clock className="w-4 h-4" />
                  </div>
                  <div>
                    <span className="text-xs font-bold text-white block">Ensamble y detallado</span>
                    <span className="text-[11px] text-slate-400">+${settings.assemblyPerMinuteCost.toFixed(2)}/min</span>
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  {[0, 5, 15, 30].map((mins) => (
                    <button
                      key={mins}
                      type="button"
                      onClick={() => setAssemblyMinutes(mins)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                        assemblyMinutes === mins
                          ? 'bg-kuvo-cream text-kuvo-blue font-black'
                          : 'bg-slate-800 text-slate-400 hover:text-white'
                      }`}
                    >
                      {mins === 0 ? '0' : `${mins}m`}
                    </button>
                  ))}
                </div>
              </div>

              {/* Extra Manual Libre */}
              <div className="p-3 bg-slate-900 rounded-2xl border border-slate-755 space-y-2">
                <span className="text-xs font-bold text-slate-300 block">Otro extra / acabado especial</span>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={customExtraName}
                    onChange={(e) => setCustomExtraName(e.target.value)}
                    placeholder="Ej. Pintura a mano"
                    className="w-full bg-slate-800 border border-slate-700 rounded-xl px-2.5 py-1.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-kuvo-cream"
                  />
                  <div className="relative">
                    <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs text-slate-400">$</span>
                    <input
                      type="number"
                      min="0"
                      value={customExtraCost}
                      onChange={(e) => setCustomExtraCost(e.target.value)}
                      placeholder="0.00"
                      className="w-full bg-slate-800 border border-slate-700 rounded-xl pl-6 pr-3 py-1.5 text-xs text-white font-bold placeholder-slate-500 focus:outline-none focus:border-kuvo-cream"
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* 3. Multiplicador de Margen */}
          <div className="bg-slate-850 border border-slate-800 rounded-3xl p-4 sm:p-5 space-y-2 shadow-sm">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-white flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-kuvo-cream" />
                <span>Multiplicador de Margen (Markup)</span>
              </label>
              <span className="text-xs font-black text-kuvo-cream">{activeMultiplier}X</span>
            </div>

            <div className="grid grid-cols-4 gap-2">
              {[3.0, 4.0, 5.0].map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => { setMultiplier(m); setIsCustomMultiplier(false); }}
                  className={`py-2 px-2 rounded-xl text-xs font-bold transition-all border cursor-pointer ${
                    !isCustomMultiplier && multiplier === m
                      ? 'bg-kuvo-cream text-kuvo-blue border-kuvo-cream shadow-sm font-black'
                      : 'bg-slate-900 hover:bg-slate-800 text-slate-300 border-slate-750'
                  }`}
                >
                  {m.toFixed(1)}X {m === 5.0 && '★'}
                </button>
              ))}

              <button
                type="button"
                onClick={() => setIsCustomMultiplier(true)}
                className={`py-2 px-2 rounded-xl text-xs font-bold transition-all border cursor-pointer ${
                  isCustomMultiplier
                    ? 'bg-kuvo-cream text-kuvo-blue border-kuvo-cream shadow-sm font-black'
                    : 'bg-slate-900 hover:bg-slate-800 text-slate-300 border-slate-750'
                }`}
              >
                Otro
              </button>
            </div>

            {isCustomMultiplier && (
              <div className="pt-1.5 flex items-center gap-2">
                <span className="text-xs text-slate-400">Multiplicador:</span>
                <input
                  type="number"
                  step="0.5"
                  min="1"
                  value={customMultiplier}
                  onChange={(e) => setCustomMultiplier(e.target.value)}
                  placeholder="4.0"
                  className="w-24 bg-slate-900 border border-slate-750 rounded-xl px-3 py-1 text-xs text-white font-bold focus:outline-none focus:border-kuvo-cream"
                />
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Calculations & Actions (5 cols on desktop) */}
        <div className="lg:col-span-5 space-y-4">
          
          {/* Main Price Card */}
          <div className="bg-gradient-to-b from-slate-850 to-slate-900 border border-kuvo-cream/30 rounded-3xl p-5 shadow-xl space-y-4 relative overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                Precio Sugerido Cliente
              </span>
              <span className="text-[10px] font-black text-kuvo-cream bg-kuvo-blue px-2 py-0.5 rounded-full border border-kuvo-cream/20">
                Final MXN
              </span>
            </div>

            {/* Price Big Number */}
            <div className="text-center py-2 space-y-1">
              <div className="text-4xl sm:text-5xl font-black text-kuvo-cream tracking-tight tabular-nums">
                ${calculations.finalPrice.toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </div>
              <p className="text-[11px] text-slate-400">
                Costo estimado de fabricación: <strong className="text-white">${calculations.totalRealCost.toFixed(2)}</strong>
              </p>
            </div>

            {/* Breakdown List */}
            <div className="p-3 bg-slate-900/80 rounded-2xl border border-slate-800 space-y-2 text-xs">
              <div className="flex justify-between text-slate-400">
                <span>Costo Filamento ({weightNum}g):</span>
                <span className="font-mono text-slate-200">${calculations.filamentCost.toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-slate-400">
                <span className="flex items-center gap-1">
                  <Zap className="w-3 h-3 text-amber-400" />
                  Máquina ({totalHours.toFixed(1)}h @ $2.08/h):
                </span>
                <span className="font-mono text-slate-200">${calculations.machineCost.toFixed(2)}</span>
              </div>
              <div className="flex justify-between font-semibold text-slate-300 border-t border-slate-800 pt-1.5">
                <span>Base ({activeMultiplier}x):</span>
                <span className="font-mono text-kuvo-cream">${calculations.printPrice.toFixed(2)}</span>
              </div>
              {calculations.totalExtras > 0 && (
                <div className="flex justify-between text-emerald-400 pt-0.5">
                  <span>Extras (Insumos/Ensamble):</span>
                  <span className="font-mono">+${calculations.totalExtras.toFixed(2)}</span>
                </div>
              )}
            </div>

            {/* Action Buttons */}
            <div className="space-y-2 pt-2">
              <button
                onClick={handleCopyWhatsApp}
                disabled={calculations.finalPrice <= 0}
                className="w-full py-3 px-4 bg-slate-800 hover:bg-slate-750 text-slate-200 hover:text-white font-bold text-xs rounded-2xl flex items-center justify-center gap-2 border border-slate-700 transition-all cursor-pointer disabled:opacity-50 active:scale-95 shadow-sm"
              >
                {copied ? (
                  <>
                    <Check className="w-4 h-4 text-emerald-400 stroke-[3]" />
                    <span className="text-emerald-400">¡Texto copiado para WhatsApp!</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4 text-kuvo-cream" />
                    <span>Copiar mensaje para WhatsApp</span>
                  </>
                )}
              </button>

              <button
                onClick={handleAddToCart}
                disabled={calculations.finalPrice <= 0}
                className="w-full py-3.5 px-4 bg-kuvo-cream hover:bg-white text-kuvo-blue font-black text-sm rounded-2xl flex items-center justify-center gap-2 shadow-lg shadow-kuvo-cream/15 transition-all cursor-pointer disabled:opacity-50 active:scale-95"
              >
                <ShoppingBag className="w-4 h-4 stroke-[2.5]" />
                <span>Cobrar en Vender (POS)</span>
              </button>
            </div>
          </div>

          {/* Transparent Formula Info Box */}
          <div className="p-4 bg-slate-850/80 border border-slate-800 rounded-3xl text-[11px] text-slate-400 space-y-1.5">
            <span className="font-bold text-slate-300 block">Valores de taller aplicados:</span>
            <p>• Electricidad: 0.12 kW * ${settings.electricityKwhCost.toFixed(2)} = $0.48 / h</p>
            <p>• Desgaste máquina: ${settings.wearPerHour.toFixed(2)} / h</p>
            <p>• Costo por hora de máquina: ${(0.48 + settings.wearPerHour).toFixed(2)} / h</p>
            <p className="text-slate-500 pt-1">
              Puedes ajustar estas tarifas fijas desde la pestaña de Ajustes cuando lo requieras.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
