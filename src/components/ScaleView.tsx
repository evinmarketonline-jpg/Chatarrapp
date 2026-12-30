import React, { useMemo, useState } from 'react';
import {
  Calculator,
  CheckCircle2,
  Plus,
  Receipt,
  Save,
  Scale,
  Sparkles,
  Trash2,
  UserPlus,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  formatBs,
  formatCurrencyValue,
  formatKg,
  formatSecondaryEquivalents,
  getMaterialAvgCostBs,
  getMaterialBuyPriceBs,
  getMaterialSellPriceBs,
  getRateForCurrency,
  MATERIAL_IMAGES,
  round2,
  round3,
} from '../lib/format';
import { saveTransactionBatch, upsertContact, voidTransactionBatch } from '../lib/repository';
import {
  PAYMENT_METHOD_LABELS,
  type Contact,
  type DisplayCurrency,
  type DraftLineItem,
  type PaymentMethod,
  type Transaction,
  type TransactionItem,
  type TransactionType,
} from '../types/models';
import { ReceiptModal } from './ReceiptModal';

const TARE_PRESETS = [0, 0.5, 1, 2, 5, 10, 20];

export const ScaleView: React.FC<{
  mode: TransactionType;
  allowModeSwitch?: boolean;
  onModeChange?: (next: TransactionType) => void;
}> = ({ mode, allowModeSwitch = false, onModeChange }) => {
  const {
    user,
    settings,
    materials,
    materialsMap,
    contacts,
    seedMaterials,
    balanceCurrency,
    currencyRates,
    showToast,
  } = useApp();

  const [internalMode, setInternalMode] = useState<TransactionType>(mode);
  const activeMode = allowModeSwitch ? internalMode : mode;
  const isPurchase = activeMode === 'compra';
  const activeMaterials = useMemo(
    () => materials.filter((m) => m.active),
    [materials]
  );

  const filteredContacts = useMemo(() => {
    return contacts.filter((c) =>
      isPurchase
        ? c.type === 'proveedor' || c.type === 'ambos'
        : c.type === 'cliente' || c.type === 'ambos'
    );
  }, [contacts, isPurchase]);

  const [selectedMatId, setSelectedMatId] = useState<string>('');
  const [grossStr, setGrossStr] = useState<string>('');
  const [tareStr, setTareStr] = useState<string>('0');
  const [customPriceStr, setCustomPriceStr] = useState<string>('');
  const [showPriceCalc, setShowPriceCalc] = useState<boolean>(false);
  const [calcCurrency, setCalcCurrency] = useState<Exclude<DisplayCurrency, 'BS'>>('USD');
  const [calcAmountStr, setCalcAmountStr] = useState<string>('');
  const [showTicketEquiv, setShowTicketEquiv] = useState<boolean>(false);
  const [lines, setLines] = useState<DraftLineItem[]>([]);

  const [contactId, setContactId] = useState<string>('');
  const [contactName, setContactName] = useState<string>('');
  const [contactDoc, setContactDoc] = useState<string>('');
  const [contactPhone, setContactPhone] = useState<string>('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('efectivo_bs');
  const [notes, setNotes] = useState<string>('');
  const [rateOverride, setRateOverride] = useState<string>('');
  const [saving, setSaving] = useState(false);
  const [savingContact, setSavingContact] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [issuedReceipt, setIssuedReceipt] = useState<{
    tx: Transaction;
    items: TransactionItem[];
  } | null>(null);

  const activeRate = useMemo(() => {
    const parsed = parseFloat(rateOverride);
    if (rateOverride.trim() !== '' && Number.isFinite(parsed) && parsed > 0) {
      return parsed;
    }
    return settings?.exchangeRateBsPerUsd || 90;
  }, [rateOverride, settings?.exchangeRateBsPerUsd]);

  const selectedMaterial = useMemo(
    () => activeMaterials.find((m) => m.id === selectedMatId) || null,
    [activeMaterials, selectedMatId]
  );

  const grossKg = Math.max(0, parseFloat(grossStr) || 0);
  const tareKg = Math.max(0, parseFloat(tareStr) || 0);
  const netKg = round3(Math.max(0, grossKg - tareKg));

  const effectiveRates = useMemo(
    () => ({ usd: activeRate, eur: currencyRates.eur, usdt: currencyRates.usdt }),
    [activeRate, currencyRates.eur, currencyRates.usdt]
  );

  const showSecondary = balanceCurrency !== 'BS' || showTicketEquiv;
  const secondaryEquivCurrency = balanceCurrency === 'BS' ? 'USD' : balanceCurrency;

  const baseMaterialPriceBs = useMemo(() => {
    if (!selectedMaterial) return 0;
    return isPurchase
      ? getMaterialBuyPriceBs(selectedMaterial, activeRate)
      : getMaterialSellPriceBs(selectedMaterial, activeRate);
  }, [selectedMaterial, isPurchase, activeRate]);

  const unitPriceBs = useMemo(() => {
    if (customPriceStr.trim() !== '') {
      const parsed = parseFloat(customPriceStr.trim().replace(',', '.'));
      if (Number.isFinite(parsed) && parsed >= 0) {
        return round2(parsed);
      }
    }
    return baseMaterialPriceBs;
  }, [customPriceStr, baseMaterialPriceBs]);

  const unitPriceUsd = activeRate > 0 ? round2(unitPriceBs / activeRate) : 0;
  const linePreviewBs = round2(netKg * unitPriceBs);

  const totals = useMemo(() => {
    let totalKg = 0;
    let totalBs = 0;
    let totalCostBs = 0;
    for (const line of lines) {
      totalKg += line.netKg;
      const lineUnitBs =
        typeof line.unitPriceBs === 'number' && Number.isFinite(line.unitPriceBs)
          ? line.unitPriceBs
          : round2(line.unitPriceUsd * activeRate);
      const lineCostUnitBs = isPurchase
        ? lineUnitBs
        : typeof line.unitCostBs === 'number' && Number.isFinite(line.unitCostBs)
        ? line.unitCostBs
        : round2(line.unitCostUsd * activeRate);
      totalBs += round2(line.netKg * lineUnitBs);
      totalCostBs += round2(line.netKg * lineCostUnitBs);
    }
    totalKg = round3(totalKg);
    totalBs = round2(totalBs);
    totalCostBs = round2(totalCostBs);
    const totalUsd = activeRate > 0 ? round2(totalBs / activeRate) : 0;
    const profitBs = isPurchase ? 0 : round2(totalBs - totalCostBs);
    return { totalKg, totalBs, totalUsd, totalCostBs, profitBs };
  }, [lines, activeRate, isPurchase]);

  const handleApplyUnitPriceCalc = () => {
    const srcRate = getRateForCurrency(calcCurrency, effectiveRates);
    const parsed = parseFloat(calcAmountStr.trim().replace(',', '.'));
    if (srcRate <= 0 || !Number.isFinite(parsed) || parsed < 0) return;
    setCustomPriceStr(round2(parsed * srcRate).toFixed(2));
    setCalcAmountStr('');
    setShowPriceCalc(false);
  };

  const handleSelectMaterial = (matId: string) => {
    setSelectedMatId(matId);
    setCustomPriceStr('');
    setShowPriceCalc(false);
    setFormError(null);
  };

  const handleSelectContact = (id: string) => {
    setContactId(id);
    const found = filteredContacts.find((c) => c.id === id);
    if (found) {
      setContactName(found.name);
      setContactDoc(found.documentId || '');
      setContactPhone(found.phone || '');
    } else if (!id) {
      setContactName('');
      setContactDoc('');
      setContactPhone('');
    }
  };

  const handleAddLine = () => {
    setFormError(null);
    if (!selectedMaterial) {
      setFormError('Selecciona un material primero.');
      return;
    }
    if (grossKg <= 0) {
      setFormError('Ingresa un peso bruto mayor a 0 kg.');
      return;
    }
    if (tareKg >= grossKg) {
      setFormError('La tara debe ser menor que el peso bruto.');
      return;
    }
    if (!isPurchase) {
      const alreadyAdded = lines
        .filter((l) => l.materialId === selectedMaterial.id)
        .reduce((sum, l) => sum + l.netKg, 0);
      if (alreadyAdded + netKg > selectedMaterial.stockKg + 0.001) {
        setFormError(
          `Stock insuficiente de ${selectedMaterial.name}. Disponible: ${formatKg(
            Math.max(0, selectedMaterial.stockKg - alreadyAdded)
          )}.`
        );
        return;
      }
    }

    const newLine: DraftLineItem = {
      localId: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      materialId: selectedMaterial.id,
      materialName: selectedMaterial.name,
      category: selectedMaterial.category,
      grossKg: round3(grossKg),
      tareKg: round3(tareKg),
      netKg,
      unitPriceBs: round2(unitPriceBs),
      unitCostBs: getMaterialAvgCostBs(selectedMaterial, activeRate),
      unitPriceUsd: round2(unitPriceUsd),
      unitCostUsd: selectedMaterial.avgCostUsd,
    };

    setLines((prev) => [...prev, newLine]);
    setGrossStr('');
    setTareStr('0');
    setCustomPriceStr('');
  };

  const handleRemoveLine = (localId: string) => {
    setLines((prev) => prev.filter((l) => l.localId !== localId));
  };

  const handleSaveTicket = async () => {
    if (!user || !settings) return;
    setFormError(null);
    if (lines.length === 0) {
      setFormError('Agrega al menos un pesaje a la boleta.');
      return;
    }

    setSaving(true);
    try {
      const selectedContact: Contact | null =
        filteredContacts.find((c) => c.id === contactId) || null;
      const result = await saveTransactionBatch({
        uid: user.uid,
        type: activeMode,
        settings,
        exchangeRate: activeRate,
        contact: selectedContact,
        contactName,
        contactDocument: contactDoc,
        contactPhone,
        paymentMethod,
        notes,
        lines,
        materialsMap,
      });

      setIssuedReceipt({ tx: result.transaction, items: result.items });
      setLines([]);
      setNotes('');
      setContactId('');
      setContactName('');
      setContactDoc('');
      setContactPhone('');
      setRateOverride('');
      showToast(
        isPurchase
          ? `Boleta ${result.transaction.receiptNumber} registrada.`
          : `Venta ${result.transaction.receiptNumber} despachada.`
      );
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Error al guardar la boleta.';
      setFormError(message);
    } finally {
      setSaving(false);
    }
  };

  const handleSeed = async () => {
    setSeeding(true);
    try {
      await seedMaterials();
    } finally {
      setSeeding(false);
    }
  };

  const handleVoidIssued = async (tx: Transaction, reason: string) => {
    if (!user) return;
    await voidTransactionBatch(user.uid, tx, materialsMap, reason);
    showToast(`Boleta ${tx.receiptNumber} anulada y stock revertido.`);
  };

  if (activeMaterials.length === 0) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-8 text-center max-w-xl mx-auto mt-6">
        <div className="w-12 h-12 rounded-xl bg-orange-50 text-[#C2410C] mx-auto flex items-center justify-center mb-4">
          <Scale className="w-6 h-6" />
        </div>
        <h2 className="font-display text-3xl font-bold text-slate-900">
          Catálogo de materiales vacío
        </h2>
        <p className="text-sm text-slate-600 mt-2 mb-6 leading-relaxed">
          Carga el catálogo base (Cobre, Bronce, Aluminio, Hierro, Acero, Baterías, Plástico PET y Cartón) para empezar a pesar en báscula al instante. Luego podrás editar cada precio.
        </p>
        <button
          type="button"
          disabled={seeding}
          onClick={handleSeed}
          className="min-h-[48px] inline-flex items-center justify-center gap-2 rounded-lg bg-[#C2410C] px-6 py-3 text-sm font-semibold text-white hover:bg-orange-800 disabled:opacity-60 transition-colors"
        >
          <Sparkles className="w-4 h-4" />
          <span>{seeding ? 'Cargando catálogo...' : 'Cargar catálogo inicial (10 materiales)'}</span>
        </button>
      </div>
    );
  }

  const handleSwitchMode = (next: TransactionType) => {
    if (next === activeMode) return;
    setInternalMode(next);
    setLines([]);
    setContactId('');
    setContactName('');
    setContactDoc('');
    setContactPhone('');
    setCustomPriceStr('');
    setFormError(null);
    onModeChange?.(next);
  };

  return (
    <div className="space-y-4">
      {allowModeSwitch && (
        <div className="bg-white border border-slate-200 rounded-xl p-2 flex items-center gap-1.5 w-full sm:w-fit">
          <button
            type="button"
            onClick={() => handleSwitchMode('compra')}
            className={`flex-1 sm:flex-none min-h-[42px] px-5 py-2 rounded-lg text-sm font-semibold transition-colors whitespace-nowrap ${
              activeMode === 'compra'
                ? 'bg-[#C2410C] text-white'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            Compra de Material
          </button>
          <button
            type="button"
            onClick={() => handleSwitchMode('venta')}
            className={`flex-1 sm:flex-none min-h-[42px] px-5 py-2 rounded-lg text-sm font-semibold transition-colors whitespace-nowrap ${
              activeMode === 'venta'
                ? 'bg-[#047857] text-white'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            Venta / Despacho
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      {/* Left: Fast Scale Entry */}
      <div className="lg:col-span-7 space-y-5">
        {/* Step 1: Material Quick Picker */}
        <section className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5">
          <div className="flex items-baseline justify-between gap-2 mb-3">
            <h2 className="font-display text-2xl font-bold text-slate-900">
              1. Selecciona el material
            </h2>
            <span className="text-xs text-slate-500">
              {isPurchase ? 'Precio compra (Bs/kg)' : 'Precio venta (Bs/kg) · Stock'}
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            {activeMaterials.map((mat) => {
              const selected = mat.id === selectedMatId;
              const priceBs = isPurchase
                ? getMaterialBuyPriceBs(mat, activeRate)
                : getMaterialSellPriceBs(mat, activeRate);
              const imgUrl = mat.imageKey ? MATERIAL_IMAGES[mat.imageKey] : null;
              return (
                <button
                  key={mat.id}
                  type="button"
                  onClick={() => handleSelectMaterial(mat.id)}
                  className={`min-h-[82px] p-3 rounded-lg border text-left transition-all flex flex-col justify-between ${
                    selected
                      ? 'bg-[#0F172A] border-[#0F172A] text-white'
                      : 'bg-white border-slate-200 text-slate-900 hover:border-slate-400 hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    {imgUrl && (
                      <img
                        src={imgUrl}
                        alt={mat.name}
                        referrerPolicy="no-referrer"
                        className="w-8 h-8 rounded object-cover shrink-0 border border-slate-200/30"
                      />
                    )}
                    <span className="text-sm font-semibold leading-tight truncate">{mat.name}</span>
                  </div>
                  <div className="mt-2 font-mono tabular-nums text-xs space-y-0.5">
                    <div className={selected ? 'text-orange-300 font-bold' : 'text-[#C2410C] font-bold'}>
                      {formatBs(priceBs)}/kg
                    </div>
                    {(showSecondary || !isPurchase) && (
                      <div className="flex items-baseline justify-between gap-1 text-[11px]">
                        {showSecondary ? (
                          <span className={selected ? 'text-slate-300' : 'text-slate-500'}>
                            {formatCurrencyValue(priceBs, secondaryEquivCurrency, effectiveRates)}/kg
                          </span>
                        ) : (
                          <span />
                        )}
                        {!isPurchase && (
                          <span className={selected ? 'text-slate-300' : 'text-slate-500'}>
                            {formatKg(mat.stockKg)}
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Step 2: Weight Entry (Gross / Tare / Net) */}
        <section className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-4">
          <div className="flex items-baseline justify-between gap-2">
            <h2 className="font-display text-2xl font-bold text-slate-900">
              2. Pesaje en báscula
            </h2>
            {selectedMaterial && (
              <span className="text-xs font-semibold text-[#C2410C] truncate">
                {selectedMaterial.name}
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <label className="block">
              <span className="text-xs font-semibold text-slate-700">Peso Bruto (kg)</span>
              <input
                type="number"
                inputMode="decimal"
                step="any"
                min="0"
                value={grossStr}
                onChange={(e) => setGrossStr(e.target.value)}
                placeholder="0.00"
                className="mt-1 w-full min-h-[54px] rounded-lg border border-slate-300 bg-white px-3 font-mono tabular-nums text-2xl font-bold text-slate-900"
              />
            </label>

            <label className="block">
              <span className="text-xs font-semibold text-slate-700">Tara / Envase (kg)</span>
              <input
                type="number"
                inputMode="decimal"
                step="any"
                min="0"
                value={tareStr}
                onChange={(e) => setTareStr(e.target.value)}
                placeholder="0.00"
                className="mt-1 w-full min-h-[54px] rounded-lg border border-slate-300 bg-white px-3 font-mono tabular-nums text-2xl font-bold text-slate-900"
              />
            </label>

            <div className="block">
              <div className="flex items-center justify-between gap-1">
                <span className="text-xs font-semibold text-slate-700">
                  Precio unit. (Bs/kg)
                </span>
                <button
                  type="button"
                  onClick={() => setShowPriceCalc((v) => !v)}
                  className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-slate-100 hover:bg-slate-200 text-[10px] font-bold text-slate-700 transition-colors"
                  title="Calcular precio en Bs desde otra moneda"
                >
                  <Calculator className="w-3 h-3" />
                  <span>{showPriceCalc ? 'Cerrar' : 'Divisa'}</span>
                </button>
              </div>
              <input
                type="text"
                inputMode="decimal"
                value={customPriceStr}
                onChange={(e) => setCustomPriceStr(e.target.value)}
                placeholder={selectedMaterial ? baseMaterialPriceBs.toFixed(2) : '0.00'}
                className="mt-1 w-full min-h-[54px] rounded-lg border border-slate-300 bg-white px-3 font-mono tabular-nums text-2xl font-bold text-slate-900"
              />
              {showPriceCalc && (
                <div className="mt-2 p-2 rounded-lg border border-slate-200 bg-slate-50 space-y-1.5">
                  <div className="flex items-center gap-1">
                    {(['USD', 'EUR', 'USDT'] as const).map((code) => {
                      const unavailable = getRateForCurrency(code, effectiveRates) <= 0;
                      if (unavailable) return null;
                      return (
                        <button
                          key={code}
                          type="button"
                          onClick={() => setCalcCurrency(code)}
                          className={`flex-1 py-1 rounded text-[10px] font-bold ${
                            calcCurrency === code
                              ? 'bg-[#0F172A] text-white'
                              : 'bg-white border border-slate-200 text-slate-600'
                          }`}
                        >
                          {code}
                        </button>
                      );
                    })}
                  </div>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="text"
                      inputMode="decimal"
                      value={calcAmountStr}
                      onChange={(e) => setCalcAmountStr(e.target.value)}
                      placeholder={`${calcCurrency}/kg`}
                      className="min-w-0 flex-1 h-8 rounded border border-slate-300 bg-white px-2 font-mono text-xs"
                    />
                    <button
                      type="button"
                      onClick={handleApplyUnitPriceCalc}
                      className="h-8 px-2.5 rounded bg-[#C2410C] text-white text-[11px] font-bold shrink-0"
                    >
                      A Bs
                    </button>
                  </div>
                </div>
              )}
              {showSecondary && unitPriceBs > 0 && (
                <span className="mt-1 block text-[11px] font-mono tabular-nums text-slate-500">
                  Equiv. {formatCurrencyValue(unitPriceBs, secondaryEquivCurrency, effectiveRates)}/kg
                </span>
              )}
            </div>
          </div>

          {/* Quick Tare Presets */}
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs text-slate-500 mr-1">Tara rápida:</span>
            {TARE_PRESETS.map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setTareStr(String(preset))}
                className={`min-h-[38px] px-3 rounded-md text-xs font-mono font-semibold border transition-colors ${
                  Number(tareStr) === preset
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                }`}
              >
                {preset} kg
              </button>
            ))}
          </div>

          {/* Live Net Scale Readout */}
          <div
            className={`rounded-lg bg-[#0F172A] text-white p-4 grid grid-cols-1 gap-3 items-center ${
              showSecondary ? 'sm:grid-cols-3' : 'sm:grid-cols-2'
            }`}
          >
            <div>
              <div className="text-[11px] text-slate-400">Peso Neto</div>
              <div className="font-mono tabular-nums text-3xl font-bold text-white leading-tight">
                {formatKg(netKg)}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-400">Subtotal Bs (Principal)</div>
              <div className="font-mono tabular-nums text-2xl font-bold text-orange-400 leading-tight">
                {formatBs(linePreviewBs)}
              </div>
            </div>
            {showSecondary && (
              <div>
                <div className="text-[11px] text-slate-400">
                  Equiv. {secondaryEquivCurrency}
                </div>
                <div className="font-mono tabular-nums text-lg font-bold text-slate-100 leading-tight">
                  {formatCurrencyValue(linePreviewBs, secondaryEquivCurrency, effectiveRates)}
                </div>
              </div>
            )}
          </div>

          {formError && (
            <div className="text-xs font-semibold text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
              {formError}
            </div>
          )}

          <button
            type="button"
            onClick={handleAddLine}
            className="w-full min-h-[52px] inline-flex items-center justify-center gap-2 rounded-lg bg-[#0F172A] px-5 py-3 text-base font-semibold text-white hover:bg-slate-800 active:scale-[0.99] transition-all"
          >
            <Plus className="w-5 h-5" />
            <span>Agregar pesaje a la boleta</span>
          </button>
        </section>

        {/* Step 3: Supplier / Buyer Details */}
        <section className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-3">
          <div className="flex items-center gap-2">
            <UserPlus className="w-5 h-5 text-slate-600" />
            <h2 className="font-display text-2xl font-bold text-slate-900">
              3. Datos del {isPurchase ? 'proveedor / reciclador' : 'comprador / fundidora'}
            </h2>
          </div>

          {filteredContacts.length > 0 && (
            <label className="block">
              <span className="text-xs font-semibold text-slate-700">Seleccionar guardado (opcional)</span>
              <select
                value={contactId}
                onChange={(e) => handleSelectContact(e.target.value)}
                className="mt-1 w-full min-h-[44px] rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900"
              >
                <option value="">— Cliente ocasional / escribir manual —</option>
                {filteredContacts.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} {c.documentId ? `(${c.documentId})` : ''}
                  </option>
                ))}
              </select>
            </label>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <label className="block sm:col-span-1">
              <span className="text-xs font-semibold text-slate-700">Nombre</span>
              <input
                type="text"
                value={contactName}
                onChange={(e) => setContactName(e.target.value)}
                placeholder={isPurchase ? 'Cliente de paso' : 'Fundidora'}
                maxLength={120}
                className="mt-1 w-full min-h-[44px] rounded-lg border border-slate-300 px-3 text-sm"
              />
            </label>
            <label className="block">
              <span className="text-xs font-semibold text-slate-700">Cédula / RIF</span>
              <input
                type="text"
                value={contactDoc}
                onChange={(e) => setContactDoc(e.target.value)}
                placeholder="V-12345678"
                maxLength={40}
                className="mt-1 w-full min-h-[44px] rounded-lg border border-slate-300 px-3 text-sm font-mono"
              />
            </label>
            <label className="block">
              <span className="text-xs font-semibold text-slate-700">WhatsApp / Tel.</span>
              <input
                type="tel"
                value={contactPhone}
                onChange={(e) => setContactPhone(e.target.value)}
                placeholder="0414-0000000"
                maxLength={40}
                className="mt-1 w-full min-h-[44px] rounded-lg border border-slate-300 px-3 text-sm font-mono"
              />
            </label>
          </div>

          <div className="flex justify-end pt-1">
            <button
              type="button"
              disabled={savingContact || !contactName.trim()}
              onClick={async () => {
                if (!user || !contactName.trim()) return;
                setSavingContact(true);
                try {
                  const existingContact = filteredContacts.find((c) => c.id === contactId);
                  const savedId = await upsertContact(user.uid, {
                    id: existingContact?.id,
                    name: contactName,
                    type: existingContact ? existingContact.type : isPurchase ? 'proveedor' : 'cliente',
                    documentId: contactDoc,
                    phone: contactPhone,
                    address: existingContact?.address || '',
                    notes: existingContact?.notes || '',
                  });
                  setContactId(savedId);
                  showToast(
                    existingContact
                      ? 'Datos del contacto actualizados.'
                      : 'Guardado en Clientes y Proveedores.'
                  );
                } catch {
                  showToast('No se pudo guardar el contacto.', 'error');
                } finally {
                  setSavingContact(false);
                }
              }}
              className="min-h-[40px] inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-900 hover:bg-slate-100 disabled:opacity-50"
            >
              <Save className="w-3.5 h-3.5" />
              <span>
                {savingContact
                  ? 'Guardando...'
                  : contactId
                    ? 'Actualizar en directorio'
                    : 'Guardar en directorio'}
              </span>
            </button>
          </div>
        </section>
      </div>

      {/* Right: Live Ticket Summary */}
      <aside className="lg:col-span-5 lg:sticky lg:top-20 bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-4">
        <div className="flex items-start justify-between gap-2 pb-3 border-b border-slate-200">
          <div>
            <h2 className="font-display text-2xl font-bold text-slate-900">
              {isPurchase ? 'Boleta de Compra' : 'Nota de Despacho'}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5 font-mono tabular-nums">
              {lines.length} {lines.length === 1 ? 'material' : 'materiales'} · {formatKg(totals.totalKg)} netos
            </p>
          </div>
          <Receipt className="w-5 h-5 text-slate-400 shrink-0 mt-1" />
        </div>

        {/* Reference Rate & optional conversion toggle */}
        <div className="flex items-center justify-between gap-2 py-2 px-3 rounded-lg bg-slate-50 border border-slate-200">
          <div className="min-w-0">
            <span className="text-xs font-semibold text-slate-700 block">
              Tasa ref. (solo conversiones)
            </span>
            <button
              type="button"
              onClick={() => setShowTicketEquiv((v) => !v)}
              className="text-[11px] font-semibold text-[#C2410C] hover:underline"
            >
              {showTicketEquiv || balanceCurrency !== 'BS'
                ? 'Ocultar equivalencia en divisa'
                : 'Calcular equivalencia (USD/EUR/USDT)'}
            </button>
          </div>
          <input
            type="number"
            inputMode="decimal"
            step="any"
            min="0.01"
            aria-label="Tasa de referencia en bolívares por dólar"
            value={rateOverride !== '' ? rateOverride : String(activeRate)}
            onChange={(e) => setRateOverride(e.target.value)}
            className="w-24 min-h-[38px] rounded-md border border-slate-300 bg-white px-2.5 text-right font-mono tabular-nums text-sm font-bold text-slate-900 shrink-0"
          />
        </div>

        {/* Ticket Items */}
        {lines.length === 0 ? (
          <div className="py-10 text-center text-sm text-slate-500 border border-dashed border-slate-200 rounded-lg">
            Aún no hay pesajes en esta boleta.
            <br />
            Elige un material y pulsa Agregar pesaje.
          </div>
        ) : (
          <div className="divide-y divide-slate-100 max-h-[320px] overflow-y-auto pr-1">
            {lines.map((line) => {
              const lineUnitBs =
                typeof line.unitPriceBs === 'number' && Number.isFinite(line.unitPriceBs)
                  ? line.unitPriceBs
                  : round2(line.unitPriceUsd * activeRate);
              const subBs = round2(line.netKg * lineUnitBs);
              return (
                <div key={line.localId} className="py-3 flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-slate-900 truncate">
                      {line.materialName}
                    </div>
                    <div className="text-xs text-slate-500 font-mono tabular-nums mt-0.5">
                      B: {line.grossKg} · T: {line.tareKg} · Neto: <strong>{line.netKg} kg</strong>
                    </div>
                    <div className="text-xs text-slate-600 font-mono tabular-nums">
                      {formatBs(lineUnitBs)}/kg
                      {showSecondary
                        ? ` · ${formatCurrencyValue(lineUnitBs, secondaryEquivCurrency, effectiveRates)}/kg`
                        : ''}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <div className="text-right font-mono tabular-nums">
                      <div className="text-sm font-bold text-slate-900">{formatBs(subBs)}</div>
                      {showSecondary && (
                        <div className="text-[11px] text-slate-500">
                          {formatCurrencyValue(subBs, secondaryEquivCurrency, effectiveRates)}
                        </div>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRemoveLine(line.localId)}
                      aria-label={`Quitar ${line.materialName}`}
                      className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-lg text-slate-400 hover:text-red-700 hover:bg-red-50 transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Payment Method & Notes */}
        <div className="grid grid-cols-1 gap-3 pt-2 border-t border-slate-200">
          <label className="block">
            <span className="text-xs font-semibold text-slate-700">Método de pago</span>
            <select
              value={paymentMethod}
              onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
              className="mt-1 w-full min-h-[44px] rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900"
            >
              {(Object.keys(PAYMENT_METHOD_LABELS) as PaymentMethod[]).map((k) => (
                <option key={k} value={k}>
                  {PAYMENT_METHOD_LABELS[k]}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="text-xs font-semibold text-slate-700">Nota (opcional)</span>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Placa, referencia de pago o detalle"
              maxLength={300}
              className="mt-1 w-full min-h-[44px] rounded-lg border border-slate-300 px-3 text-sm"
            />
          </label>
        </div>

        {/* Primary Bolívares Total (secondary only if requested) */}
        <div className="pt-3 border-t border-slate-200 space-y-1.5">
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-sm font-semibold text-slate-700">
              {isPurchase ? 'Total a pagar (Bs)' : 'Total a cobrar (Bs)'}
            </span>
            <span className="font-mono tabular-nums text-2xl sm:text-3xl font-bold text-[#C2410C] text-right">
              {formatBs(totals.totalBs)}
            </span>
          </div>
          {showSecondary && (
            <>
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-xs font-semibold text-slate-600">
                  Equiv. ({secondaryEquivCurrency})
                </span>
                <span className="font-mono tabular-nums text-lg font-bold text-slate-900">
                  {formatCurrencyValue(totals.totalBs, secondaryEquivCurrency, effectiveRates)}
                </span>
              </div>
              {formatSecondaryEquivalents(totals.totalBs, effectiveRates, {
                exclude: secondaryEquivCurrency,
              }) && (
                <div className="text-right text-[11px] font-mono tabular-nums text-slate-500">
                  {formatSecondaryEquivalents(totals.totalBs, effectiveRates, {
                    exclude: secondaryEquivCurrency,
                  })}
                </div>
              )}
            </>
          )}
          {!isPurchase && lines.length > 0 && (
            <div className="flex items-baseline justify-between pt-1 text-xs">
              <span className="text-slate-600 font-medium">Margen estimado</span>
              <span
                className={`font-mono tabular-nums font-bold text-right ${
                  totals.profitBs >= 0 ? 'text-emerald-700' : 'text-red-700'
                }`}
              >
                {formatBs(totals.profitBs)}
                {showSecondary
                  ? ` · ${formatCurrencyValue(
                      totals.profitBs,
                      secondaryEquivCurrency,
                      effectiveRates
                    )}`
                  : ''}
                {totals.totalBs > 0 ? ` (${((totals.profitBs / totals.totalBs) * 100).toFixed(1)}%)` : ''}
              </span>
            </div>
          )}
        </div>

        <button
          type="button"
          disabled={saving || lines.length === 0}
          onClick={handleSaveTicket}
          className={`w-full min-h-[54px] inline-flex items-center justify-center gap-2 rounded-lg px-5 py-3 text-base font-bold text-white transition-all disabled:opacity-50 ${
            isPurchase
              ? 'bg-[#C2410C] hover:bg-orange-800'
              : 'bg-[#047857] hover:bg-emerald-800'
          }`}
        >
          <CheckCircle2 className="w-5 h-5" />
          <span>
            {saving
              ? 'Guardando boleta...'
              : isPurchase
                ? 'Registrar compra y ver recibo'
                : 'Registrar venta y ver recibo'}
          </span>
        </button>
      </aside>

      {issuedReceipt && settings && (
        <ReceiptModal
          transaction={issuedReceipt.tx}
          items={issuedReceipt.items}
          settings={settings}
          onClose={() => setIssuedReceipt(null)}
          onVoid={handleVoidIssued}
        />
      )}
    </div>
    </div>
  );
};
