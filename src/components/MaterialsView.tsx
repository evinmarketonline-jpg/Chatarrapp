import React, { useState } from 'react';
import { Calculator, Pencil, Plus, Sparkles, Trash2, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  formatBs,
  formatCurrencyValue,
  formatKg,
  getMaterialBuyPriceBs,
  getMaterialSellPriceBs,
  getRateForCurrency,
  MATERIAL_IMAGES,
  round2,
} from '../lib/format';
import { CurrencySwitchBar } from './CurrencySwitchBar';
import type { RateFocusField } from './ExchangeRatesModal';
import { removeMaterial, upsertMaterial } from '../lib/repository';
import {
  LIMITS,
  MATERIAL_CATEGORIES,
  type DisplayCurrency,
  type Material,
  type MaterialCategory,
} from '../types/models';

export const MaterialsView: React.FC<{ onRequestRate?: (focus: RateFocusField) => void }> = ({
  onRequestRate,
}) => {
  const {
    user,
    settings,
    materials,
    seedMaterials,
    balanceCurrency,
    setBalanceCurrency,
    currencyRates,
    showToast,
  } = useApp();
  const rate = settings?.exchangeRateBsPerUsd || 90;

  const [editing, setEditing] = useState<Material | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [name, setName] = useState('');
  const [category, setCategory] = useState<MaterialCategory>('No ferroso');
  const [buyPriceBsInput, setBuyPriceBsInput] = useState('');
  const [sellPriceBsInput, setSellPriceBsInput] = useState('');
  const [stockKg, setStockKg] = useState('');
  const [active, setActive] = useState(true);
  const [imageKey, setImageKey] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Optional on-demand currency calculator (never auto-converts unless user applies it)
  const [showCalc, setShowCalc] = useState(false);
  const [calcCurrency, setCalcCurrency] = useState<Exclude<DisplayCurrency, 'BS'>>('USD');
  const [calcBuyInput, setCalcBuyInput] = useState('');
  const [calcSellInput, setCalcSellInput] = useState('');

  const openNew = () => {
    setEditing(null);
    setName('');
    setCategory('No ferroso');
    setBuyPriceBsInput('');
    setSellPriceBsInput('');
    setStockKg('0');
    setActive(true);
    setImageKey('');
    setShowCalc(false);
    setCalcBuyInput('');
    setCalcSellInput('');
    setError(null);
    setShowForm(true);
  };

  const openEdit = (mat: Material) => {
    setEditing(mat);
    setName(mat.name);
    setCategory(mat.category);
    setBuyPriceBsInput(getMaterialBuyPriceBs(mat, rate).toFixed(2));
    setSellPriceBsInput(getMaterialSellPriceBs(mat, rate).toFixed(2));
    setStockKg(String(mat.stockKg));
    setActive(mat.active);
    setImageKey(mat.imageKey || '');
    setShowCalc(false);
    setCalcBuyInput('');
    setCalcSellInput('');
    setError(null);
    setShowForm(true);
  };

  const handleApplyCalc = () => {
    const srcRate = getRateForCurrency(calcCurrency, currencyRates);
    if (srcRate <= 0) {
      onRequestRate?.(calcCurrency === 'EUR' ? 'eur' : calcCurrency === 'USDT' ? 'usdt' : 'usd');
      return;
    }
    const bVal = parseFloat(calcBuyInput.replace(',', '.'));
    const sVal = parseFloat(calcSellInput.replace(',', '.'));
    let applied = false;
    if (Number.isFinite(bVal) && bVal >= 0 && calcBuyInput.trim() !== '') {
      setBuyPriceBsInput(round2(bVal * srcRate).toFixed(2));
      applied = true;
    }
    if (Number.isFinite(sVal) && sVal >= 0 && calcSellInput.trim() !== '') {
      setSellPriceBsInput(round2(sVal * srcRate).toFixed(2));
      applied = true;
    }
    if (applied) {
      showToast(`Montos aplicados en Bolívares (Bs) desde ${calcCurrency}.`);
      setShowCalc(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    if (!name.trim()) {
      setError('Ingresa el nombre del material.');
      return;
    }
    const buyBs = round2(Math.max(0, parseFloat(buyPriceBsInput.replace(',', '.')) || 0));
    const sellBs = round2(Math.max(0, parseFloat(sellPriceBsInput.replace(',', '.')) || 0));

    setSaving(true);
    setError(null);
    try {
      await upsertMaterial(
        user.uid,
        {
          id: editing?.id,
          name,
          category,
          buyPriceBs: buyBs,
          sellPriceBs: sellBs,
          stockKg: parseFloat(stockKg) || 0,
          active,
          imageKey: imageKey || undefined,
        },
        editing || undefined
      );
      showToast(editing ? 'Material actualizado.' : 'Material agregado al catálogo.');
      setShowForm(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al guardar material.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (mat: Material) => {
    await removeMaterial(mat.id);
    showToast(`${mat.name} eliminado.`);
  };

  const showSecondary = balanceCurrency !== 'BS';

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white border border-slate-200 rounded-xl p-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-slate-900">Catálogo y Precios</h2>
          <p className="text-xs text-slate-500">
            Precios guardados directamente en <strong>Bolívares (Bs)</strong> exactos (no cambian solos al editar tasas).
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <CurrencySwitchBar
            value={balanceCurrency}
            rates={currencyRates}
            onChange={(next) => setBalanceCurrency(next, true)}
            onMissingRate={(focus) => onRequestRate?.(focus)}
            label=""
          />
          {materials.length === 0 && (
            <button
              type="button"
              onClick={seedMaterials}
              className="min-h-[44px] inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-900 hover:bg-slate-50"
            >
              <Sparkles className="w-4 h-4" />
              <span>Cargar base</span>
            </button>
          )}
          <button
            type="button"
            onClick={openNew}
            className="min-h-[44px] inline-flex items-center gap-2 rounded-lg bg-[#C2410C] px-4 py-2 text-sm font-semibold text-white hover:bg-orange-800"
          >
            <Plus className="w-4 h-4" />
            <span>Nuevo material</span>
          </button>
        </div>
      </div>

      {materials.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-sm text-slate-500">
          Aún no hay materiales en el catálogo. Pulsa «Cargar base» o «Nuevo material».
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {materials.map((mat) => {
            const buyBs = getMaterialBuyPriceBs(mat, rate);
            const sellBs = getMaterialSellPriceBs(mat, rate);
            const marginBs = round2(sellBs - buyBs);
            const imgUrl = mat.imageKey ? MATERIAL_IMAGES[mat.imageKey] : null;
            return (
              <div
                key={mat.id}
                className={`bg-white border border-slate-200 rounded-xl p-4 flex flex-col gap-3 ${
                  !mat.active ? 'opacity-60' : ''
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    {imgUrl && (
                      <img
                        src={imgUrl}
                        alt={mat.name}
                        referrerPolicy="no-referrer"
                        className="w-11 h-11 rounded-lg object-cover shrink-0 border border-slate-200"
                      />
                    )}
                    <div className="min-w-0">
                      <h3 className="font-semibold text-slate-900 truncate">{mat.name}</h3>
                      <p className="text-xs text-slate-500">
                        {mat.category} · {mat.active ? 'Activo' : 'Oculto'}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => openEdit(mat)}
                      aria-label={`Editar ${mat.name}`}
                      className="min-h-[38px] min-w-[38px] inline-flex items-center justify-center rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-100"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(mat)}
                      aria-label={`Eliminar ${mat.name}`}
                      className="min-h-[38px] min-w-[38px] inline-flex items-center justify-center rounded-lg border border-slate-200 text-slate-500 hover:text-red-700 hover:bg-red-50"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3 pt-2 border-t border-slate-100">
                  <div>
                    <div className="text-[11px] text-slate-500">Compra / kg</div>
                    <div className="font-mono tabular-nums text-lg font-bold text-[#C2410C]">
                      {formatBs(buyBs)}
                    </div>
                    {showSecondary && (
                      <div className="font-mono tabular-nums text-[11px] text-slate-500">
                        {formatCurrencyValue(buyBs, balanceCurrency, currencyRates)}
                      </div>
                    )}
                  </div>
                  <div>
                    <div className="text-[11px] text-slate-500">Venta / kg</div>
                    <div className="font-mono tabular-nums text-lg font-bold text-emerald-700">
                      {formatBs(sellBs)}
                    </div>
                    {showSecondary && (
                      <div className="font-mono tabular-nums text-[11px] text-slate-500">
                        {formatCurrencyValue(sellBs, balanceCurrency, currencyRates)}
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100 text-xs font-mono tabular-nums text-slate-600">
                  <span>Stock: <strong className="text-slate-900">{formatKg(mat.stockKg)}</strong></span>
                  <span className="text-right">
                    Margen:{' '}
                    <strong className={marginBs >= 0 ? 'text-emerald-700' : 'text-red-700'}>
                      {formatBs(marginBs)}
                      {showSecondary
                        ? ` · ${formatCurrencyValue(marginBs, balanceCurrency, currencyRates)}`
                        : ''}
                    </strong>
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {showForm && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 p-0 sm:p-4">
          <form
            onSubmit={handleSave}
            className="w-full max-w-md bg-white sm:rounded-xl border border-slate-200 p-5 space-y-4 max-h-[92vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-2xl font-bold text-slate-900">
                {editing ? 'Editar material' : 'Nuevo material'}
              </h3>
              <button
                type="button"
                aria-label="Cerrar"
                onClick={() => setShowForm(false)}
                className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-lg hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <label className="block">
              <span className="text-xs font-semibold text-slate-700">Nombre del material</span>
              <input
                type="text"
                required
                maxLength={LIMITS.materialName}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ej: Cobre de Primera"
                className="mt-1 w-full min-h-[44px] rounded-lg border border-slate-300 px-3 text-sm"
              />
            </label>

            <div className="grid grid-cols-2 gap-3">
              <label className="block">
                <span className="text-xs font-semibold text-slate-700">Categoría</span>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as MaterialCategory)}
                  className="mt-1 w-full min-h-[44px] rounded-lg border border-slate-300 bg-white px-3 text-sm"
                >
                  {MATERIAL_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block">
                <span className="text-xs font-semibold text-slate-700">Foto referencia</span>
                <select
                  value={imageKey}
                  onChange={(e) => setImageKey(e.target.value)}
                  className="mt-1 w-full min-h-[44px] rounded-lg border border-slate-300 bg-white px-3 text-sm"
                >
                  <option value="">Sin foto</option>
                  <option value="copper">Cobre / Bronce</option>
                  <option value="aluminum">Aluminio</option>
                  <option value="iron">Hierro / Acero</option>
                </select>
              </label>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <label className="block">
                <span className="text-xs font-semibold text-slate-700">Compra (Bs/kg)</span>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  required
                  value={buyPriceBsInput}
                  onChange={(e) => setBuyPriceBsInput(e.target.value)}
                  placeholder="0.00"
                  className="mt-1 w-full min-h-[44px] rounded-lg border border-slate-300 px-3 font-mono text-sm font-bold text-[#C2410C]"
                />
              </label>
              <label className="block">
                <span className="text-xs font-semibold text-slate-700">Venta (Bs/kg)</span>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  required
                  value={sellPriceBsInput}
                  onChange={(e) => setSellPriceBsInput(e.target.value)}
                  placeholder="0.00"
                  className="mt-1 w-full min-h-[44px] rounded-lg border border-slate-300 px-3 font-mono text-sm font-bold text-emerald-700"
                />
              </label>
              <label className="block">
                <span className="text-xs font-semibold text-slate-700">Stock (kg)</span>
                <input
                  type="number"
                  step="any"
                  min="0"
                  value={stockKg}
                  onChange={(e) => setStockKg(e.target.value)}
                  className="mt-1 w-full min-h-[44px] rounded-lg border border-slate-300 px-3 font-mono text-sm"
                />
              </label>
            </div>

            {/* Optional on-demand calculator */}
            <div className="rounded-lg border border-slate-200 bg-slate-50/80 p-3 space-y-2.5">
              <button
                type="button"
                onClick={() => setShowCalc((v) => !v)}
                className="w-full flex items-center justify-between text-xs font-semibold text-slate-700 hover:text-slate-900"
              >
                <span className="inline-flex items-center gap-1.5">
                  <Calculator className="w-3.5 h-3.5 text-[#C2410C]" />
                  <span>Calcular desde otra moneda (opcional)</span>
                </span>
                <span className="text-[11px] text-slate-500">{showCalc ? 'Ocultar' : 'Abrir'}</span>
              </button>

              {showCalc && (
                <div className="space-y-2.5 pt-2 border-t border-slate-200">
                  <div className="flex items-center gap-1">
                    {(['USD', 'EUR', 'USDT'] as const).map((code) => {
                      const cRate = getRateForCurrency(code, currencyRates);
                      return (
                        <button
                          key={code}
                          type="button"
                          onClick={() => setCalcCurrency(code)}
                          className={`flex-1 min-h-[34px] rounded-md text-xs font-bold border transition-colors ${
                            calcCurrency === code
                              ? 'bg-[#0F172A] text-white border-[#0F172A]'
                              : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
                          }`}
                        >
                          {code} {cRate > 0 ? `(Bs ${cRate.toFixed(2)})` : '(Sin tasa)'}
                        </button>
                      );
                    })}
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="number"
                      step="any"
                      min="0"
                      value={calcBuyInput}
                      onChange={(e) => setCalcBuyInput(e.target.value)}
                      placeholder={`Compra (${calcCurrency}/kg)`}
                      className="min-h-[38px] rounded-lg border border-slate-300 bg-white px-2.5 font-mono text-xs"
                    />
                    <input
                      type="number"
                      step="any"
                      min="0"
                      value={calcSellInput}
                      onChange={(e) => setCalcSellInput(e.target.value)}
                      placeholder={`Venta (${calcCurrency}/kg)`}
                      className="min-h-[38px] rounded-lg border border-slate-300 bg-white px-2.5 font-mono text-xs"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={handleApplyCalc}
                    className="w-full min-h-[36px] rounded-lg bg-[#0F172A] text-xs font-semibold text-white hover:bg-slate-800"
                  >
                    Aplicar cálculo a campos en Bs
                  </button>
                </div>
              )}
            </div>

            <label className="flex items-center gap-2 text-sm text-slate-700">
              <input
                type="checkbox"
                checked={active}
                onChange={(e) => setActive(e.target.checked)}
                className="w-4 h-4 accent-[#C2410C]"
              />
              <span>Visible en los botones rápidos de báscula</span>
            </label>

            {error && <p className="text-xs font-semibold text-red-700">{error}</p>}

            <div className="grid grid-cols-2 gap-2 pt-1">
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="min-h-[46px] rounded-lg border border-slate-300 text-sm font-semibold text-slate-700"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={saving}
                className="min-h-[46px] rounded-lg bg-[#C2410C] text-sm font-semibold text-white hover:bg-orange-800 disabled:opacity-60"
              >
                {saving ? 'Guardando...' : 'Guardar'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
