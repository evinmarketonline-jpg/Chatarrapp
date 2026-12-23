import React, { useMemo, useState } from 'react';
import {
  FileText,
  MessageCircle,
  Pencil,
  Phone,
  Plus,
  Search,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  formatDateTime,
  formatKg,
  formatUsd,
  round2,
  round3,
  sanitizePhoneForWhatsApp,
} from '../lib/format';
import { removeContact, upsertContact } from '../lib/repository';
import { LIMITS, type Contact, type ContactType } from '../types/models';

interface ContactStats {
  txCount: number;
  totalKg: number;
  totalUsd: number;
}

export const ContactsView: React.FC = () => {
  const { user, contacts, transactions, showToast } = useApp();
  const [filter, setFilter] = useState<'todos' | ContactType>('todos');
  const [search, setSearch] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<Contact | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<Contact | null>(null);
  const [historyContact, setHistoryContact] = useState<Contact | null>(null);

  const [name, setName] = useState('');
  const [type, setType] = useState<ContactType>('proveedor');
  const [documentId, setDocumentId] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const statsByContact = useMemo(() => {
    const map: Record<string, ContactStats> = {};
    for (const tx of transactions) {
      if (tx.status !== 'completada' || !tx.contactId) continue;
      if (!map[tx.contactId]) {
        map[tx.contactId] = { txCount: 0, totalKg: 0, totalUsd: 0 };
      }
      map[tx.contactId].txCount += 1;
      map[tx.contactId].totalKg = round3(map[tx.contactId].totalKg + tx.totalNetKg);
      map[tx.contactId].totalUsd = round2(map[tx.contactId].totalUsd + tx.totalUsd);
    }
    return map;
  }, [transactions]);

  const counts = useMemo(() => {
    let proveedores = 0;
    let clientes = 0;
    for (const c of contacts) {
      if (c.type === 'proveedor' || c.type === 'ambos') proveedores += 1;
      if (c.type === 'cliente' || c.type === 'ambos') clientes += 1;
    }
    return { total: contacts.length, proveedores, clientes };
  }, [contacts]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return contacts.filter((c) => {
      if (filter === 'proveedor' && c.type !== 'proveedor' && c.type !== 'ambos') return false;
      if (filter === 'cliente' && c.type !== 'cliente' && c.type !== 'ambos') return false;
      if (filter === 'ambos' && c.type !== 'ambos') return false;
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        (c.documentId || '').toLowerCase().includes(q) ||
        (c.phone || '').toLowerCase().includes(q) ||
        (c.address || '').toLowerCase().includes(q)
      );
    });
  }, [contacts, filter, search]);

  const contactTransactions = useMemo(() => {
    if (!historyContact) return [];
    return transactions.filter((tx) => tx.contactId === historyContact.id);
  }, [transactions, historyContact]);

  const openNew = (defaultType: ContactType = 'proveedor') => {
    setEditing(null);
    setName('');
    setType(defaultType);
    setDocumentId('');
    setPhone('');
    setAddress('');
    setNotes('');
    setFormError(null);
    setShowForm(true);
  };

  const openEdit = (c: Contact) => {
    setEditing(c);
    setName(c.name);
    setType(c.type);
    setDocumentId(c.documentId || '');
    setPhone(c.phone || '');
    setAddress(c.address || '');
    setNotes(c.notes || '');
    setFormError(null);
    setShowForm(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    if (!name.trim()) {
      setFormError('Ingresa el nombre o razón social.');
      return;
    }
    setSaving(true);
    setFormError(null);
    try {
      await upsertContact(user.uid, {
        id: editing?.id,
        name,
        type,
        documentId,
        phone,
        address,
        notes,
      });
      showToast(editing ? 'Datos actualizados correctamente.' : 'Contacto guardado en el directorio.');
      setShowForm(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'No se pudo guardar el contacto.');
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!confirmDelete) return;
    setDeleting(true);
    try {
      await removeContact(confirmDelete.id);
      showToast(`${confirmDelete.name} eliminado.`);
      setConfirmDelete(null);
    } catch {
      showToast('No se pudo eliminar el contacto.', 'error');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* KPI Summary */}
      <div className="grid grid-cols-3 gap-3 sm:gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs font-medium text-slate-500">Total registrados</div>
          <div className="font-mono tabular-nums text-2xl sm:text-3xl font-bold text-slate-900 mt-1">
            {counts.total}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs font-medium text-slate-500">Proveedores</div>
          <div className="font-mono tabular-nums text-2xl sm:text-3xl font-bold text-[#C2410C] mt-1">
            {counts.proveedores}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs font-medium text-slate-500">Clientes / Fundidoras</div>
          <div className="font-mono tabular-nums text-2xl sm:text-3xl font-bold text-emerald-700 mt-1">
            {counts.clientes}
          </div>
        </div>
      </div>

      {/* Filter & Actions Toolbar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col lg:flex-row gap-3 lg:items-center lg:justify-between">
        <div className="flex flex-col sm:flex-row sm:items-center gap-3 flex-1">
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto w-fit max-w-full">
            {([
              ['todos', 'Todos'],
              ['proveedor', 'Proveedores'],
              ['cliente', 'Clientes'],
              ['ambos', 'Ambos'],
            ] as const).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setFilter(key)}
                className={`min-h-[38px] px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  filter === key ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <label className="relative flex-1 min-w-[200px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar nombre, RIF, teléfono o dirección..."
              className="w-full min-h-[42px] pl-9 pr-3 rounded-lg border border-slate-300 text-sm"
            />
          </label>
        </div>

        <button
          type="button"
          onClick={() => openNew(filter === 'cliente' ? 'cliente' : 'proveedor')}
          className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-lg bg-[#C2410C] px-4 py-2 text-sm font-semibold text-white hover:bg-orange-800 whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>Nuevo registro</span>
        </button>
      </div>

      {/* Directory Grid */}
      {filtered.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center">
          <Users className="w-8 h-8 text-slate-300 mx-auto mb-3" />
          <h3 className="font-display text-2xl font-bold text-slate-900">
            {contacts.length === 0 ? 'Directorio vacío' : 'Sin resultados'}
          </h3>
          <p className="text-sm text-slate-500 mt-1 mb-5">
            {contacts.length === 0
              ? 'Guarda los datos de tus clientes, fundidoras y proveedores frecuentes para usarlos al instante en la báscula.'
              : 'Prueba ajustando el filtro o la búsqueda.'}
          </p>
          {contacts.length === 0 && (
            <button
              type="button"
              onClick={() => openNew('proveedor')}
              className="min-h-[44px] inline-flex items-center gap-2 rounded-lg bg-[#0F172A] px-5 py-2.5 text-sm font-semibold text-white hover:bg-slate-800"
            >
              <Plus className="w-4 h-4" />
              <span>Registrar primer contacto</span>
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map((c) => {
            const wa = sanitizePhoneForWhatsApp(c.phone);
            const stats = statsByContact[c.id];
            const typeLabel =
              c.type === 'ambos'
                ? 'Cliente y Proveedor'
                : c.type === 'proveedor'
                  ? 'Proveedor / Reciclador'
                  : 'Cliente / Fundidora';
            const typeColor =
              c.type === 'proveedor'
                ? 'text-[#C2410C]'
                : c.type === 'cliente'
                  ? 'text-emerald-700'
                  : 'text-slate-800';

            return (
              <div
                key={c.id}
                className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col justify-between gap-3"
              >
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="font-semibold text-base text-slate-900 truncate">{c.name}</h3>
                      <p className="text-xs text-slate-500 mt-0.5">
                        <span className={`font-semibold ${typeColor}`}>{typeLabel}</span>
                        {c.documentId && (
                          <>
                            <span className="mx-1.5 text-slate-300">·</span>
                            <span className="font-mono">{c.documentId}</span>
                          </>
                        )}
                      </p>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => openEdit(c)}
                        aria-label={`Editar ${c.name}`}
                        className="min-h-[38px] min-w-[38px] inline-flex items-center justify-center rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-100"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDelete(c)}
                        aria-label={`Eliminar ${c.name}`}
                        className="min-h-[38px] min-w-[38px] inline-flex items-center justify-center rounded-lg border border-slate-200 text-slate-500 hover:text-red-700 hover:bg-red-50"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {(c.phone || c.address || c.notes) && (
                    <div className="text-xs text-slate-600 space-y-1 pt-2 border-t border-slate-100">
                      {c.phone && <div className="font-mono text-slate-800">{c.phone}</div>}
                      {c.address && <div>{c.address}</div>}
                      {c.notes && <div className="text-slate-500">{c.notes}</div>}
                    </div>
                  )}

                  {stats && stats.txCount > 0 && (
                    <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs font-mono tabular-nums text-slate-600">
                      <span>
                        {stats.txCount} {stats.txCount === 1 ? 'boleta' : 'boletas'} · {formatKg(stats.totalKg)}
                      </span>
                      <span className="font-bold text-slate-900">{formatUsd(stats.totalUsd)}</span>
                    </div>
                  )}
                </div>

                {/* Quick Contact Actions */}
                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100">
                  {c.phone && (
                    <a
                      href={`tel:${c.phone.replace(/[^\d+]/g, '')}`}
                      className="min-h-[38px] inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      <Phone className="w-3.5 h-3.5" />
                      <span>Llamar</span>
                    </a>
                  )}
                  {wa && (
                    <a
                      href={`https://wa.me/${wa}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-h-[38px] inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 text-xs font-semibold text-emerald-800 hover:bg-emerald-100"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      <span>WhatsApp</span>
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={() => setHistoryContact(c)}
                    className="min-h-[38px] inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 ml-auto"
                  >
                    <FileText className="w-3.5 h-3.5" />
                    <span>Historial</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Create / Edit Modal */}
      {showForm && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 p-0 sm:p-4">
          <form
            onSubmit={handleSave}
            className="w-full max-w-md bg-white sm:rounded-xl border border-slate-200 p-5 space-y-3.5 max-h-[92vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-2xl font-bold text-slate-900">
                {editing ? 'Editar cliente / proveedor' : 'Registrar cliente / proveedor'}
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
              <span className="text-xs font-semibold text-slate-700">Nombre o razón social *</span>
              <input
                type="text"
                required
                autoFocus
                maxLength={LIMITS.contactName}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ej: Metales del Centro C.A. o Juan Pérez"
                className="mt-1 w-full min-h-[44px] rounded-lg border border-slate-300 px-3 text-sm"
              />
            </label>

            <div className="grid grid-cols-2 gap-3">
              <label className="block">
                <span className="text-xs font-semibold text-slate-700">Tipo *</span>
                <select
                  value={type}
                  onChange={(e) => setType(e.target.value as ContactType)}
                  className="mt-1 w-full min-h-[44px] rounded-lg border border-slate-300 bg-white px-3 text-sm"
                >
                  <option value="proveedor">Proveedor / Reciclador</option>
                  <option value="cliente">Cliente / Fundidora</option>
                  <option value="ambos">Ambos</option>
                </select>
              </label>
              <label className="block">
                <span className="text-xs font-semibold text-slate-700">Cédula / RIF</span>
                <input
                  type="text"
                  maxLength={LIMITS.documentId}
                  value={documentId}
                  onChange={(e) => setDocumentId(e.target.value)}
                  placeholder="V-12345678 / J-..."
                  className="mt-1 w-full min-h-[44px] rounded-lg border border-slate-300 px-3 font-mono text-sm"
                />
              </label>
            </div>

            <label className="block">
              <span className="text-xs font-semibold text-slate-700">Teléfono / WhatsApp</span>
              <input
                type="tel"
                maxLength={LIMITS.phone}
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="0414-0000000"
                className="mt-1 w-full min-h-[44px] rounded-lg border border-slate-300 px-3 font-mono text-sm"
              />
            </label>

            <label className="block">
              <span className="text-xs font-semibold text-slate-700">Dirección</span>
              <input
                type="text"
                maxLength={LIMITS.address}
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Zona, calle o ciudad"
                className="mt-1 w-full min-h-[44px] rounded-lg border border-slate-300 px-3 text-sm"
              />
            </label>

            <label className="block">
              <span className="text-xs font-semibold text-slate-700">Notas / Datos de pago</span>
              <textarea
                rows={2}
                maxLength={LIMITS.notes}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Banco, Pago Móvil, materiales que entrega o compra..."
                className="mt-1 w-full rounded-lg border border-slate-300 p-3 text-sm resize-none"
              />
            </label>

            {formError && (
              <div className="text-xs font-semibold text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                {formError}
              </div>
            )}

            <div className="grid grid-cols-2 gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="min-h-[46px] rounded-lg border border-slate-300 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={saving}
                className="min-h-[46px] rounded-lg bg-[#C2410C] text-sm font-semibold text-white hover:bg-orange-800 disabled:opacity-60"
              >
                {saving ? 'Guardando...' : editing ? 'Actualizar datos' : 'Guardar registro'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Confirm Delete Modal */}
      {confirmDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-sm bg-white rounded-xl border border-slate-200 p-5 space-y-4">
            <h3 className="font-display text-2xl font-bold text-slate-900">¿Eliminar contacto?</h3>
            <p className="text-sm text-slate-600">
              Se eliminará a <strong>{confirmDelete.name}</strong> del directorio. Las boletas emitidas anteriormente se conservarán intactas.
            </p>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setConfirmDelete(null)}
                className="min-h-[44px] rounded-lg border border-slate-300 text-sm font-semibold text-slate-700"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={handleConfirmDelete}
                className="min-h-[44px] rounded-lg bg-red-700 text-sm font-semibold text-white hover:bg-red-800 disabled:opacity-60"
              >
                {deleting ? 'Eliminando...' : 'Eliminar'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* History Modal */}
      {historyContact && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 p-0 sm:p-4">
          <div className="w-full max-w-lg bg-white sm:rounded-xl border border-slate-200 max-h-[85vh] flex flex-col overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
              <div className="min-w-0">
                <h3 className="font-display text-2xl font-bold text-slate-900 truncate">
                  {historyContact.name}
                </h3>
                <p className="text-xs text-slate-500">Historial de boletas asociadas</p>
              </div>
              <button
                type="button"
                aria-label="Cerrar historial"
                onClick={() => setHistoryContact(null)}
                className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-lg hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
              {contactTransactions.length === 0 ? (
                <div className="p-8 text-center text-sm text-slate-500">
                  Aún no hay boletas registradas con este contacto.
                </div>
              ) : (
                contactTransactions.map((tx) => (
                  <div key={tx.id} className="px-5 py-3.5 flex items-center justify-between gap-3">
                    <div>
                      <div className="text-sm font-semibold text-slate-900 font-mono">
                        {tx.receiptNumber}{' '}
                        <span
                          className={`font-sans text-xs ${
                            tx.type === 'compra' ? 'text-[#C2410C]' : 'text-emerald-700'
                          }`}
                        >
                          · {tx.type === 'compra' ? 'Compra' : 'Venta'}
                        </span>
                        {tx.status === 'anulada' && (
                          <span className="font-sans text-xs text-red-700"> · Anulada</span>
                        )}
                      </div>
                      <div className="text-xs text-slate-500">{formatDateTime(tx.createdAt)}</div>
                    </div>
                    <div className="text-right font-mono tabular-nums">
                      <div className="text-sm font-bold text-slate-900">{formatUsd(tx.totalUsd)}</div>
                      <div className="text-xs text-slate-500">{formatKg(tx.totalNetKg)}</div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
