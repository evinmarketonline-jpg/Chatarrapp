import {
  formatReceiptNumber,
  makeSafeId,
  round2,
  round3,
  STARTER_MATERIALS,
  toDateObj,
} from './format';
import { loadTicketConfig, saveTicketConfig, type TicketConfig } from './ticketConfig';
import {
  LIMITS,
  type BusinessSettings,
  type Contact,
  type ContactType,
  type CurrencyCode,
  type DailyClosure,
  type DailyClosureMaterialRow,
  type DailyClosurePaymentRow,
  type DraftLineItem,
  type Expense,
  type ExpenseCategory,
  type ExpenseFlowType,
  type Material,
  type MaterialCategory,
  type PaymentMethod,
  type Transaction,
  type TransactionItem,
  type TransactionType,
  type UserProfile,
} from '../types/models';

export const LOCAL_OWNER_ID = 'local-device';

const KEYS = {
  settings: 'chatarraapp_local_settings',
  materials: 'chatarraapp_local_materials',
  contacts: 'chatarraapp_local_contacts',
  transactions: 'chatarraapp_local_transactions',
  itemsByTx: 'chatarraapp_local_tx_items',
  expenses: 'chatarraapp_local_expenses',
  closures: 'chatarraapp_local_closures',
  seeded: 'chatarraapp_local_initialized',
} as const;

export interface LocalSnapshot {
  settings: BusinessSettings;
  materials: Material[];
  contacts: Contact[];
  transactions: Transaction[];
  expenses: Expense[];
  closures: DailyClosure[];
}

type Listener = () => void;
const listeners = new Set<Listener>();

function emitChange(): void {
  for (const listener of listeners) {
    listener();
  }
}

export function subscribeLocalData(listener: Listener): () => void {
  listeners.add(listener);
  const onStorage = (e: StorageEvent) => {
    if (e.key && e.key.startsWith('chatarraapp_local_')) {
      listener();
    }
  };
  window.addEventListener('storage', onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener('storage', onStorage);
  };
}

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJson(key: string, value: unknown): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    throw new Error('No hay suficiente espacio de almacenamiento local en el equipo.');
  }
}

function readItemsMap(): Record<string, TransactionItem[]> {
  return readJson<Record<string, TransactionItem[]>>(KEYS.itemsByTx, {});
}

export function createDefaultSettings(): BusinessSettings {
  return {
    businessName: 'ChatarraApp Patio Central',
    rif: '',
    address: '',
    phone: '',
    exchangeRateBsPerUsd: 90,
    exchangeRateBsPerEur: 0,
    exchangeRateBsPerUsdt: 0,
    cashOpeningUsd: 0,
    cashOpeningBs: 0,
    nextReceiptNumber: 1,
    nextClosureNumber: 1,
    ownerId: LOCAL_OWNER_ID,
    updatedAt: new Date().toISOString(),
  };
}

function buildStarterMaterials(rate = 90): Material[] {
  const now = new Date().toISOString();
  const safeRate = rate > 0 ? rate : 90;
  return STARTER_MATERIALS.map((seed) => {
    const buyPriceBs = round2(seed.buyPriceUsd * safeRate);
    const sellPriceBs = round2(seed.sellPriceUsd * safeRate);
    return {
      id: makeSafeId(seed.id),
      name: seed.name.slice(0, LIMITS.materialName),
      category: seed.category,
      buyPriceUsd: seed.buyPriceUsd,
      sellPriceUsd: seed.sellPriceUsd,
      buyPriceBs,
      sellPriceBs,
      stockKg: 0,
      avgCostUsd: seed.buyPriceUsd,
      avgCostBs: buyPriceBs,
      active: true,
      ...(seed.imageKey ? { imageKey: seed.imageKey } : {}),
      ownerId: LOCAL_OWNER_ID,
      createdAt: now,
      updatedAt: now,
    };
  });
}

export function initializeLocalWorkspace(): LocalSnapshot {
  const alreadyInit = window.localStorage.getItem(KEYS.seeded) === '1';

  let settings = readJson<BusinessSettings | null>(KEYS.settings, null);
  if (!settings || typeof settings !== 'object') {
    settings = createDefaultSettings();
    writeJson(KEYS.settings, settings);
  } else if (settings.nextClosureNumber === undefined) {
    settings = { ...settings, nextClosureNumber: 1 };
    writeJson(KEYS.settings, settings);
  }

  let materials = readJson<Material[]>(KEYS.materials, []);
  if (!Array.isArray(materials)) materials = [];

  if (!alreadyInit && materials.length === 0) {
    materials = buildStarterMaterials(settings.exchangeRateBsPerUsd || 90);
    writeJson(KEYS.materials, materials);
  } else if (materials.length > 0) {
    // Freeze native Bs prices once on legacy records so exchange-rate edits never alter stored prices automatically.
    const freezeRate = settings.exchangeRateBsPerUsd || 90;
    let migrated = false;
    const nextMaterials = materials.map((m) => {
      if (
        m &&
        (typeof m.buyPriceBs !== 'number' ||
          typeof m.sellPriceBs !== 'number' ||
          typeof m.avgCostBs !== 'number')
      ) {
        migrated = true;
        const buyPriceBs =
          typeof m.buyPriceBs === 'number' && Number.isFinite(m.buyPriceBs)
            ? round2(m.buyPriceBs)
            : round2((m.buyPriceUsd || 0) * freezeRate);
        const sellPriceBs =
          typeof m.sellPriceBs === 'number' && Number.isFinite(m.sellPriceBs)
            ? round2(m.sellPriceBs)
            : round2((m.sellPriceUsd || 0) * freezeRate);
        const avgCostBs =
          typeof m.avgCostBs === 'number' && Number.isFinite(m.avgCostBs)
            ? round2(m.avgCostBs)
            : round2((m.avgCostUsd || m.buyPriceUsd || 0) * freezeRate);
        return { ...m, buyPriceBs, sellPriceBs, avgCostBs };
      }
      return m;
    });
    if (migrated) {
      materials = nextMaterials;
      writeJson(KEYS.materials, materials);
    }
  }

  if (!alreadyInit) {
    window.localStorage.setItem(KEYS.seeded, '1');
  }

  return loadLocalSnapshot();
}

export function loadLocalSnapshot(): LocalSnapshot {
  const settings = readJson<BusinessSettings | null>(KEYS.settings, null) || createDefaultSettings();
  const materials = readJson<Material[]>(KEYS.materials, [])
    .filter((m) => m && typeof m.id === 'string')
    .sort((a, b) => a.name.localeCompare(b.name, 'es'));
  const contacts = readJson<Contact[]>(KEYS.contacts, [])
    .filter((c) => c && typeof c.id === 'string')
    .sort((a, b) => a.name.localeCompare(b.name, 'es'));
  const transactions = readJson<Transaction[]>(KEYS.transactions, [])
    .filter((t) => t && typeof t.id === 'string')
    .sort((a, b) => toDateObj(b.createdAt).getTime() - toDateObj(a.createdAt).getTime());
  const expenses = readJson<Expense[]>(KEYS.expenses, [])
    .filter((e) => e && typeof e.id === 'string')
    .sort((a, b) => toDateObj(b.createdAt).getTime() - toDateObj(a.createdAt).getTime());
  const closures = readJson<DailyClosure[]>(KEYS.closures, [])
    .filter((c) => c && typeof c.id === 'string')
    .sort((a, b) => toDateObj(b.createdAt).getTime() - toDateObj(a.createdAt).getTime());

  return { settings, materials, contacts, transactions, expenses, closures };
}

export async function ensureUserAndSettings(): Promise<{ profile: UserProfile; settings: BusinessSettings }> {
  const snap = initializeLocalWorkspace();
  return {
    profile: {
      id: LOCAL_OWNER_ID,
      displayName: 'Equipo Local',
      email: '',
      role: 'admin',
      ownerId: LOCAL_OWNER_ID,
    },
    settings: snap.settings,
  };
}

export async function updateBusinessSettings(
  _uid: string,
  patch: Partial<
    Pick<
      BusinessSettings,
      | 'businessName'
      | 'rif'
      | 'address'
      | 'phone'
      | 'exchangeRateBsPerUsd'
      | 'exchangeRateBsPerEur'
      | 'exchangeRateBsPerUsdt'
      | 'cashOpeningUsd'
      | 'cashOpeningBs'
      | 'nextReceiptNumber'
      | 'nextClosureNumber'
    >
  >,
  current: BusinessSettings
): Promise<BusinessSettings> {
  const nextRate =
    patch.exchangeRateBsPerUsd !== undefined
      ? Number(patch.exchangeRateBsPerUsd)
      : current.exchangeRateBsPerUsd;

  const clampedRate = Math.max(
    0.01,
    Math.min(1000000, Number.isFinite(nextRate) ? round2(nextRate) : current.exchangeRateBsPerUsd)
  );

  const rawEur =
    patch.exchangeRateBsPerEur !== undefined
      ? Number(patch.exchangeRateBsPerEur)
      : (current.exchangeRateBsPerEur ?? 0);
  const clampedEur = Math.max(
    0,
    Math.min(1000000, Number.isFinite(rawEur) ? round2(rawEur) : (current.exchangeRateBsPerEur ?? 0))
  );

  const rawUsdt =
    patch.exchangeRateBsPerUsdt !== undefined
      ? Number(patch.exchangeRateBsPerUsdt)
      : (current.exchangeRateBsPerUsdt ?? 0);
  const clampedUsdt = Math.max(
    0,
    Math.min(1000000, Number.isFinite(rawUsdt) ? round2(rawUsdt) : (current.exchangeRateBsPerUsdt ?? 0))
  );

  const nowIso = new Date().toISOString();
  const rateWasAdjusted =
    patch.exchangeRateBsPerUsd !== undefined ||
    patch.exchangeRateBsPerEur !== undefined ||
    patch.exchangeRateBsPerUsdt !== undefined;

  const updated: BusinessSettings = {
    ...current,
    businessName:
      (patch.businessName ?? current.businessName).trim().slice(0, LIMITS.businessName) ||
      'ChatarraApp',
    rif: (patch.rif ?? current.rif ?? '').trim().slice(0, LIMITS.rif),
    address: (patch.address ?? current.address ?? '').trim().slice(0, LIMITS.address),
    phone: (patch.phone ?? current.phone ?? '').trim().slice(0, LIMITS.phone),
    exchangeRateBsPerUsd: clampedRate,
    exchangeRateBsPerEur: clampedEur,
    exchangeRateBsPerUsdt: clampedUsdt,
    exchangeRateUpdatedAt: rateWasAdjusted ? nowIso : current.exchangeRateUpdatedAt,
    cashOpeningUsd: Math.max(0, round2(Number(patch.cashOpeningUsd ?? current.cashOpeningUsd) || 0)),
    cashOpeningBs: Math.max(0, round2(Number(patch.cashOpeningBs ?? current.cashOpeningBs) || 0)),
    nextReceiptNumber: Math.max(
      1,
      Math.floor(Number(patch.nextReceiptNumber ?? current.nextReceiptNumber) || 1)
    ),
    nextClosureNumber: Math.max(
      1,
      Math.floor(Number(patch.nextClosureNumber ?? current.nextClosureNumber ?? 1) || 1)
    ),
    ownerId: LOCAL_OWNER_ID,
    updatedAt: nowIso,
  };

  writeJson(KEYS.settings, updated);
  emitChange();
  return updated;
}

export async function seedStarterMaterials(_uid: string): Promise<void> {
  const settings = readJson<BusinessSettings | null>(KEYS.settings, null) || createDefaultSettings();
  const existing = readJson<Material[]>(KEYS.materials, []);
  const seeded = buildStarterMaterials(settings.exchangeRateBsPerUsd || 90);
  writeJson(KEYS.materials, [...existing, ...seeded]);
  emitChange();
}

export async function upsertMaterial(
  _uid: string,
  input: {
    id?: string;
    name: string;
    category: MaterialCategory;
    buyPriceBs?: number;
    sellPriceBs?: number;
    buyPriceUsd?: number;
    sellPriceUsd?: number;
    stockKg?: number;
    avgCostUsd?: number;
    avgCostBs?: number;
    active: boolean;
    imageKey?: string;
  },
  existing?: Material
): Promise<string> {
  const cleanName = input.name.trim().slice(0, LIMITS.materialName);
  if (!cleanName) throw new Error('El nombre del material es obligatorio.');
  const settings = readJson<BusinessSettings | null>(KEYS.settings, null) || createDefaultSettings();
  const safeRate = Math.max(0.01, settings.exchangeRateBsPerUsd || 90);

  const buyPriceBs =
    input.buyPriceBs !== undefined
      ? Math.max(0, Math.min(100000000, round2(Number(input.buyPriceBs) || 0)))
      : Math.max(0, round2((Number(input.buyPriceUsd) || 0) * safeRate));
  const sellPriceBs =
    input.sellPriceBs !== undefined
      ? Math.max(0, Math.min(100000000, round2(Number(input.sellPriceBs) || 0)))
      : Math.max(0, round2((Number(input.sellPriceUsd) || 0) * safeRate));

  const buyPriceUsd =
    input.buyPriceUsd !== undefined
      ? Math.max(0, Math.min(100000, round2(Number(input.buyPriceUsd) || 0)))
      : round2(buyPriceBs / safeRate);
  const sellPriceUsd =
    input.sellPriceUsd !== undefined
      ? Math.max(0, Math.min(100000, round2(Number(input.sellPriceUsd) || 0)))
      : round2(sellPriceBs / safeRate);
  const now = new Date().toISOString();

  const list = readJson<Material[]>(KEYS.materials, []);

  if (existing && input.id) {
    const stockKg =
      input.stockKg !== undefined ? Math.max(0, round3(Number(input.stockKg) || 0)) : existing.stockKg;
    const avgCostBs =
      input.avgCostBs !== undefined
        ? Math.max(0, round2(Number(input.avgCostBs) || 0))
        : typeof existing.avgCostBs === 'number'
        ? existing.avgCostBs
        : round2((existing.avgCostUsd || 0) * safeRate);
    const avgCostUsd =
      input.avgCostUsd !== undefined
        ? Math.max(0, round2(Number(input.avgCostUsd) || 0))
        : existing.avgCostUsd;

    const updated = list.map((m) =>
      m.id === input.id
        ? {
            ...m,
            name: cleanName,
            category: input.category,
            buyPriceBs,
            sellPriceBs,
            buyPriceUsd,
            sellPriceUsd,
            stockKg,
            avgCostBs,
            avgCostUsd,
            active: input.active,
            ...(input.imageKey !== undefined ? { imageKey: input.imageKey.slice(0, 40) } : {}),
            updatedAt: now,
          }
        : m
    );
    writeJson(KEYS.materials, updated);
    emitChange();
    return input.id;
  }

  const newId = makeSafeId('mat');
  const stockKg = Math.max(0, round3(Number(input.stockKg) || 0));
  const created: Material = {
    id: newId,
    name: cleanName,
    category: input.category,
    buyPriceBs,
    sellPriceBs,
    buyPriceUsd,
    sellPriceUsd,
    stockKg,
    avgCostBs: buyPriceBs,
    avgCostUsd: buyPriceUsd,
    active: input.active,
    ...(input.imageKey ? { imageKey: input.imageKey.slice(0, 40) } : {}),
    ownerId: LOCAL_OWNER_ID,
    createdAt: now,
    updatedAt: now,
  };
  writeJson(KEYS.materials, [...list, created]);
  emitChange();
  return newId;
}

export async function removeMaterial(id: string): Promise<void> {
  const list = readJson<Material[]>(KEYS.materials, []);
  writeJson(
    KEYS.materials,
    list.filter((m) => m.id !== id)
  );
  emitChange();
}

export async function upsertContact(
  _uid: string,
  input: {
    id?: string;
    name: string;
    type: ContactType;
    documentId?: string;
    phone?: string;
    address?: string;
    notes?: string;
  }
): Promise<string> {
  const name = input.name.trim().slice(0, LIMITS.contactName);
  if (!name) throw new Error('El nombre es obligatorio.');
  const payload = {
    name,
    type: input.type,
    documentId: (input.documentId || '').trim().slice(0, LIMITS.documentId),
    phone: (input.phone || '').trim().slice(0, LIMITS.phone),
    address: (input.address || '').trim().slice(0, LIMITS.address),
    notes: (input.notes || '').trim().slice(0, LIMITS.notes),
  };
  const now = new Date().toISOString();
  const list = readJson<Contact[]>(KEYS.contacts, []);

  if (input.id) {
    const updated = list.map((c) =>
      c.id === input.id ? { ...c, ...payload, updatedAt: now } : c
    );
    writeJson(KEYS.contacts, updated);
    emitChange();
    return input.id;
  }

  const newId = makeSafeId('con');
  const created: Contact = {
    id: newId,
    ...payload,
    ownerId: LOCAL_OWNER_ID,
    createdAt: now,
    updatedAt: now,
  };
  writeJson(KEYS.contacts, [...list, created]);
  emitChange();
  return newId;
}

export async function removeContact(id: string): Promise<void> {
  const list = readJson<Contact[]>(KEYS.contacts, []);
  writeJson(
    KEYS.contacts,
    list.filter((c) => c.id !== id)
  );
  emitChange();
}

export async function saveTransactionBatch(params: {
  uid: string;
  type: TransactionType;
  settings: BusinessSettings;
  exchangeRate: number;
  contact?: Contact | null;
  contactName: string;
  contactDocument?: string;
  contactPhone?: string;
  paymentMethod: PaymentMethod;
  notes?: string;
  lines: DraftLineItem[];
  materialsMap: Record<string, Material>;
}): Promise<{ transaction: Transaction; items: TransactionItem[] }> {
  const {
    type,
    settings,
    exchangeRate,
    contact,
    contactName,
    contactDocument,
    contactPhone,
    paymentMethod,
    notes,
    lines,
    materialsMap,
  } = params;

  if (lines.length === 0) {
    throw new Error('Agrega al menos un material a la boleta.');
  }

  const now = new Date().toISOString();
  const txId = makeSafeId('tx');
  const receiptNumber = formatReceiptNumber(settings.nextReceiptNumber || 1, type);
  const safeRate = Math.max(0.01, round2(exchangeRate));

  let totalNetKg = 0;
  let totalBs = 0;
  let totalUsd = 0;
  let totalCostUsd = 0;

  const builtItems: TransactionItem[] = [];
  const stockAgg: Record<
    string,
    {
      deltaKg: number;
      addedCostUsd: number;
      addedCostBs: number;
      currentStock: number;
      currentAvg: number;
      currentAvgBs: number;
    }
  > = {};

  for (const line of lines) {
    const netKg = round3(Math.max(0, line.grossKg - line.tareKg));
    if (netKg <= 0) {
      throw new Error(`El peso neto de ${line.materialName} debe ser mayor a 0 kg.`);
    }
    const unitPriceBs =
      typeof line.unitPriceBs === 'number' && Number.isFinite(line.unitPriceBs)
        ? round2(Math.max(0, line.unitPriceBs))
        : round2(Math.max(0, line.unitPriceUsd) * safeRate);
    const unitPriceUsd =
      typeof line.unitPriceBs === 'number' && Number.isFinite(line.unitPriceBs)
        ? round2(unitPriceBs / safeRate)
        : round2(Math.max(0, line.unitPriceUsd));
    const subtotalBs = round2(netKg * unitPriceBs);
    const subtotalUsd = round2(subtotalBs / safeRate);

    const mat = materialsMap[line.materialId];
    const matAvgBs =
      typeof mat?.avgCostBs === 'number' && Number.isFinite(mat.avgCostBs)
        ? mat.avgCostBs
        : round2((mat?.avgCostUsd ?? line.unitCostUsd ?? 0) * safeRate);
    const unitCostUsd =
      type === 'compra' ? unitPriceUsd : round2(mat?.avgCostUsd ?? line.unitCostUsd ?? 0);
    const lineCostUsd = round2(netKg * unitCostUsd);

    totalNetKg += netKg;
    totalBs += subtotalBs;
    totalUsd += subtotalUsd;
    totalCostUsd += lineCostUsd;

    if (mat) {
      if (!stockAgg[mat.id]) {
        stockAgg[mat.id] = {
          deltaKg: 0,
          addedCostUsd: 0,
          addedCostBs: 0,
          currentStock: mat.stockKg,
          currentAvg: mat.avgCostUsd,
          currentAvgBs: matAvgBs,
        };
      }
      if (type === 'compra') {
        stockAgg[mat.id].deltaKg += netKg;
        stockAgg[mat.id].addedCostUsd += subtotalUsd;
        stockAgg[mat.id].addedCostBs += subtotalBs;
      } else {
        stockAgg[mat.id].deltaKg -= netKg;
      }
    }

    builtItems.push({
      id: makeSafeId('itm'),
      transactionId: txId,
      materialId: line.materialId,
      materialName: line.materialName.slice(0, LIMITS.materialName),
      category: line.category.slice(0, 40),
      grossKg: round3(line.grossKg),
      tareKg: round3(line.tareKg),
      netKg,
      unitPriceUsd,
      unitPriceBs,
      unitCostUsd,
      subtotalUsd,
      subtotalBs,
      ownerId: LOCAL_OWNER_ID,
      createdAt: now,
    });
  }

  if (type === 'venta') {
    for (const [matId, agg] of Object.entries(stockAgg)) {
      if (agg.currentStock + agg.deltaKg < -0.001) {
        const matName = materialsMap[matId]?.name || 'material';
        throw new Error(
          `Inventario insuficiente para ${matName}. Disponible: ${round2(agg.currentStock)} kg.`
        );
      }
    }
  }

  totalNetKg = round3(totalNetKg);
  totalBs = round2(totalBs);
  totalUsd = round2(totalUsd);
  totalCostUsd = round2(totalCostUsd);
  const profitUsd = type === 'venta' ? round2(totalUsd - totalCostUsd) : 0;

  const cleanContactName = (
    contact?.name ||
    contactName ||
    (type === 'compra' ? 'Cliente de paso' : 'Comprador mayorista')
  )
    .trim()
    .slice(0, LIMITS.contactName);
  const cleanDoc = (contact?.documentId || contactDocument || '').trim().slice(0, LIMITS.documentId);
  const cleanPhone = (contact?.phone || contactPhone || '').trim().slice(0, LIMITS.phone);
  const cleanNotes = (notes || '').trim().slice(0, LIMITS.notes);

  const transaction: Transaction = {
    id: txId,
    receiptNumber,
    type,
    status: 'completada',
    contactId: contact?.id,
    contactName: cleanContactName,
    contactDocument: cleanDoc,
    contactPhone: cleanPhone,
    exchangeRate: safeRate,
    totalNetKg,
    totalUsd,
    totalBs,
    totalCostUsd,
    profitUsd,
    paymentMethod,
    notes: cleanNotes,
    itemCount: builtItems.length,
    ownerId: LOCAL_OWNER_ID,
    createdAt: now,
    updatedAt: now,
  };

  // Persist atomically across local keys
  const txs = readJson<Transaction[]>(KEYS.transactions, []);
  writeJson(KEYS.transactions, [transaction, ...txs]);

  const itemsMap = readItemsMap();
  itemsMap[txId] = builtItems;
  writeJson(KEYS.itemsByTx, itemsMap);

  const currentMaterials = readJson<Material[]>(KEYS.materials, []);
  const nextMaterials = currentMaterials.map((mat) => {
    const agg = stockAgg[mat.id];
    if (!agg) return mat;
    const nextStock = Math.max(0, round3(agg.currentStock + agg.deltaKg));
    let nextAvg = agg.currentAvg;
    let nextAvgBs = agg.currentAvgBs;
    if (type === 'compra' && nextStock > 0) {
      const prevVal = agg.currentStock * agg.currentAvg;
      nextAvg = round2((prevVal + agg.addedCostUsd) / nextStock);
      const prevValBs = agg.currentStock * agg.currentAvgBs;
      nextAvgBs = round2((prevValBs + agg.addedCostBs) / nextStock);
    }
    return {
      ...mat,
      stockKg: nextStock,
      avgCostUsd: nextAvg,
      avgCostBs: nextAvgBs,
      updatedAt: now,
    };
  });
  writeJson(KEYS.materials, nextMaterials);

  const currentSettings =
    readJson<BusinessSettings | null>(KEYS.settings, null) || settings;
  writeJson(KEYS.settings, {
    ...currentSettings,
    nextReceiptNumber: (currentSettings.nextReceiptNumber || 1) + 1,
    updatedAt: now,
  });

  emitChange();
  return { transaction, items: builtItems };
}

export async function loadTransactionItems(_uid: string, txId: string): Promise<TransactionItem[]> {
  const itemsMap = readItemsMap();
  return itemsMap[txId] || [];
}

export async function voidTransactionBatch(
  _uid: string,
  tx: Transaction,
  materialsMap: Record<string, Material>,
  reason: string
): Promise<void> {
  const now = new Date().toISOString();
  const items = await loadTransactionItems(LOCAL_OWNER_ID, tx.id);
  const noteSuffix = reason.trim() ? `Anulada: ${reason.trim()}` : 'Boleta anulada';

  const txs = readJson<Transaction[]>(KEYS.transactions, []);
  const nextTxs = txs.map((item) =>
    item.id === tx.id
      ? {
          ...item,
          status: 'anulada' as const,
          notes: noteSuffix.slice(0, LIMITS.notes),
          updatedAt: now,
        }
      : item
  );
  writeJson(KEYS.transactions, nextTxs);

  const deltaMap: Record<string, number> = {};
  for (const item of items) {
    deltaMap[item.materialId] =
      (deltaMap[item.materialId] || 0) + (tx.type === 'compra' ? -item.netKg : item.netKg);
  }

  const currentMaterials = readJson<Material[]>(KEYS.materials, []);
  const nextMaterials = currentMaterials.map((m) => {
    const delta = deltaMap[m.id];
    if (delta === undefined) return m;
    const base = materialsMap[m.id] ?? m;
    return {
      ...m,
      stockKg: Math.max(0, round3(base.stockKg + delta)),
      updatedAt: now,
    };
  });
  writeJson(KEYS.materials, nextMaterials);

  emitChange();
}

export async function createExpense(
  _uid: string,
  input: {
    category: ExpenseCategory;
    description: string;
    flowType: ExpenseFlowType;
    currencyPaid: CurrencyCode;
    amount: number;
    exchangeRate: number;
  }
): Promise<void> {
  const now = new Date().toISOString();
  const safeRate = Math.max(0.01, round2(input.exchangeRate));
  const rawAmount = Math.max(0, Number(input.amount) || 0);
  const amountUsd =
    input.currencyPaid === 'USD' ? round2(rawAmount) : round2(rawAmount / safeRate);
  const amountBs =
    input.currencyPaid === 'BS' ? round2(rawAmount) : round2(rawAmount * safeRate);

  const created: Expense = {
    id: makeSafeId('exp'),
    category: input.category,
    description: input.description.trim().slice(0, LIMITS.expenseDesc) || input.category,
    flowType: input.flowType,
    currencyPaid: input.currencyPaid,
    amountUsd,
    amountBs,
    exchangeRate: safeRate,
    ownerId: LOCAL_OWNER_ID,
    createdAt: now,
    updatedAt: now,
  };

  const list = readJson<Expense[]>(KEYS.expenses, []);
  writeJson(KEYS.expenses, [created, ...list]);
  emitChange();
}

export async function removeExpense(id: string): Promise<void> {
  const list = readJson<Expense[]>(KEYS.expenses, []);
  writeJson(
    KEYS.expenses,
    list.filter((e) => e.id !== id)
  );
  emitChange();
}

// ============================================================
// Cierre Diario (Z-Report / X-Report)
// ============================================================

export function getDateKey(date: Date = new Date()): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(
    date.getDate()
  ).padStart(2, '0')}`;
}

export function buildDailyClosureSnapshot(params: {
  dateKey: string;
  settings: BusinessSettings;
  transactions: Transaction[];
  expenses: Expense[];
  closedBy: string;
  isPartial?: boolean;
  countedCashUsd?: number;
  countedCashBs?: number;
  notes?: string;
}): DailyClosure {
  const { dateKey, settings, transactions, expenses, closedBy, isPartial, notes } = params;
  const rate = settings.exchangeRateBsPerUsd || 90;
  const itemsMap = readItemsMap();

  const dayTxs = transactions.filter((tx) => getDateKey(toDateObj(tx.createdAt)) === dateKey);
  const dayExpenses = expenses.filter((exp) => getDateKey(toDateObj(exp.createdAt)) === dateKey);

  let purchasesCount = 0;
  let purchasesKg = 0;
  let purchasesUsd = 0;
  let purchasesBs = 0;
  let salesCount = 0;
  let salesKg = 0;
  let salesUsd = 0;
  let salesBs = 0;
  let grossProfitUsd = 0;
  let grossProfitBs = 0;
  let voidedCount = 0;

  const paymentAgg: Record<PaymentMethod, DailyClosurePaymentRow> = {
    efectivo_usd: { method: 'efectivo_usd', count: 0, purchasesBs: 0, purchasesUsd: 0, salesBs: 0, salesUsd: 0 },
    efectivo_bs: { method: 'efectivo_bs', count: 0, purchasesBs: 0, purchasesUsd: 0, salesBs: 0, salesUsd: 0 },
    pago_movil: { method: 'pago_movil', count: 0, purchasesBs: 0, purchasesUsd: 0, salesBs: 0, salesUsd: 0 },
    transferencia: { method: 'transferencia', count: 0, purchasesBs: 0, purchasesUsd: 0, salesBs: 0, salesUsd: 0 },
    mixto: { method: 'mixto', count: 0, purchasesBs: 0, purchasesUsd: 0, salesBs: 0, salesUsd: 0 },
  };

  const materialAgg: Record<string, DailyClosureMaterialRow> = {};

  for (const tx of dayTxs) {
    if (tx.status === 'anulada') {
      voidedCount += 1;
      continue;
    }

    const txRate = tx.exchangeRate || rate;
    const txBs =
      typeof tx.totalBs === 'number' && Number.isFinite(tx.totalBs)
        ? tx.totalBs
        : round2(tx.totalUsd * txRate);
    const txProfitBs = round2(tx.profitUsd * txRate);

    const pay = paymentAgg[tx.paymentMethod] || paymentAgg.mixto;
    pay.count += 1;

    if (tx.type === 'compra') {
      purchasesCount += 1;
      purchasesKg += tx.totalNetKg;
      purchasesUsd += tx.totalUsd;
      purchasesBs += txBs;
      pay.purchasesUsd = round2(pay.purchasesUsd + tx.totalUsd);
      pay.purchasesBs = round2(pay.purchasesBs + txBs);
    } else {
      salesCount += 1;
      salesKg += tx.totalNetKg;
      salesUsd += tx.totalUsd;
      salesBs += txBs;
      grossProfitUsd += tx.profitUsd;
      grossProfitBs += txProfitBs;
      pay.salesUsd = round2(pay.salesUsd + tx.totalUsd);
      pay.salesBs = round2(pay.salesBs + txBs);
    }

    const txItems = itemsMap[tx.id] || [];
    for (const it of txItems) {
      if (!materialAgg[it.materialName]) {
        materialAgg[it.materialName] = {
          materialName: it.materialName,
          boughtKg: 0,
          boughtBs: 0,
          boughtUsd: 0,
          soldKg: 0,
          soldBs: 0,
          soldUsd: 0,
        };
      }
      const itBs =
        typeof it.subtotalBs === 'number' && Number.isFinite(it.subtotalBs)
          ? it.subtotalBs
          : round2(it.subtotalUsd * txRate);
      const row = materialAgg[it.materialName];
      if (tx.type === 'compra') {
        row.boughtKg = round3(row.boughtKg + it.netKg);
        row.boughtUsd = round2(row.boughtUsd + it.subtotalUsd);
        row.boughtBs = round2(row.boughtBs + itBs);
      } else {
        row.soldKg = round3(row.soldKg + it.netKg);
        row.soldUsd = round2(row.soldUsd + it.subtotalUsd);
        row.soldBs = round2(row.soldBs + itBs);
      }
    }
  }

  let expensesCount = 0;
  let expensesUsd = 0;
  let expensesBs = 0;
  let cashInUsd = 0;
  let cashInBs = 0;

  for (const exp of dayExpenses) {
    const expBs =
      typeof exp.amountBs === 'number' && Number.isFinite(exp.amountBs)
        ? exp.amountBs
        : round2(exp.amountUsd * (exp.exchangeRate || rate));
    if (exp.flowType === 'gasto') {
      expensesCount += 1;
      expensesUsd += exp.amountUsd;
      expensesBs += expBs;
    } else {
      cashInUsd += exp.amountUsd;
      cashInBs += expBs;
    }
  }

  purchasesUsd = round2(purchasesUsd);
  purchasesBs = round2(purchasesBs);
  salesUsd = round2(salesUsd);
  salesBs = round2(salesBs);
  grossProfitUsd = round2(grossProfitUsd);
  grossProfitBs = round2(grossProfitBs);
  expensesUsd = round2(expensesUsd);
  expensesBs = round2(expensesBs);
  cashInUsd = round2(cashInUsd);
  cashInBs = round2(cashInBs);
  const netProfitUsd = round2(grossProfitUsd - expensesUsd);
  const netProfitBs = round2(grossProfitBs - expensesBs);

  const openingCashUsd = round2(settings.cashOpeningUsd || 0);
  const openingCashBs = round2(settings.cashOpeningBs || 0);
  const openingTotalBs = round2(openingCashBs + openingCashUsd * rate);

  const expectedDrawerBs = round2(
    openingTotalBs + cashInBs + salesBs - purchasesBs - expensesBs
  );
  const expectedDrawerUsd = rate > 0 ? round2(expectedDrawerBs / rate) : 0;

  const hasCounted =
    params.countedCashUsd !== undefined || params.countedCashBs !== undefined;
  const countedCashUsd = hasCounted ? round2(params.countedCashUsd || 0) : undefined;
  const countedCashBs = hasCounted ? round2(params.countedCashBs || 0) : undefined;
  const countedTotalBs = hasCounted
    ? round2((countedCashBs || 0) + (countedCashUsd || 0) * rate)
    : undefined;
  const differenceBs =
    countedTotalBs !== undefined ? round2(countedTotalBs - expectedDrawerBs) : undefined;
  const differenceUsd =
    differenceBs !== undefined && rate > 0 ? round2(differenceBs / rate) : undefined;

  const nextNum = Math.max(1, Math.floor(settings.nextClosureNumber || 1));
  const closureNumber = isPartial
    ? `X-${dateKey.replace(/-/g, '')}`
    : `Z-${String(nextNum).padStart(6, '0')}`;

  return {
    id: isPartial ? `partial-${dateKey}` : makeSafeId('zrep'),
    closureNumber,
    isPartial,
    dateKey,
    closedBy,
    exchangeRate: rate,
    openingCashUsd,
    openingCashBs,
    purchasesCount,
    purchasesKg: round3(purchasesKg),
    purchasesUsd,
    purchasesBs,
    salesCount,
    salesKg: round3(salesKg),
    salesUsd,
    salesBs,
    voidedCount,
    grossProfitUsd,
    grossProfitBs,
    expensesCount,
    expensesUsd,
    expensesBs,
    cashInUsd,
    cashInBs,
    netProfitUsd,
    netProfitBs,
    expectedDrawerUsd,
    expectedDrawerBs,
    countedCashUsd,
    countedCashBs,
    differenceUsd,
    differenceBs,
    paymentBreakdown: Object.values(paymentAgg).filter((r) => r.count > 0),
    materialBreakdown: Object.values(materialAgg).sort((a, b) =>
      a.materialName.localeCompare(b.materialName, 'es')
    ),
    notes: (notes || '').trim().slice(0, LIMITS.notes),
    createdAt: new Date().toISOString(),
  };
}

export function saveDailyClosure(closure: DailyClosure): DailyClosure {
  const saved: DailyClosure = {
    ...closure,
    isPartial: false,
    id: makeSafeId('zrep'),
    createdAt: new Date().toISOString(),
  };
  const list = readJson<DailyClosure[]>(KEYS.closures, []);
  writeJson(KEYS.closures, [saved, ...list]);

  const settings = readJson<BusinessSettings | null>(KEYS.settings, null) || createDefaultSettings();
  writeJson(KEYS.settings, {
    ...settings,
    nextClosureNumber: Math.max(1, (settings.nextClosureNumber || 1) + 1),
    updatedAt: saved.createdAt,
  });

  emitChange();
  return saved;
}

export function removeDailyClosure(id: string): void {
  const list = readJson<DailyClosure[]>(KEYS.closures, []);
  writeJson(
    KEYS.closures,
    list.filter((c) => c.id !== id)
  );
  emitChange();
}

// ============================================================
// Respaldo y Restauración local (.json)
// ============================================================

export interface LocalBackupBundle {
  app: 'ChatarraApp';
  version: 1;
  exportedAt: string;
  settings: BusinessSettings;
  materials: Material[];
  contacts: Contact[];
  transactions: Transaction[];
  itemsByTx: Record<string, TransactionItem[]>;
  expenses: Expense[];
  closures: DailyClosure[];
  companyLogo: string | null;
  ticketConfig?: TicketConfig;
}

export function exportLocalBackup(): LocalBackupBundle {
  const snap = loadLocalSnapshot();
  let companyLogo: string | null = null;
  try {
    companyLogo = window.localStorage.getItem(`chatarraapp_logo_${LOCAL_OWNER_ID}`);
  } catch {
    companyLogo = null;
  }
  return {
    app: 'ChatarraApp',
    version: 1,
    exportedAt: new Date().toISOString(),
    ...snap,
    itemsByTx: readItemsMap(),
    companyLogo,
    ticketConfig: loadTicketConfig(),
  };
}

export function importLocalBackup(rawJson: string): void {
  const parsed = JSON.parse(rawJson) as Partial<LocalBackupBundle>;
  if (!parsed || parsed.app !== 'ChatarraApp' || typeof parsed.settings !== 'object') {
    throw new Error('El archivo no es un respaldo válido de ChatarraApp.');
  }
  if (parsed.settings) writeJson(KEYS.settings, { ...createDefaultSettings(), ...parsed.settings, ownerId: LOCAL_OWNER_ID });
  if (Array.isArray(parsed.materials)) writeJson(KEYS.materials, parsed.materials);
  if (Array.isArray(parsed.contacts)) writeJson(KEYS.contacts, parsed.contacts);
  if (Array.isArray(parsed.transactions)) writeJson(KEYS.transactions, parsed.transactions);
  if (parsed.itemsByTx && typeof parsed.itemsByTx === 'object') writeJson(KEYS.itemsByTx, parsed.itemsByTx);
  if (Array.isArray(parsed.expenses)) writeJson(KEYS.expenses, parsed.expenses);
  if (Array.isArray(parsed.closures)) writeJson(KEYS.closures, parsed.closures);
  if (typeof parsed.companyLogo === 'string' && parsed.companyLogo.startsWith('data:image/')) {
    window.localStorage.setItem(`chatarraapp_logo_${LOCAL_OWNER_ID}`, parsed.companyLogo);
  }
  if (parsed.ticketConfig && typeof parsed.ticketConfig === 'object') {
    saveTicketConfig(parsed.ticketConfig);
  }
  window.localStorage.setItem(KEYS.seeded, '1');
  emitChange();
}

export interface ResetDatabaseOptions {
  seedStarterCatalog: boolean;
  keepCompanyAndRate: boolean;
}

export function resetLocalDatabase(options: ResetDatabaseOptions): void {
  const current = readJson<BusinessSettings | null>(KEYS.settings, null) || createDefaultSettings();
  const defaults = createDefaultSettings();

  const nextSettings: BusinessSettings = options.keepCompanyAndRate
    ? {
        ...defaults,
        businessName: current.businessName,
        rif: current.rif || '',
        address: current.address || '',
        phone: current.phone || '',
        exchangeRateBsPerUsd: current.exchangeRateBsPerUsd || defaults.exchangeRateBsPerUsd,
        exchangeRateBsPerEur: current.exchangeRateBsPerEur ?? 0,
        exchangeRateBsPerUsdt: current.exchangeRateBsPerUsdt ?? 0,
        exchangeRateUpdatedAt: current.exchangeRateUpdatedAt,
        cashOpeningUsd: 0,
        cashOpeningBs: 0,
        nextReceiptNumber: 1,
        nextClosureNumber: 1,
        ownerId: LOCAL_OWNER_ID,
        updatedAt: new Date().toISOString(),
      }
    : {
        ...defaults,
        ownerId: LOCAL_OWNER_ID,
        updatedAt: new Date().toISOString(),
      };

  writeJson(KEYS.settings, nextSettings);
  writeJson(KEYS.materials, options.seedStarterCatalog ? buildStarterMaterials() : []);
  writeJson(KEYS.contacts, []);
  writeJson(KEYS.transactions, []);
  writeJson(KEYS.itemsByTx, {});
  writeJson(KEYS.expenses, []);
  writeJson(KEYS.closures, []);

  if (!options.keepCompanyAndRate) {
    try {
      window.localStorage.removeItem(`chatarraapp_logo_${LOCAL_OWNER_ID}`);
    } catch {
      // ignore storage errors
    }
  }

  window.localStorage.setItem(KEYS.seeded, '1');
  emitChange();
}
