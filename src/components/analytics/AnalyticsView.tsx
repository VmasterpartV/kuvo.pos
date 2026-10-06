import React, { useState, useMemo } from 'react';
import { usePOS } from '../../context/POSContext';
import { calculateSaleItemRevenues } from '../../utils/salesCalculations';
import {
  ArrowLeft,
  MapPin,
  TrendingUp,
  Flame,
  Clock,
  Package,
  AlertTriangle,
} from 'lucide-react';

interface AnalyticsViewProps {
  onBack: () => void;
}

type PeriodType = 'today' | '7days' | 'month' | 'all';
type ProductionFilterType = 'all' | 'urgent' | 'warning' | 'healthy' | 'stale';
type TopSortType = 'units' | 'revenue';

export const AnalyticsView: React.FC<AnalyticsViewProps> = ({ onBack }) => {
  const {
    sales,
    products,
    locations,
    promotions,
    isAdmin,
    isSuperAdmin,
  } = usePOS();

  const [period, setPeriod] = useState<PeriodType>('7days');
  const [selectedLocationId, setSelectedLocationId] = useState<string>('all');
  const [productionFilter, setProductionFilter] = useState<ProductionFilterType>('all');
  const [topSort, setTopSort] = useState<TopSortType>('units');

  // Verify access permissions
  if (!isAdmin && !isSuperAdmin) {
    return (
      <div className="flex flex-col items-center justify-center p-8 text-center space-y-4 max-w-md mx-auto min-h-[60vh]">
        <div className="w-14 h-14 rounded-3xl bg-rose-500/10 border border-rose-500/30 flex items-center justify-center text-rose-400">
          <AlertTriangle className="w-7 h-7" />
        </div>
        <h2 className="text-xl font-bold text-white">Acceso Restringido</h2>
        <p className="text-sm text-slate-400">
          Esta sección de métricas y analíticas avanzadas solo está disponible para administradores.
        </p>
        <button
          onClick={onBack}
          className="px-4 py-2.5 bg-slate-800 hover:bg-slate-750 text-white rounded-xl text-xs font-bold"
        >
          Volver a Ajustes
        </button>
      </div>
    );
  }

  // 1. Time Bounds Calculation
  const { startTimestamp, endTimestamp, periodDays } = useMemo(() => {
    const now = new Date();
    const end = now.getTime();

    if (period === 'today') {
      const start = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0).getTime();
      return { startTimestamp: start, endTimestamp: end, periodDays: 1 };
    }

    if (period === '7days') {
      const start = end - 7 * 24 * 60 * 60 * 1000;
      return { startTimestamp: start, endTimestamp: end, periodDays: 7 };
    }

    if (period === 'month') {
      const start = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0).getTime();
      const daysElapsed = Math.max(1, Math.ceil((end - start) / (24 * 60 * 60 * 1000)));
      return { startTimestamp: start, endTimestamp: end, periodDays: daysElapsed };
    }

    // 'all': from earliest sale or default 30 days
    const activeSales = sales.filter((s) => !s.cancelledAt && s.status !== 'cancelled');
    if (activeSales.length > 0) {
      const earliest = Math.min(...activeSales.map((s) => s.createdAt));
      const daysElapsed = Math.max(1, Math.ceil((end - earliest) / (24 * 60 * 60 * 1000)));
      return { startTimestamp: earliest, endTimestamp: end, periodDays: daysElapsed };
    }

    return { startTimestamp: 0, endTimestamp: end, periodDays: 30 };
  }, [period, sales]);

  // 2. Filter Active Sales by Time & Location
  const filteredSales = useMemo(() => {
    return sales.filter((sale) => {
      if (sale.cancelledAt || sale.status === 'cancelled') return false;
      if (sale.createdAt < startTimestamp || sale.createdAt > endTimestamp) return false;
      if (selectedLocationId !== 'all') {
        if (selectedLocationId === 'none') {
          if (sale.locationId) return false;
        } else {
          if (sale.locationId !== selectedLocationId) return false;
        }
      }
      return true;
    });
  }, [sales, startTimestamp, endTimestamp, selectedLocationId]);

  // 3. Quick KPI Summary
  const summary = useMemo(() => {
    const totalRevenue = filteredSales.reduce((acc, s) => acc + (s.total || 0), 0);
    const ticketsCount = filteredSales.length;
    const avgTicket = ticketsCount > 0 ? totalRevenue / ticketsCount : 0;
    return { totalRevenue, ticketsCount, avgTicket };
  }, [filteredSales]);

  // Fast lookup maps for products and promotions
  const productsMap = useMemo(() => {
    const map = new Map<string, typeof products[0]>();
    for (const p of products) {
      map.set(p.id, p);
    }
    return map;
  }, [products]);

  const promotionsMap = useMemo(() => {
    const map = new Map<string, typeof promotions[0]>();
    for (const p of promotions) {
      map.set(p.id, p);
    }
    return map;
  }, [promotions]);

  // 4. Per-Product Aggregations in Period
  const productSalesStats = useMemo(() => {
    const stats: Record<
      string,
      { unitsSold: number; revenue: number; product: typeof products[0] }
    > = {};

    // Initialize all existing products
    for (const prod of products) {
      stats[prod.id] = { unitsSold: 0, revenue: 0, product: prod };
    }

    // Accumulate from filtered sales
    for (const sale of filteredSales) {
      const saleItemRevenues = calculateSaleItemRevenues(sale, productsMap, promotionsMap);

      for (const item of sale.items) {
        if (!stats[item.productId]) {
          // If deleted product, create placeholder
          stats[item.productId] = {
            unitsSold: 0,
            revenue: 0,
            product: {
              id: item.productId,
              name: item.productName || 'Producto',
              price: item.price,
              cost: 0,
              stock: 0,
              trackStock: false,
              createdAt: sale.createdAt,
              updatedAt: sale.createdAt,
            },
          };
        }
        stats[item.productId].unitsSold += item.quantity;
      }

      // Add effective promotional revenue generated in this sale
      saleItemRevenues.forEach((rev, productId) => {
        if (stats[productId]) {
          stats[productId].revenue += rev;
        }
      });
    }

    return stats;
  }, [products, filteredSales, productsMap, promotionsMap]);

  // 5. Stock Burn Rate & Production Guidance
  const productionGuidance = useMemo(() => {
    const list = products
      .filter((p) => p.trackStock)
      .map((product) => {
        const itemStats = productSalesStats[product.id] || { unitsSold: 0, revenue: 0 };
        const unitsSold = itemStats.unitsSold;
        const currentStock = product.stock || 0;

        // Daily sales velocity
        const dailyVelocity = unitsSold / periodDays;

        // Days remaining
        let daysRemaining = Infinity;
        if (dailyVelocity > 0) {
          daysRemaining = currentStock / dailyVelocity;
        }

        // Urgency Classification
        let status: 'urgent' | 'warning' | 'healthy' | 'stale' = 'healthy';
        let statusLabel = 'Stock Saludable';
        let statusColor = 'text-emerald-400 bg-emerald-500/15 border-emerald-500/30';

        if (currentStock === 0 && unitsSold > 0) {
          status = 'urgent';
          statusLabel = '¡Agotado! Demanda activa';
          statusColor = 'text-rose-400 bg-rose-500/20 border-rose-500/40 animate-pulse';
        } else if (daysRemaining <= 2 && dailyVelocity > 0) {
          status = 'urgent';
          statusLabel = `Se agota en ~${daysRemaining < 1 ? '<1 día' : `${daysRemaining.toFixed(1)} días`}`;
          statusColor = 'text-rose-400 bg-rose-500/15 border-rose-500/30';
        } else if (daysRemaining <= 5 && dailyVelocity > 0) {
          status = 'warning';
          statusLabel = `Alerta: ~${daysRemaining.toFixed(1)} días`;
          statusColor = 'text-amber-400 bg-amber-500/15 border-amber-500/30';
        } else if (unitsSold === 0) {
          status = 'stale';
          statusLabel = 'Sin ventas en periodo';
          statusColor = 'text-slate-400 bg-slate-800 border-slate-700';
        } else {
          status = 'healthy';
          statusLabel = `Suficiente (~${daysRemaining > 90 ? '>3 meses' : `${Math.round(daysRemaining)} días`})`;
          statusColor = 'text-emerald-400 bg-emerald-500/15 border-emerald-500/30';
        }

        return {
          product,
          currentStock,
          unitsSold,
          dailyVelocity,
          daysRemaining,
          status,
          statusLabel,
          statusColor,
        };
      });

    // Sort order:
    // 1. urgent (lowest days remaining first, 0 stock with demand first)
    // 2. warning
    // 3. healthy
    // 4. stale
    const statusPriority = { urgent: 0, warning: 1, healthy: 2, stale: 3 };

    return list.sort((a, b) => {
      if (statusPriority[a.status] !== statusPriority[b.status]) {
        return statusPriority[a.status] - statusPriority[b.status];
      }
      return a.daysRemaining - b.daysRemaining;
    });
  }, [products, productSalesStats, periodDays]);

  // Filtered Production Guidance
  const filteredProduction = useMemo(() => {
    if (productionFilter === 'all') return productionGuidance;
    return productionGuidance.filter((item) => item.status === productionFilter);
  }, [productionGuidance, productionFilter]);

  // Production Counts
  const productionCounts = useMemo(() => {
    return {
      urgent: productionGuidance.filter((i) => i.status === 'urgent').length,
      warning: productionGuidance.filter((i) => i.status === 'warning').length,
      healthy: productionGuidance.filter((i) => i.status === 'healthy').length,
      stale: productionGuidance.filter((i) => i.status === 'stale').length,
    };
  }, [productionGuidance]);

  // 6. Location Performance Breakdown
  const locationBreakdown = useMemo(() => {
    const locMap: Record<
      string,
      {
        id: string;
        name: string;
        revenue: number;
        tickets: number;
        productUnits: Record<string, { name: string; units: number }>;
      }
    > = {};

    // Group sales by location
    for (const sale of filteredSales) {
      const locId = sale.locationId || 'none';
      const locName = sale.locationName || (locId === 'none' ? 'Sin Ubicación Asignada' : 'Ubicación');

      if (!locMap[locId]) {
        locMap[locId] = {
          id: locId,
          name: locName,
          revenue: 0,
          tickets: 0,
          productUnits: {},
        };
      }

      locMap[locId].revenue += sale.total;
      locMap[locId].tickets += 1;

      for (const item of sale.items) {
        if (!locMap[locId].productUnits[item.productId]) {
          locMap[locId].productUnits[item.productId] = { name: item.productName, units: 0 };
        }
        locMap[locId].productUnits[item.productId].units += item.quantity;
      }
    }

    const list = Object.values(locMap).map((loc) => {
      // Find top product for this location
      let topProdName = 'Ninguno';
      let topProdUnits = 0;
      for (const prod of Object.values(loc.productUnits)) {
        if (prod.units > topProdUnits) {
          topProdUnits = prod.units;
          topProdName = prod.name;
        }
      }

      const percentOfTotal =
        summary.totalRevenue > 0 ? (loc.revenue / summary.totalRevenue) * 100 : 0;

      return {
        ...loc,
        topProdName,
        topProdUnits,
        percentOfTotal,
      };
    });

    return list.sort((a, b) => b.revenue - a.revenue);
  }, [filteredSales, summary.totalRevenue]);

  // 7. Peak Sales Hours
  const hourlyData = useMemo(() => {
    const hourMap: Record<number, { revenue: number; tickets: number }> = {};
    for (let h = 0; h < 24; h++) {
      hourMap[h] = { revenue: 0, tickets: 0 };
    }

    for (const sale of filteredSales) {
      const date = new Date(sale.createdAt);
      const h = date.getHours();
      hourMap[h].revenue += sale.total;
      hourMap[h].tickets += 1;
    }

    // Find peak hour
    let peakHour = -1;
    let maxRevenue = 0;
    for (let h = 0; h < 24; h++) {
      if (hourMap[h].revenue > maxRevenue) {
        maxRevenue = hourMap[h].revenue;
        peakHour = h;
      }
    }

    // Only hours that had sales
    const hoursWithSales = Object.entries(hourMap)
      .map(([h, val]) => ({
        hour: parseInt(h, 10),
        ...val,
      }))
      .filter((h) => h.tickets > 0);

    return {
      hoursWithSales,
      peakHour,
      maxRevenue,
    };
  }, [filteredSales]);

  // 8. Top Sold Products
  const topProducts = useMemo(() => {
    const list = Object.values(productSalesStats).filter((p) => p.unitsSold > 0);

    if (topSort === 'units') {
      list.sort((a, b) => b.unitsSold - a.unitsSold);
    } else {
      list.sort((a, b) => b.revenue - a.revenue);
    }

    const maxVal =
      list.length > 0
        ? topSort === 'units'
          ? list[0].unitsSold
          : list[0].revenue
        : 1;

    return { list: list.slice(0, 10), maxVal };
  }, [productSalesStats, topSort]);

  const formatHour = (h: number) => {
    const suffix = h >= 12 ? 'PM' : 'AM';
    const displayHour = h % 12 === 0 ? 12 : h % 12;
    return `${displayHour}:00 ${suffix}`;
  };

  return (
    <div className="flex flex-col h-full pb-[calc(7.5rem+env(safe-area-inset-bottom,0px))] max-w-4xl mx-auto w-full px-3 sm:px-4 py-3 space-y-4">
      {/* Top Header */}
      <div className="flex items-center justify-between gap-3 pt-1 border-b border-slate-800 pb-3">
        <div className="flex items-center gap-2.5">
          <button
            onClick={onBack}
            className="p-2 -ml-1 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
            title="Volver a Ajustes"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="font-black text-xl text-white tracking-wide">
                Métricas del Negocio
              </h2>
              <span className="text-[10px] font-black text-kuvo-cream bg-kuvo-blue border border-kuvo-cream/30 px-2 py-0.5 rounded-full uppercase tracking-wider">
                Admin
              </span>
            </div>
            <p className="text-xs text-slate-400">
              Analíticas de producción, ventas por lugar y horas pico
            </p>
          </div>
        </div>
      </div>

      {/* Filter Bar: Period & Location */}
      <div className="bg-slate-850 border border-slate-800 rounded-3xl p-3 sm:p-4 space-y-3 shadow-sm">
        {/* Period Selector */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 no-scrollbar">
          {(
            [
              { id: 'today', label: 'Hoy' },
              { id: '7days', label: 'Últimos 7 días' },
              { id: 'month', label: 'Este Mes' },
              { id: 'all', label: 'Histórico' },
            ] as const
          ).map((p) => {
            const isActive = period === p.id;
            return (
              <button
                key={p.id}
                onClick={() => setPeriod(p.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all active:scale-95 ${
                  isActive
                    ? 'bg-kuvo-cream text-kuvo-blue shadow-md shadow-kuvo-cream/15'
                    : 'bg-slate-800 text-slate-400 hover:text-slate-200 border border-slate-750'
                }`}
              >
                {p.label}
              </button>
            );
          })}
        </div>

        {/* Location Selector */}
        <div className="flex items-center gap-2 pt-1 border-t border-slate-800">
          <MapPin className="w-4 h-4 text-kuvo-cream shrink-0" />
          <span className="text-xs font-semibold text-slate-400 shrink-0">Filtrar por:</span>
          <select
            value={selectedLocationId}
            onChange={(e) => setSelectedLocationId(e.target.value)}
            className="flex-1 bg-slate-800 border border-slate-700 text-white text-xs font-medium rounded-xl px-3 py-1.5 focus:outline-none focus:border-emerald-500 cursor-pointer"
          >
            <option value="all">Todas las ubicaciones (Global)</option>
            {locations.map((loc) => (
              <option key={loc.id} value={loc.id}>
                📍 {loc.name}
              </option>
            ))}
            <option value="none">Sin ubicación asignada</option>
          </select>
        </div>
      </div>

      {/* KPI Overview Cards */}
      <div className="grid grid-cols-3 gap-2">
        <div className="p-3 bg-slate-850 border border-slate-800 rounded-2xl">
          <span className="text-[10px] text-slate-400 font-semibold block uppercase">
            Ingresos
          </span>
          <span className="text-base sm:text-xl font-black text-emerald-400 tabular-nums">
            ${summary.totalRevenue.toLocaleString('es-MX', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}
          </span>
        </div>

        <div className="p-3 bg-slate-850 border border-slate-800 rounded-2xl">
          <span className="text-[10px] text-slate-400 font-semibold block uppercase">
            Tickets
          </span>
          <span className="text-base sm:text-xl font-black text-white tabular-nums">
            {summary.ticketsCount}
          </span>
        </div>

        <div className="p-3 bg-slate-850 border border-slate-800 rounded-2xl">
          <span className="text-[10px] text-slate-400 font-semibold block uppercase">
            Ticket Prom.
          </span>
          <span className="text-base sm:text-xl font-black text-kuvo-cream tabular-nums">
            ${summary.avgTicket.toLocaleString('es-MX', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}
          </span>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* 1. SECCIÓN: PROYECCIÓN DE AGOTAMIENTO & GUÍA DE PRODUCCIÓN */}
      {/* ========================================================================= */}
      <div className="bg-slate-850 border border-slate-800 rounded-3xl p-4 sm:p-5 space-y-3.5 shadow-sm">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-2xl bg-amber-500/15 border border-amber-500/25 flex items-center justify-center text-amber-400">
              <Flame className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-base text-white">
                Proyección de Agotamiento & Producción
              </h3>
              <p className="text-[11px] text-slate-400">
                Calculado con tu ritmo de venta de los últimos {periodDays} {periodDays === 1 ? 'día' : 'días'}
              </p>
            </div>
          </div>
        </div>

        {/* Status Filter Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar text-xs">
          <button
            onClick={() => setProductionFilter('all')}
            className={`px-2.5 py-1 rounded-xl font-bold whitespace-nowrap border transition-all ${
              productionFilter === 'all'
                ? 'bg-slate-700 text-white border-slate-600'
                : 'bg-slate-800 text-slate-400 border-slate-750 hover:text-white'
            }`}
          >
            Todos ({productionGuidance.length})
          </button>
          <button
            onClick={() => setProductionFilter('urgent')}
            className={`px-2.5 py-1 rounded-xl font-bold whitespace-nowrap border transition-all flex items-center gap-1 ${
              productionFilter === 'urgent'
                ? 'bg-rose-500/20 text-rose-300 border-rose-500/40'
                : 'bg-slate-800 text-rose-400 border-slate-750 hover:bg-rose-500/10'
            }`}
          >
            🔴 Producir Urgente ({productionCounts.urgent})
          </button>
          <button
            onClick={() => setProductionFilter('warning')}
            className={`px-2.5 py-1 rounded-xl font-bold whitespace-nowrap border transition-all flex items-center gap-1 ${
              productionFilter === 'warning'
                ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                : 'bg-slate-800 text-amber-400 border-slate-750 hover:bg-amber-500/10'
            }`}
          >
            🟡 Alerta ({productionCounts.warning})
          </button>
          <button
            onClick={() => setProductionFilter('healthy')}
            className={`px-2.5 py-1 rounded-xl font-bold whitespace-nowrap border transition-all flex items-center gap-1 ${
              productionFilter === 'healthy'
                ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                : 'bg-slate-800 text-emerald-400 border-slate-750 hover:bg-emerald-500/10'
            }`}
          >
            🟢 Stock Seguro ({productionCounts.healthy})
          </button>
          <button
            onClick={() => setProductionFilter('stale')}
            className={`px-2.5 py-1 rounded-xl font-bold whitespace-nowrap border transition-all ${
              productionFilter === 'stale'
                ? 'bg-slate-700 text-slate-300 border-slate-600'
                : 'bg-slate-800 text-slate-500 border-slate-750'
            }`}
          >
            ⚪ Sin Ventas ({productionCounts.stale})
          </button>
        </div>

        {/* Product Production List */}
        {filteredProduction.length === 0 ? (
          <div className="p-6 text-center text-slate-500 text-xs">
            No hay productos en esta categoría de stock.
          </div>
        ) : (
          <div className="space-y-2">
            {filteredProduction.map((item) => (
              <div
                key={item.product.id}
                className="p-3 bg-slate-900 border border-slate-800 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
              >
                <div className="flex items-center gap-3">
                  {item.product.imageUrl ? (
                    <img
                      src={item.product.imageUrl}
                      alt={item.product.name}
                      className="w-11 h-11 rounded-xl object-cover border border-slate-800 shrink-0"
                    />
                  ) : (
                    <div className="w-11 h-11 rounded-xl bg-slate-800 border border-slate-750 flex items-center justify-center text-slate-500 shrink-0">
                      <Package className="w-5 h-5" />
                    </div>
                  )}
                  <div>
                    <h4 className="font-bold text-sm text-white">
                      {item.product.name}
                    </h4>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400 mt-0.5">
                      <span>
                        Stock actual:{' '}
                        <strong
                          className={
                            item.currentStock === 0
                              ? 'text-rose-400 font-bold'
                              : item.currentStock <= 5
                              ? 'text-amber-400 font-bold'
                              : 'text-white'
                          }
                        >
                          {item.currentStock} {item.currentStock === 1 ? 'pza' : 'pzas'}
                        </strong>
                      </span>
                      <span>•</span>
                      <span>
                        Vendidas:{' '}
                        <strong className="text-slate-300">{item.unitsSold}</strong> (
                        {item.dailyVelocity.toFixed(1)}/día)
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-2 pt-1 sm:pt-0 border-t sm:border-t-0 border-slate-800/80">
                  <span
                    className={`text-[11px] font-bold px-2.5 py-1 rounded-xl border tabular-nums ${item.statusColor}`}
                  >
                    {item.statusLabel}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* ========================================================================= */}
      {/* 2. SECCIÓN: RENDIMIENTO POR LUGAR DE VENTA */}
      {/* ========================================================================= */}
      <div className="bg-slate-850 border border-slate-800 rounded-3xl p-4 sm:p-5 space-y-3.5 shadow-sm">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-2xl bg-kuvo-blue/30 border border-kuvo-cream/20 flex items-center justify-center text-kuvo-cream">
            <MapPin className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-bold text-base text-white">
              Rendimiento por Lugar de Venta
            </h3>
            <p className="text-[11px] text-slate-400">
              Comparativa de ingresos y qué producto destaca en cada lugar
            </p>
          </div>
        </div>

        {locationBreakdown.length === 0 ? (
          <div className="p-6 text-center text-slate-500 text-xs">
            No se han registrado ventas en este periodo.
          </div>
        ) : (
          <div className="space-y-2.5">
            {locationBreakdown.map((loc) => (
              <div
                key={loc.id}
                className="p-3.5 bg-slate-900 border border-slate-800 rounded-2xl space-y-2"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-sm text-white">{loc.name}</span>
                    <span className="text-[10px] font-semibold text-slate-400 bg-slate-800 px-2 py-0.5 rounded-full">
                      {loc.tickets} {loc.tickets === 1 ? 'ticket' : 'tickets'}
                    </span>
                  </div>
                  <div className="text-right">
                    <span className="font-black text-sm text-emerald-400 tabular-nums">
                      ${loc.revenue.toLocaleString('es-MX', { minimumFractionDigits: 2 })}
                    </span>
                    <span className="text-[10px] text-slate-400 font-medium block">
                      ({loc.percentOfTotal.toFixed(0)}% del total)
                    </span>
                  </div>
                </div>

                {/* Progress bar */}
                <div className="w-full bg-slate-800 h-1.5 rounded-full overflow-hidden">
                  <div
                    className="bg-emerald-400 h-full rounded-full transition-all duration-500"
                    style={{ width: `${Math.min(100, Math.max(5, loc.percentOfTotal))}%` }}
                  />
                </div>

                {/* Top product for this place */}
                {loc.topProdUnits > 0 && (
                  <div className="flex items-center gap-1.5 text-xs pt-1 text-slate-300">
                    <span className="text-kuvo-cream font-bold">⭐ Más vendido aquí:</span>
                    <span className="text-white font-semibold">{loc.topProdName}</span>
                    <span className="text-slate-400">({loc.topProdUnits} pzas)</span>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* ========================================================================= */}
      {/* 3. SECCIÓN: HORAS PICO DE VENTA */}
      {/* ========================================================================= */}
      <div className="bg-slate-850 border border-slate-800 rounded-3xl p-4 sm:p-5 space-y-3.5 shadow-sm">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-2xl bg-blue-500/15 border border-blue-500/25 flex items-center justify-center text-blue-400">
            <Clock className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-bold text-base text-white">Horas Pico de Venta</h3>
            <p className="text-[11px] text-slate-400">
              Afluencia por hora para optimizar tu tiempo y preparación de producto
            </p>
          </div>
        </div>

        {hourlyData.peakHour >= 0 && (
          <div className="p-3 bg-blue-500/10 border border-blue-500/20 rounded-2xl flex items-center gap-2.5 text-blue-300 text-xs">
            <span className="text-base shrink-0">💡</span>
            <div>
              <span className="font-bold text-white">Hora estelar: </span>
              <span>
                {formatHour(hourlyData.peakHour)} a {formatHour(hourlyData.peakHour + 1)} con{' '}
                <strong className="text-emerald-400 font-black">
                  ${hourlyData.maxRevenue.toLocaleString('es-MX', { minimumFractionDigits: 2 })}
                </strong>{' '}
                recaudados.
              </span>
            </div>
          </div>
        )}

        {hourlyData.hoursWithSales.length === 0 ? (
          <div className="p-6 text-center text-slate-500 text-xs">
            No hay transacciones registradas en este periodo.
          </div>
        ) : (
          <div className="space-y-2 pt-1">
            {hourlyData.hoursWithSales.map((h) => {
              const barPercent =
                hourlyData.maxRevenue > 0 ? (h.revenue / hourlyData.maxRevenue) * 100 : 0;
              const isPeak = h.hour === hourlyData.peakHour;

              return (
                <div key={h.hour} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className={`font-semibold ${isPeak ? 'text-kuvo-cream font-bold' : 'text-slate-300'}`}>
                      {formatHour(h.hour)}
                      {isPeak && ' 🔥'}
                    </span>
                    <div className="flex items-center gap-2">
                      <span className="text-slate-400 text-[10px]">
                        {h.tickets} {h.tickets === 1 ? 'ticket' : 'tickets'}
                      </span>
                      <span className="font-black text-white tabular-nums">
                        ${h.revenue.toLocaleString('es-MX', { minimumFractionDigits: 2 })}
                      </span>
                    </div>
                  </div>
                  <div className="w-full bg-slate-800 h-2 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${
                        isPeak ? 'bg-kuvo-cream' : 'bg-blue-500/70'
                      }`}
                      style={{ width: `${Math.min(100, Math.max(4, barPercent))}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* ========================================================================= */}
      {/* 4. SECCIÓN: TOP PRODUCTOS MÁS VENDIDOS */}
      {/* ========================================================================= */}
      <div className="bg-slate-850 border border-slate-800 rounded-3xl p-4 sm:p-5 space-y-3.5 shadow-sm">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-2xl bg-emerald-500/15 border border-emerald-500/25 flex items-center justify-center text-emerald-400">
              <TrendingUp className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-base text-white">Top Productos</h3>
              <p className="text-[11px] text-slate-400">
                Los artículos con mayor impacto en tu caja
              </p>
            </div>
          </div>

          <div className="flex bg-slate-800 p-0.5 rounded-xl border border-slate-750 text-[11px]">
            <button
              onClick={() => setTopSort('units')}
              className={`px-2.5 py-1 rounded-lg font-bold transition-all ${
                topSort === 'units'
                  ? 'bg-emerald-500 text-slate-950 shadow'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Piezas
            </button>
            <button
              onClick={() => setTopSort('revenue')}
              className={`px-2.5 py-1 rounded-lg font-bold transition-all ${
                topSort === 'revenue'
                  ? 'bg-emerald-500 text-slate-950 shadow'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Dinero ($)
            </button>
          </div>
        </div>

        {topProducts.list.length === 0 ? (
          <div className="p-6 text-center text-slate-500 text-xs">
            Sin ventas en el periodo seleccionado.
          </div>
        ) : (
          <div className="space-y-2">
            {topProducts.list.map((item, idx) => {
              const currentVal = topSort === 'units' ? item.unitsSold : item.revenue;
              const barPercent = (currentVal / topProducts.maxVal) * 100;

              return (
                <div
                  key={item.product.id}
                  className="p-3 bg-slate-900 border border-slate-800 rounded-2xl space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="w-5 text-center font-black text-xs text-kuvo-cream shrink-0">
                        #{idx + 1}
                      </span>
                      {item.product.imageUrl && (
                        <img
                          src={item.product.imageUrl}
                          alt={item.product.name}
                          className="w-8 h-8 rounded-lg object-cover border border-slate-800 shrink-0"
                        />
                      )}
                      <span className="font-bold text-xs sm:text-sm text-white truncate">
                        {item.product.name}
                      </span>
                    </div>

                    <div className="text-right shrink-0">
                      {topSort === 'units' ? (
                        <span className="font-black text-xs sm:text-sm text-white tabular-nums">
                          {item.unitsSold} {item.unitsSold === 1 ? 'pza' : 'pzas'}
                        </span>
                      ) : (
                        <span className="font-black text-xs sm:text-sm text-emerald-400 tabular-nums">
                          ${item.revenue.toLocaleString('es-MX', { minimumFractionDigits: 2 })}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="w-full bg-slate-800 h-1.5 rounded-full overflow-hidden">
                    <div
                      className="bg-kuvo-cream h-full rounded-full transition-all duration-500"
                      style={{ width: `${Math.min(100, Math.max(5, barPercent))}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
