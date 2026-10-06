import React, { useState, useMemo } from 'react';
import { usePOS } from '../../context/POSContext';
import type { Sale, PaymentMethod, Product, Promotion } from '../../types/pos';
import { ReceiptModal } from '../pos/ReceiptModal';
import {
  ReceiptText,
  Smartphone,
  ChevronLeft,
  ChevronRight,
  Banknote,
  CreditCard,
  ArrowLeftRight,
  MapPin,
  Calendar,
  Ban,
  Package,
  Flame,
} from 'lucide-react';

type PeriodType = 'day' | 'week' | 'month' | 'year' | 'all';

function getStartOfDay(d: Date): number {
  const res = new Date(d);
  res.setHours(0, 0, 0, 0);
  return res.getTime();
}

function getEndOfDay(d: Date): number {
  const res = new Date(d);
  res.setHours(23, 59, 59, 999);
  return res.getTime();
}

function getStartOfWeek(d: Date): number {
  const res = new Date(d);
  const day = res.getDay(); // 0 is Sunday, 1 is Monday...
  const diff = res.getDate() - day + (day === 0 ? -6 : 1); // Monday
  res.setDate(diff);
  res.setHours(0, 0, 0, 0);
  return res.getTime();
}

function getEndOfWeek(d: Date): number {
  const start = new Date(getStartOfWeek(d));
  start.setDate(start.getDate() + 6);
  start.setHours(23, 59, 59, 999);
  return start.getTime();
}

function getStartOfMonth(d: Date): number {
  const res = new Date(d.getFullYear(), d.getMonth(), 1, 0, 0, 0, 0);
  return res.getTime();
}

function getEndOfMonth(d: Date): number {
  const res = new Date(d.getFullYear(), d.getMonth() + 1, 0, 23, 59, 59, 999);
  return res.getTime();
}

function getStartOfYear(d: Date): number {
  const res = new Date(d.getFullYear(), 0, 1, 0, 0, 0, 0);
  return res.getTime();
}

function getEndOfYear(d: Date): number {
  const res = new Date(d.getFullYear(), 11, 31, 23, 59, 59, 999);
  return res.getTime();
}

import { calculateSaleItemRevenues } from '../../utils/salesCalculations';

interface SalesHistoryProps {
  onNavigateToPos?: () => void;
}

export const SalesHistory: React.FC<SalesHistoryProps> = ({ onNavigateToPos }) => {
  const { sales, locations, products, promotions } = usePOS();

  const [periodType, setPeriodType] = useState<PeriodType>('day');
  const [currentDate, setCurrentDate] = useState<Date>(() => new Date());
  const [selectedMethod, setSelectedMethod] = useState<string>('all');
  const [selectedLocation, setSelectedLocation] = useState<string>('all');
  const [selectedSale, setSelectedSale] = useState<Sale | null>(null);
  const [viewMode, setViewMode] = useState<'tickets' | 'products'>('tickets');

  // Fast lookups for products and promotions
  const productsMap = useMemo(() => {
    const map = new Map<string, Product>();
    for (const p of products) {
      map.set(p.id, p);
    }
    return map;
  }, [products]);

  const promotionsMap = useMemo(() => {
    const map = new Map<string, Promotion>();
    for (const p of promotions) {
      map.set(p.id, p);
    }
    return map;
  }, [promotions]);

  // Method icon / label helpers
  const paymentDetails: Record<
    PaymentMethod,
    { label: string; icon: React.FC<{ className?: string }>; color: string }
  > = {
    cash: { label: 'Efectivo', icon: Banknote, color: 'text-emerald-400' },
    card: { label: 'Tarjeta', icon: CreditCard, color: 'text-violet-400' },
    transfer: { label: 'Transferencia', icon: ArrowLeftRight, color: 'text-cyan-400' },
    other: { label: 'Otro', icon: ReceiptText, color: 'text-slate-400' },
  };

  // Period label and timestamp bounds
  const { startTimestamp, endTimestamp, periodLabel, isCurrentPeriod } = useMemo(() => {
    const now = new Date();

    if (periodType === 'all') {
      return {
        startTimestamp: 0,
        endTimestamp: Infinity,
        periodLabel: 'Todo el historial',
        isCurrentPeriod: true,
      };
    }

    if (periodType === 'day') {
      const isToday = currentDate.toDateString() === now.toDateString();
      const dayLabel = isToday
        ? `Hoy, ${currentDate.toLocaleDateString('es-MX', { day: 'numeric', month: 'short' })}`
        : currentDate.toLocaleDateString('es-MX', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
      return {
        startTimestamp: getStartOfDay(currentDate),
        endTimestamp: getEndOfDay(currentDate),
        periodLabel: dayLabel,
        isCurrentPeriod: isToday,
      };
    }

    if (periodType === 'week') {
      const startW = new Date(getStartOfWeek(currentDate));
      const endW = new Date(getEndOfWeek(currentDate));
      const isThisWeek = getStartOfWeek(now) === getStartOfWeek(currentDate);
      const label = `${startW.toLocaleDateString('es-MX', { day: 'numeric', month: 'short' })} - ${endW.toLocaleDateString('es-MX', { day: 'numeric', month: 'short', year: 'numeric' })}`;
      return {
        startTimestamp: startW.getTime(),
        endTimestamp: endW.getTime(),
        periodLabel: isThisWeek ? `Esta semana (${label})` : label,
        isCurrentPeriod: isThisWeek,
      };
    }

    if (periodType === 'month') {
      const isThisMonth =
        currentDate.getFullYear() === now.getFullYear() &&
        currentDate.getMonth() === now.getMonth();
      const monthLabel = currentDate.toLocaleDateString('es-MX', { month: 'long', year: 'numeric' });
      const capitalized = monthLabel.charAt(0).toUpperCase() + monthLabel.slice(1);
      return {
        startTimestamp: getStartOfMonth(currentDate),
        endTimestamp: getEndOfMonth(currentDate),
        periodLabel: isThisMonth ? `Este mes (${capitalized})` : capitalized,
        isCurrentPeriod: isThisMonth,
      };
    }

    if (periodType === 'year') {
      const isThisYear = currentDate.getFullYear() === now.getFullYear();
      const yearLabel = `${currentDate.getFullYear()}`;
      return {
        startTimestamp: getStartOfYear(currentDate),
        endTimestamp: getEndOfYear(currentDate),
        periodLabel: isThisYear ? `Este año (${yearLabel})` : yearLabel,
        isCurrentPeriod: isThisYear,
      };
    }

    return {
      startTimestamp: 0,
      endTimestamp: Infinity,
      periodLabel: '',
      isCurrentPeriod: true,
    };
  }, [periodType, currentDate]);

  const handlePrev = () => {
    const d = new Date(currentDate);
    if (periodType === 'day') {
      d.setDate(d.getDate() - 1);
    } else if (periodType === 'week') {
      d.setDate(d.getDate() - 7);
    } else if (periodType === 'month') {
      d.setMonth(d.getMonth() - 1);
    } else if (periodType === 'year') {
      d.setFullYear(d.getFullYear() - 1);
    }
    setCurrentDate(d);
  };

  const handleNext = () => {
    const d = new Date(currentDate);
    if (periodType === 'day') {
      d.setDate(d.getDate() + 1);
    } else if (periodType === 'week') {
      d.setDate(d.getDate() + 7);
    } else if (periodType === 'month') {
      d.setMonth(d.getMonth() + 1);
    } else if (periodType === 'year') {
      d.setFullYear(d.getFullYear() + 1);
    }
    setCurrentDate(d);
  };

  const handleResetToCurrent = () => {
    setCurrentDate(new Date());
  };

  // Filter sales by payment method, location, and date bounds
  const filteredSales = useMemo(() => {
    return sales
      .filter((sale) => {
        // Payment filter
        const matchesMethod =
          selectedMethod === 'all' || sale.paymentMethod === selectedMethod;

        // Location filter
        const matchesLocation =
          selectedLocation === 'all' ||
          sale.locationId === selectedLocation ||
          (!sale.locationId && selectedLocation === 'none');

        // Date range filter
        const matchesDate =
          sale.createdAt >= startTimestamp && sale.createdAt <= endTimestamp;

        return matchesMethod && matchesLocation && matchesDate;
      })
      .sort((a, b) => b.createdAt - a.createdAt);
  }, [sales, selectedMethod, selectedLocation, startTimestamp, endTimestamp]);

  // Overall financial summary
  const summary = useMemo(() => {
    let totalRevenue = 0;
    let totalDiscounts = 0;
    let activeCount = 0;
    let cancelledCount = 0;

    for (const s of filteredSales) {
      if (s.status === 'cancelled') {
        cancelledCount++;
      } else {
        activeCount++;
        totalRevenue += s.total;
        totalDiscounts += s.discountAmount;
      }
    }

    const avgTicket = activeCount > 0 ? totalRevenue / activeCount : 0;

    return { totalRevenue, totalDiscounts, activeCount, cancelledCount, count: filteredSales.length, avgTicket };
  }, [filteredSales]);

  // Aggregated units sold and revenue per product in filtered sales (considering promotions and discounts!)
  const productBreakdown = useMemo(() => {
    const map = new Map<
      string,
      {
        productId: string;
        productName: string;
        unitsSold: number;
        totalRevenue: number;
        imageUrl?: string;
        price: number;
      }
    >();

    let totalUnits = 0;

    for (const sale of filteredSales) {
      if (sale.status === 'cancelled') continue;

      // Calculate effective item revenue distributing automatic promos (like 3x100) and discounts
      const saleItemRevenues = calculateSaleItemRevenues(sale, productsMap, promotionsMap);

      // Aggregate units per product in this sale
      const saleItemUnits = new Map<string, { qty: number; name: string; price: number }>();
      for (const item of sale.items) {
        const qty = Number(item.quantity) || 1;
        totalUnits += qty;
        const current = saleItemUnits.get(item.productId);
        if (current) {
          current.qty += qty;
        } else {
          saleItemUnits.set(item.productId, {
            qty,
            name: item.productName,
            price: item.price,
          });
        }
      }

      // Add each product's effective revenue from this sale to the map
      saleItemUnits.forEach((info, productId) => {
        const effectiveRevenue = saleItemRevenues.get(productId) || 0;
        const existing = map.get(productId);
        if (existing) {
          existing.unitsSold += info.qty;
          existing.totalRevenue += effectiveRevenue;
        } else {
          const prod = productsMap.get(productId);
          map.set(productId, {
            productId,
            productName: info.name || prod?.name || 'Producto',
            unitsSold: info.qty,
            totalRevenue: effectiveRevenue,
            imageUrl: prod?.imageUrl,
            price: info.price,
          });
        }
      });
    }

    const list = Array.from(map.values()).sort((a, b) => {
      if (b.unitsSold !== a.unitsSold) {
        return b.unitsSold - a.unitsSold; // Most units sold first
      }
      return b.totalRevenue - a.totalRevenue;
    });

    return { list, totalUnits };
  }, [filteredSales, productsMap, promotionsMap]);

  // Group tickets by date string
  const groupedSales = useMemo(() => {
    const groups: { dateLabel: string; sales: Sale[] }[] = [];
    const dateMap = new Map<string, Sale[]>();

    for (const sale of filteredSales) {
      const d = new Date(sale.createdAt);
      const isToday = d.toDateString() === new Date().toDateString();
      const dateLabel = isToday
        ? `Hoy (${d.toLocaleDateString('es-MX', { day: 'numeric', month: 'short' })})`
        : d.toLocaleDateString('es-MX', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });

      if (!dateMap.has(dateLabel)) {
        dateMap.set(dateLabel, []);
      }
      dateMap.get(dateLabel)!.push(sale);
    }

    dateMap.forEach((salesList, dateLabel) => {
      groups.push({ dateLabel, sales: salesList });
    });

    return groups;
  }, [filteredSales]);

  return (
    <div className="flex flex-col h-full pb-[calc(7rem+env(safe-area-inset-bottom,0px))] max-w-7xl mx-auto w-full px-3 py-3 space-y-3">
      {/* Top Banner Stats (4 items, responsive 2x2 on mobile, 4 in a row on desktop) */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        <div className="p-3 bg-slate-850 border border-slate-800 rounded-2xl">
          <span className="text-[10px] text-slate-400 font-semibold block uppercase">
            Ingresos Totales
          </span>
          <span className="text-lg sm:text-xl font-bold text-emerald-400 tabular-nums">
            ${summary.totalRevenue.toLocaleString('es-MX', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}
          </span>
        </div>

        <div className="p-3 bg-slate-850 border border-slate-800 rounded-2xl">
          <span className="text-[10px] text-kuvo-cream font-semibold block uppercase">
            Piezas Vendidas
          </span>
          <span className="text-lg sm:text-xl font-bold text-kuvo-cream tabular-nums">
            {productBreakdown.totalUnits} {productBreakdown.totalUnits === 1 ? 'ud' : 'uds'}
          </span>
        </div>

        <div className="p-3 bg-slate-850 border border-slate-800 rounded-2xl">
          <span className="text-[10px] text-slate-400 font-semibold block uppercase">
            Tickets Emitidos
          </span>
          <div className="flex items-baseline gap-1.5">
            <span className="text-lg sm:text-xl font-bold text-white tabular-nums">
              {summary.activeCount}
            </span>
            {summary.cancelledCount > 0 && (
              <span className="text-[10px] font-semibold text-rose-400">
                ({summary.cancelledCount} canc.)
              </span>
            )}
          </div>
        </div>

        <div className="p-3 bg-slate-850 border border-slate-800 rounded-2xl">
          <span className="text-[10px] text-cyan-400 font-semibold block uppercase">
            Ticket Promedio
          </span>
          <span className="text-lg sm:text-xl font-bold text-cyan-400 tabular-nums">
            ${summary.avgTicket.toFixed(0)}
          </span>
        </div>
      </div>

      {/* Period Selection & Date Navigator */}
      <div className="bg-slate-850 border border-slate-800 rounded-3xl p-3 sm:p-4 space-y-3 shadow-xs overflow-hidden">
        {/* 1. Period Pills: Día, Semana, Mes, Año, Todo */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5">
          {(
            [
              { id: 'day', label: 'Día' },
              { id: 'week', label: 'Semana' },
              { id: 'month', label: 'Mes' },
              { id: 'year', label: 'Año' },
              { id: 'all', label: 'Todo' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              onClick={() => setPeriodType(tab.id)}
              className={`flex-1 sm:flex-initial px-3 py-1.5 rounded-xl text-xs whitespace-nowrap transition-all font-bold select-none text-center active:scale-95 ${
                periodType === tab.id
                  ? 'bg-kuvo-cream text-kuvo-blue shadow-sm'
                  : 'bg-slate-800 text-slate-400 hover:text-slate-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* 2. Date Stepper Bar: [<]  Period Label  [>] */}
        {periodType !== 'all' && (
          <div className="flex items-center justify-between py-2 px-1 border-t border-slate-800">
            <button
              onClick={handlePrev}
              className="p-2 rounded-xl bg-slate-800 hover:bg-slate-750 text-slate-300 hover:text-white transition-colors active:scale-95 flex items-center justify-center shrink-0"
              title="Anterior"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>

            <div className="flex items-center gap-2 text-center min-w-0 px-2">
              <span className="font-bold text-xs sm:text-sm text-white capitalize flex items-center gap-1.5 truncate">
                <Calendar className="w-3.5 h-3.5 text-kuvo-cream shrink-0" />
                <span className="truncate">{periodLabel}</span>
              </span>
              {!isCurrentPeriod && (
                <button
                  onClick={handleResetToCurrent}
                  className="text-[10px] text-kuvo-cream bg-kuvo-blue/50 border border-kuvo-cream/30 hover:bg-kuvo-blue px-2 py-0.5 rounded-md font-bold transition-all active:scale-95 shrink-0 whitespace-nowrap"
                >
                  Volver a hoy
                </button>
              )}
            </div>

            <button
              onClick={handleNext}
              className="p-2 rounded-xl bg-slate-800 hover:bg-slate-750 text-slate-300 hover:text-white transition-colors active:scale-95 flex items-center justify-center shrink-0"
              title="Siguiente"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* 3. Location and Payment Filter dropdowns (2 equal columns, perfectly contained) */}
        <div className="grid grid-cols-2 gap-2 w-full pt-1 border-t border-slate-800">
          {/* Location filter dropdown */}
          <div className="min-w-0">
            <select
              value={selectedLocation}
              onChange={(e) => setSelectedLocation(e.target.value)}
              className="w-full bg-slate-800 border border-slate-750 text-slate-300 text-xs rounded-xl px-2.5 py-2 focus:outline-none focus:border-kuvo-cream truncate"
            >
              <option value="all">📍 Lugar de venta</option>
              {locations.map((loc) => (
                <option key={loc.id} value={loc.id}>
                  📍 {loc.name}
                </option>
              ))}
            </select>
          </div>

          {/* Payment filter dropdown */}
          <div className="min-w-0">
            <select
              value={selectedMethod}
              onChange={(e) => setSelectedMethod(e.target.value)}
              className="w-full bg-slate-800 border border-slate-750 text-slate-300 text-xs rounded-xl px-2.5 py-2 focus:outline-none focus:border-kuvo-cream truncate"
            >
              <option value="all">💳 Método de pago</option>
              <option value="cash">Efectivo</option>
              <option value="transfer">Transferencia</option>
              <option value="card">Tarjeta</option>
            </select>
          </div>
        </div>
      </div>

      {/* View Switcher: Tickets vs Por Producto */}
      <div className="flex p-1 bg-slate-850 border border-slate-800 rounded-2xl gap-1 shadow-xs">
        <button
          type="button"
          onClick={() => setViewMode('tickets')}
          className={`flex-1 py-2 px-3 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2 select-none active:scale-95 cursor-pointer ${
            viewMode === 'tickets'
              ? 'bg-kuvo-cream text-kuvo-blue shadow-sm font-black'
              : 'text-slate-400 hover:text-white hover:bg-slate-800'
          }`}
        >
          <ReceiptText className="w-3.5 h-3.5" />
          <span>Tickets ({summary.activeCount})</span>
        </button>

        <button
          type="button"
          onClick={() => setViewMode('products')}
          className={`flex-1 py-2 px-3 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2 select-none active:scale-95 cursor-pointer ${
            viewMode === 'products'
              ? 'bg-kuvo-cream text-kuvo-blue shadow-sm font-black'
              : 'text-slate-400 hover:text-white hover:bg-slate-800'
          }`}
        >
          <Package className="w-3.5 h-3.5" />
          <span>Por Producto ({productBreakdown.totalUnits} uds)</span>
        </button>
      </div>

      {viewMode === 'products' ? (
        /* Breakdown by Product View */
        <div className="space-y-3">
          {productBreakdown.list.length === 0 ? (
            <div className="text-center py-12 text-slate-500 text-xs bg-slate-850/40 rounded-2xl border border-slate-800">
              No se registraron productos vendidos con los filtros seleccionados.
            </div>
          ) : (
            <div className="space-y-2">
              <div className="flex items-center justify-between px-1 text-xs text-slate-400 font-semibold">
                <span>{productBreakdown.list.length} {productBreakdown.list.length === 1 ? 'producto vendido' : 'productos vendidos'}</span>
                <span>{productBreakdown.totalUnits} {productBreakdown.totalUnits === 1 ? 'pieza en total' : 'piezas en total'}</span>
              </div>

              {productBreakdown.list.map((item, index) => {
                const maxUnits = productBreakdown.list[0]?.unitsSold || 1;
                const percentage = Math.max(8, Math.round((item.unitsSold / maxUnits) * 100));

                return (
                  <div
                    key={item.productId}
                    className="p-3 bg-slate-850 border border-slate-800 rounded-2xl flex items-center justify-between gap-3 shadow-sm hover:border-slate-750 transition-all"
                  >
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      {/* Ranking badge */}
                      <span className="w-5 text-center text-xs font-black text-slate-500 shrink-0">
                        #{index + 1}
                      </span>

                      {/* Thumbnail or placeholder */}
                      {item.imageUrl ? (
                        <img
                          src={item.imageUrl}
                          alt={item.productName}
                          className="w-11 h-11 aspect-square rounded-xl object-cover bg-slate-900 border border-slate-750 shrink-0 shadow-sm"
                          loading="lazy"
                        />
                      ) : (
                        <div className="w-11 h-11 aspect-square rounded-xl flex items-center justify-center text-xs font-black bg-slate-800 text-kuvo-cream border border-slate-750 shrink-0">
                          {item.productName.charAt(0).toUpperCase()}
                        </div>
                      )}

                      {/* Info & Progress bar */}
                      <div className="min-w-0 flex-1">
                        <h4 className="font-bold text-sm text-white truncate">
                          {item.productName}
                        </h4>

                        <div className="flex items-center gap-2 mt-1">
                          <div className="w-full max-w-[120px] bg-slate-800 rounded-full h-1.5 overflow-hidden">
                            <div
                              className="bg-kuvo-cream h-full rounded-full transition-all duration-300"
                              style={{ width: `${percentage}%` }}
                            />
                          </div>
                          <span className="text-[10px] text-slate-400 font-medium whitespace-nowrap">
                            ${(item.totalRevenue / (item.unitsSold || 1)).toFixed(0)} c/u prom.
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Right: Units & Revenue */}
                    <div className="text-right shrink-0">
                      <div className="inline-flex items-center px-2 py-0.5 rounded-lg bg-kuvo-blue border border-kuvo-cream/25 text-kuvo-cream font-black text-xs shadow-xs">
                        {item.unitsSold} {item.unitsSold === 1 ? 'pieza' : 'piezas'}
                      </div>
                      <span className="block text-xs font-bold text-emerald-400 mt-1 tabular-nums">
                        ${item.totalRevenue.toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        /* Grouped Sales List by Day */
        <div className="space-y-4">
          {/* Quick Top Sellers Teaser when in Tickets mode */}
          {productBreakdown.list.length > 0 && (
            <div className="p-2.5 bg-slate-850/80 border border-slate-800 rounded-2xl flex items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-1.5 min-w-0 text-slate-300 truncate">
                <Flame className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                <span className="font-bold text-white shrink-0">Más vendidos:</span>
                <span className="text-slate-400 truncate">
                  {productBreakdown.list.slice(0, 3).map((p) => `${p.productName} (${p.unitsSold})`).join(', ')}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setViewMode('products')}
                className="text-[11px] font-bold text-kuvo-cream hover:underline shrink-0 ml-1 cursor-pointer whitespace-nowrap"
              >
                Ver todos ({productBreakdown.list.length}) →
              </button>
            </div>
          )}
        {groupedSales.length === 0 ? (
          <div className="text-center py-12 text-slate-500 text-xs">
            No se encontraron tickets con los filtros seleccionados.
          </div>
        ) : (
          groupedSales.map((group) => {
            const groupTotal = group.sales.reduce(
              (sum, s) => sum + (s.status === 'cancelled' ? 0 : s.total),
              0
            );

            return (
              <div key={group.dateLabel} className="space-y-2">
                {/* Date header badge */}
                <div className="flex items-center justify-between px-1 text-xs">
                  <span className="font-bold text-slate-300 capitalize flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5 text-emerald-400" />
                    {group.dateLabel}
                  </span>
                  <span className="text-slate-400 font-semibold">
                    {group.sales.length} {group.sales.length === 1 ? 'ticket' : 'tickets'} • ${groupTotal.toLocaleString('es-MX', { minimumFractionDigits: 2 })}
                  </span>
                </div>

                {/* Sales Cards */}
                <div className="space-y-2">
                  {group.sales.map((sale) => {
                    const isCancelled = sale.status === 'cancelled';
                    const methodInfo = paymentDetails[sale.paymentMethod] || paymentDetails.cash;
                    const MethodIcon = methodInfo.icon;
                    const formattedTime = new Date(sale.createdAt).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    });

                    return (
                      <button
                        key={sale.id}
                        onClick={() => setSelectedSale(sale)}
                        className={`w-full text-left p-3.5 border rounded-2xl flex items-center justify-between gap-3 shadow-sm transition-all active:scale-[0.99] group ${
                          isCancelled
                            ? 'bg-slate-900/60 border-rose-950/40 opacity-75 hover:opacity-100'
                            : 'bg-slate-850 hover:bg-slate-800 border-slate-800'
                        }`}
                      >
                        <div className="flex items-start gap-3">
                          <div
                            className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${
                              isCancelled
                                ? 'bg-rose-950/30 border-rose-900/50 text-rose-400'
                                : 'bg-slate-800 border-slate-750 text-emerald-400'
                            }`}
                          >
                            {isCancelled ? (
                              <Ban className="w-5 h-5" />
                            ) : (
                              <ReceiptText className="w-5 h-5" />
                            )}
                          </div>

                          <div>
                            <div className="flex items-center gap-2">
                              <span
                                className={`font-bold text-sm ${
                                  isCancelled ? 'text-slate-400 line-through' : 'text-white'
                                }`}
                              >
                                {sale.folio}
                              </span>
                              <span className="text-[11px] text-slate-400">{formattedTime}</span>
                              {isCancelled && (
                                <span className="px-1.5 py-0.2 text-[9px] font-black uppercase tracking-wider rounded-md bg-rose-500/15 text-rose-400 border border-rose-500/30">
                                  Cancelada
                                </span>
                              )}
                            </div>

                            <div className="flex flex-wrap items-center gap-2 mt-1 text-xs">
                              {/* Location tag */}
                              {sale.locationName && (
                                <span className="text-emerald-400 font-semibold text-[11px] flex items-center gap-0.5 bg-emerald-500/10 px-1.5 py-0.5 rounded">
                                  <MapPin className="w-2.5 h-2.5" />
                                  <span>{sale.locationName}</span>
                                </span>
                              )}

                              {/* Device name */}
                              <span className="text-slate-400 flex items-center gap-1 text-[11px]">
                                <Smartphone className="w-2.5 h-2.5 text-slate-500" />
                                <span>{sale.deviceName}</span>
                              </span>

                              {/* Payment tag */}
                              <span
                                className={`text-[10px] font-semibold flex items-center gap-0.5 ${methodInfo.color}`}
                              >
                                <MethodIcon className="w-2.5 h-2.5" />
                                <span>{methodInfo.label}</span>
                              </span>
                            </div>

                            {/* Summary of items */}
                            <p className="text-[11px] text-slate-500 line-clamp-1 mt-1">
                              {sale.items.map((i) => `${i.quantity}x ${i.productName}`).join(', ')}
                            </p>
                          </div>
                        </div>

                        {/* Right: Amount & Arrow */}
                        <div className="flex items-center gap-2">
                          <div className="text-right">
                            {isCancelled ? (
                              <>
                                <span className="line-through text-xs font-semibold text-slate-500 tabular-nums block">
                                  ${sale.total.toFixed(2)}
                                </span>
                                <span className="font-bold text-xs text-rose-400 tabular-nums block">
                                  $0.00
                                </span>
                              </>
                            ) : (
                              <>
                                <span className="font-black text-base text-emerald-400 tabular-nums block">
                                  ${sale.total.toFixed(2)}
                                </span>
                                {sale.discountAmount > 0 && (
                                  <span className="text-[10px] text-rose-400 block">
                                    -${sale.discountAmount.toFixed(2)}
                                  </span>
                                )}
                              </>
                            )}
                          </div>
                          <ChevronRight className="w-4 h-4 text-slate-500 group-hover:text-slate-300 transition-colors" />
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })
        )}
      </div>
      )}

      {/* Receipt Modal to View / Re-share / Cancel */}
      <ReceiptModal
        isOpen={!!selectedSale}
        sale={sales.find((s) => s.id === selectedSale?.id) || selectedSale}
        onClose={() => setSelectedSale(null)}
        onNewSale={onNavigateToPos ? () => { setSelectedSale(null); onNavigateToPos(); } : undefined}
      />
    </div>
  );
};
