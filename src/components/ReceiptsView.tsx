import React, { useMemo, useState } from 'react';
import { Eye, FileText, Search } from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  formatBs,
  formatCurrencyValue,
  formatDateTime,
  formatKg,
} from '../lib/format';
import { loadTransactionItems, voidTransactionBatch } from '../lib/repository';
import {
  PAYMENT_METHOD_LABELS,
  type Transaction,
  type TransactionItem,
} from '../types/models';
import { ReceiptModal } from './ReceiptModal';

export const ReceiptsView: React.FC = () => {
  const {
    user,
    settings,
    transactions,
    materialsMap,
    balanceCurrency,
    currencyRates,
    showToast,
  } = useApp();
  const showSecondary = balanceCurrency !== 'BS';
  const [filter, setFilter] = useState<'todas' | 'compra' | 'venta' | 'anulada'>('todas');
  const [search, setSearch] = useState('');
  const [openingId, setOpeningId] = useState<string | null>(null);
  const [selected, setSelected] = useState<{ tx: Transaction; items: TransactionItem[] } | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return transactions.filter((tx) => {
      if (filter === 'compra' && tx.type !== 'compra') return false;
      if (filter === 'venta' && tx.type !== 'venta') return false;
      if (filter === 'anulada' && tx.status !== 'anulada') return false;
      if (!q) return true;
      return (
        tx.receiptNumber.toLowerCase().includes(q) ||
        tx.contactName.toLowerCase().includes(q) ||
        (tx.contactDocument || '').toLowerCase().includes(q)
      );
    });
  }, [transactions, filter, search]);

  const handleOpen = async (tx: Transaction) => {
    if (!user) return;
    setOpeningId(tx.id);
    try {
      const items = await loadTransactionItems(user.uid, tx.id);
      setSelected({ tx, items });
    } catch {
      showToast('No se pudo cargar el detalle de la boleta.', 'error');
    } finally {
      setOpeningId(null);
    }
  };

  const handleVoid = async (tx: Transaction, reason: string) => {
    if (!user) return;
    await voidTransactionBatch(user.uid, tx, materialsMap, reason);
    showToast(`Boleta ${tx.receiptNumber} anulada.`);
  };

  return (
    <div className="space-y-4">
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row gap-3 sm:items-center sm:justify-between">
        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto">
          {([
            ['todas', 'Todas'],
            ['compra', 'Compras'],
            ['venta', 'Ventas'],
            ['anulada', 'Anuladas'],
          ] as const).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setFilter(key)}
              className={`min-h-[38px] px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                filter === key
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <label className="relative flex-1 sm:max-w-xs">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar boleta o cliente..."
            className="w-full min-h-[42px] pl-9 pr-3 rounded-lg border border-slate-300 text-sm"
          />
        </label>
      </div>

      {filtered.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center">
          <FileText className="w-8 h-8 text-slate-300 mx-auto mb-3" />
          <h3 className="font-display text-2xl font-bold text-slate-900">Sin recibos para mostrar</h3>
          <p className="text-sm text-slate-500 mt-1">
            Las boletas emitidas desde Báscula Compra y Ventas aparecerán aquí.
          </p>
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4">Boleta</th>
                  <th className="py-3 px-4">Tipo · Estado</th>
                  <th className="py-3 px-4">Proveedor / Cliente</th>
                  <th className="py-3 px-4 text-right">Peso Neto</th>
                  <th className="py-3 px-4 text-right">Total Bs</th>
                  {showSecondary && (
                    <th className="py-3 px-4 text-right">Equiv. {balanceCurrency}</th>
                  )}
                  <th className="py-3 px-4 text-right">Acción</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filtered.map((tx) => (
                  <tr key={tx.id} className="hover:bg-slate-50 transition-colors">
                    <td className="py-3 px-4 whitespace-nowrap">
                      <div className="font-mono tabular-nums font-bold text-slate-900">
                        {tx.receiptNumber}
                      </div>
                      <div className="text-xs text-slate-500">{formatDateTime(tx.createdAt)}</div>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap text-xs">
                      <span
                        className={`font-semibold ${
                          tx.type === 'compra' ? 'text-[#C2410C]' : 'text-emerald-700'
                        }`}
                      >
                        {tx.type === 'compra' ? 'Compra' : 'Venta'}
                      </span>
                      <span className="mx-1.5 text-slate-300">·</span>
                      <span className={tx.status === 'anulada' ? 'text-red-700 font-semibold' : 'text-slate-600'}>
                        {tx.status === 'anulada' ? 'Anulada' : PAYMENT_METHOD_LABELS[tx.paymentMethod]}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-medium text-slate-900">{tx.contactName}</div>
                      {tx.contactDocument && (
                        <div className="text-xs font-mono text-slate-500">{tx.contactDocument}</div>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums font-medium whitespace-nowrap">
                      {formatKg(tx.totalNetKg)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums font-bold text-slate-900 whitespace-nowrap">
                      {formatBs(tx.totalBs)}
                    </td>
                    {showSecondary && (
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-600 whitespace-nowrap">
                        {formatCurrencyValue(tx.totalBs, balanceCurrency, currencyRates)}
                      </td>
                    )}
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <button
                        type="button"
                        disabled={openingId === tx.id}
                        onClick={() => handleOpen(tx)}
                        className="min-h-[38px] inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-900 hover:bg-slate-100 disabled:opacity-50"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>{openingId === tx.id ? '...' : 'Ver recibo'}</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {selected && settings && (
        <ReceiptModal
          transaction={selected.tx}
          items={selected.items}
          settings={settings}
          onClose={() => setSelected(null)}
          onVoid={handleVoid}
        />
      )}
    </div>
  );
};
