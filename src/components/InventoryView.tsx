import React, { useMemo, useState } from 'react';
import { Package, Sparkles } from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  formatBs,
  formatKg,
  formatTonsOrKg,
  formatUsd,
  MATERIAL_IMAGES,
  round2,
} from '../lib/format';
import { MATERIAL_CATEGORIES, type MaterialCategory } from '../types/models';

export const InventoryView: React.FC = () => {
  const { materials, settings, seedMaterials } = useApp();
  const [categoryFilter, setCategoryFilter] = useState<'Todas' | MaterialCategory>('Todas');
  const rate = settings?.exchangeRateBsPerUsd || 90;

  const filtered = useMemo(() => {
    return materials.filter((m) => categoryFilter === 'Todas' || m.category === categoryFilter);
  }, [materials, categoryFilter]);

  const summary = useMemo(() => {
    let totalKg = 0;
    let totalCostUsd = 0;
    let totalSaleUsd = 0;
    for (const m of materials) {
      totalKg += m.stockKg;
      totalCostUsd += m.stockKg * (m.avgCostUsd || m.buyPriceUsd);
      totalSaleUsd += m.stockKg * m.sellPriceUsd;
    }
    return {
      totalKg,
      totalCostUsd: round2(totalCostUsd),
      totalCostBs: round2(totalCostUsd * rate),
      totalSaleUsd: round2(totalSaleUsd),
      potentialProfitUsd: round2(totalSaleUsd - totalCostUsd),
    };
  }, [materials, rate]);

  if (materials.length === 0) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-10 text-center max-w-xl mx-auto mt-6">
        <Package className="w-8 h-8 text-slate-400 mx-auto mb-3" />
        <h3 className="font-display text-2xl font-bold text-slate-900">Sin inventario registrado</h3>
        <p className="text-sm text-slate-600 mt-1 mb-5">
          Carga el catálogo inicial para comenzar a controlar existencias en patio.
        </p>
        <button
          type="button"
          onClick={seedMaterials}
          className="min-h-[46px] inline-flex items-center gap-2 rounded-lg bg-[#C2410C] px-5 py-2.5 text-sm font-semibold text-white"
        >
          <Sparkles className="w-4 h-4" />
          <span>Cargar catálogo inicial</span>
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* KPI Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs font-medium text-slate-500">Peso total en patio</div>
          <div className="font-mono tabular-nums text-3xl font-bold text-slate-900 mt-1">
            {formatTonsOrKg(summary.totalKg)}
          </div>
          <div className="text-xs font-mono tabular-nums text-slate-500 mt-1">
            {formatKg(summary.totalKg)}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs font-medium text-slate-500">Capital en inventario (costo)</div>
          <div className="font-mono tabular-nums text-2xl font-bold text-[#C2410C] mt-1">
            {formatBs(summary.totalCostBs)}
          </div>
          <div className="text-xs font-mono tabular-nums text-slate-600 mt-1">
            {formatUsd(summary.totalCostUsd)}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs font-medium text-slate-500">Valor estimado de venta</div>
          <div className="font-mono tabular-nums text-2xl font-bold text-slate-900 mt-1">
            {formatBs(summary.totalSaleUsd * rate)}
          </div>
          <div className="text-xs font-mono tabular-nums text-slate-600 mt-1">
            {formatUsd(summary.totalSaleUsd)}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs font-medium text-slate-500">Ganancia proyectada</div>
          <div className="font-mono tabular-nums text-2xl font-bold text-emerald-700 mt-1">
            {formatBs(summary.potentialProfitUsd * rate)}
          </div>
          <div className="text-xs font-mono tabular-nums text-slate-600 mt-1">
            {formatUsd(summary.potentialProfitUsd)}
          </div>
        </div>
      </div>

      {/* Category Filter */}
      <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg overflow-x-auto w-fit max-w-full">
        {(['Todas', ...MATERIAL_CATEGORIES] as const).map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setCategoryFilter(cat)}
            className={`min-h-[38px] px-3 py-1.5 text-xs font-semibold rounded-md whitespace-nowrap shrink-0 transition-colors ${
              categoryFilter === cat
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                <th className="py-3 px-4">Material</th>
                <th className="py-3 px-4 text-right">Stock actual</th>
                <th className="py-3 px-4 text-right">Costo prom. (Bs / $)</th>
                <th className="py-3 px-4 text-right">Valor costo (Bs)</th>
                <th className="py-3 px-4 text-right">Valor costo ($)</th>
                <th className="py-3 px-4 text-right">Precio venta (Bs / $)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {filtered.map((mat) => {
                const costPerKg = mat.avgCostUsd || mat.buyPriceUsd;
                const valueUsd = round2(mat.stockKg * costPerKg);
                const imgUrl = mat.imageKey ? MATERIAL_IMAGES[mat.imageKey] : null;
                return (
                  <tr key={mat.id} className="hover:bg-slate-50">
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-3">
                        {imgUrl && (
                          <img
                            src={imgUrl}
                            alt={mat.name}
                            referrerPolicy="no-referrer"
                            className="w-9 h-9 rounded object-cover shrink-0 border border-slate-200"
                          />
                        )}
                        <div>
                          <div className="font-semibold text-slate-900">{mat.name}</div>
                          <div className="text-xs text-slate-500">{mat.category}</div>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums font-bold text-slate-900 whitespace-nowrap">
                      {formatKg(mat.stockKg)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                      <div>{formatBs(costPerKg * rate)}</div>
                      <div className="text-[11px] text-slate-500">{formatUsd(costPerKg)}</div>
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums font-bold text-[#C2410C] whitespace-nowrap">
                      {formatBs(valueUsd * rate)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-600 whitespace-nowrap">
                      {formatUsd(valueUsd)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-emerald-700 font-semibold whitespace-nowrap">
                      <div>{formatBs(mat.sellPriceUsd * rate)}</div>
                      <div className="text-[11px] text-slate-500 font-normal">{formatUsd(mat.sellPriceUsd)}</div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
