import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  initializeLocalWorkspace,
  loadLocalSnapshot,
  LOCAL_OWNER_ID,
  resetLocalDatabase,
  seedStarterMaterials,
  subscribeLocalData,
  updateBusinessSettings,
  type ResetDatabaseOptions,
} from '../lib/repository';
import {
  ADMIN_PROFILE_ID,
  hashPasscode,
  loadAccessProfiles,
  sanitizeProfileName,
  saveAccessProfiles,
  validatePasscode,
  verifyPasscode,
  type AccessProfileRecord,
} from '../lib/accessProfiles';
import type {
  BusinessSettings,
  Contact,
  DailyClosure,
  DisplayCurrency,
  Expense,
  Material,
  Transaction,
  UserProfile,
} from '../types/models';
import type { ExchangeRatesMap } from '../lib/format';

export interface LocalUser {
  uid: string;
  displayName: string;
  email: string;
}

interface AppContextValue {
  user: LocalUser;
  profile: UserProfile;
  settings: BusinessSettings;
  authReady: boolean;
  dataLoading: boolean;
  materials: Material[];
  materialsMap: Record<string, Material>;
  contacts: Contact[];
  transactions: Transaction[];
  expenses: Expense[];
  closures: DailyClosure[];
  signIn: () => Promise<void>;
  logOut: () => Promise<void>;
  saveSettings: (patch: Partial<BusinessSettings>) => Promise<void>;
  companyLogo: string | null;
  saveCompanyLogo: (dataUrl: string | null) => void;
  accessProfiles: AccessProfileRecord[];
  activeAccessProfile: AccessProfileRecord | null;
  isAdminProfile: boolean;
  unlockAccessProfile: (
    profileId: string,
    passcode: string
  ) => Promise<{ ok: boolean; error?: string }>;
  setupOperatorProfile: (
    profileId: string,
    name: string,
    passcode: string
  ) => Promise<{ ok: boolean; error?: string }>;
  lockAccessProfile: () => void;
  adminUpdateOperatorProfile: (
    profileId: string,
    patch: { name: string; active: boolean; newPasscode?: string }
  ) => Promise<{ ok: boolean; error?: string }>;
  adminResetOperatorProfile: (profileId: string) => { ok: boolean; error?: string };
  adminChangePasscode: (
    currentPasscode: string,
    newPasscode: string
  ) => Promise<{ ok: boolean; error?: string }>;
  adminResetDatabase: (
    adminPasscode: string,
    options: ResetDatabaseOptions
  ) => Promise<{ ok: boolean; error?: string }>;
  seedMaterials: () => Promise<void>;
  balanceCurrency: DisplayCurrency;
  hasChosenBalanceCurrency: boolean;
  setBalanceCurrency: (currency: DisplayCurrency, markChosen?: boolean) => void;
  currencyRates: ExchangeRatesMap;
  toast: { message: string; tone: 'success' | 'error' } | null;
  showToast: (message: string, tone?: 'success' | 'error') => void;
  clearToast: () => void;
}

const LOCAL_USER: LocalUser = {
  uid: LOCAL_OWNER_ID,
  displayName: 'Equipo Local',
  email: '',
};

const LOCAL_PROFILE: UserProfile = {
  id: LOCAL_OWNER_ID,
  displayName: 'Equipo Local',
  email: '',
  role: 'admin',
  ownerId: LOCAL_OWNER_ID,
};

const AppContext = createContext<AppContextValue | undefined>(undefined);

function readStoredLogo(): string | null {
  try {
    return window.localStorage.getItem(`chatarraapp_logo_${LOCAL_OWNER_ID}`) || null;
  } catch {
    return null;
  }
}

const BALANCE_CURRENCY_KEY = 'chatarraapp_balance_currency';
const BALANCE_CURRENCY_CHOSEN_KEY = 'chatarraapp_balance_currency_chosen';

function readStoredBalanceCurrency(): DisplayCurrency {
  try {
    const raw = window.localStorage.getItem(BALANCE_CURRENCY_KEY);
    if (raw === 'BS' || raw === 'USD' || raw === 'EUR' || raw === 'USDT') return raw;
  } catch {
    // ignore storage errors
  }
  return 'BS';
}

function readHasChosenBalanceCurrency(): boolean {
  try {
    return window.localStorage.getItem(BALANCE_CURRENCY_CHOSEN_KEY) === '1';
  } catch {
    return false;
  }
}

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [initialSnap] = useState(() => initializeLocalWorkspace());

  const [settings, setSettings] = useState<BusinessSettings>(initialSnap.settings);
  const [materials, setMaterials] = useState<Material[]>(initialSnap.materials);
  const [contacts, setContacts] = useState<Contact[]>(initialSnap.contacts);
  const [transactions, setTransactions] = useState<Transaction[]>(initialSnap.transactions);
  const [expenses, setExpenses] = useState<Expense[]>(initialSnap.expenses);
  const [closures, setClosures] = useState<DailyClosure[]>(initialSnap.closures);
  const [companyLogo, setCompanyLogo] = useState<string | null>(() => readStoredLogo());
  const [balanceCurrency, setBalanceCurrencyState] = useState<DisplayCurrency>(() =>
    readStoredBalanceCurrency()
  );
  const [hasChosenBalanceCurrency, setHasChosenBalanceCurrency] = useState<boolean>(() =>
    readHasChosenBalanceCurrency()
  );

  const [accessProfiles, setAccessProfiles] = useState<AccessProfileRecord[]>(() =>
    loadAccessProfiles(LOCAL_OWNER_ID)
  );
  // Active unlocked profile lives strictly in React memory (never persisted)
  const [activeAccessProfile, setActiveAccessProfile] = useState<AccessProfileRecord | null>(null);
  const [toast, setToast] = useState<{ message: string; tone: 'success' | 'error' } | null>(null);

  const isAdminProfile = activeAccessProfile?.role === 'admin';

  const currencyRates = useMemo<ExchangeRatesMap>(
    () => ({
      usd: settings?.exchangeRateBsPerUsd || 90,
      eur: settings?.exchangeRateBsPerEur || 0,
      usdt: settings?.exchangeRateBsPerUsdt || 0,
    }),
    [
      settings?.exchangeRateBsPerUsd,
      settings?.exchangeRateBsPerEur,
      settings?.exchangeRateBsPerUsdt,
    ]
  );

  const setBalanceCurrency = useCallback((currency: DisplayCurrency, markChosen = true) => {
    setBalanceCurrencyState(currency);
    try {
      window.localStorage.setItem(BALANCE_CURRENCY_KEY, currency);
      if (markChosen) {
        window.localStorage.setItem(BALANCE_CURRENCY_CHOSEN_KEY, '1');
        setHasChosenBalanceCurrency(true);
      }
    } catch {
      if (markChosen) setHasChosenBalanceCurrency(true);
    }
  }, []);

  const showToast = useCallback((message: string, tone: 'success' | 'error' = 'success') => {
    setToast({ message, tone });
  }, []);

  const clearToast = useCallback(() => setToast(null), []);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 3500);
    return () => window.clearTimeout(t);
  }, [toast]);

  // Sync automatically with localStorage changes (same tab + other tabs/windows)
  useEffect(() => {
    return subscribeLocalData(() => {
      const snap = loadLocalSnapshot();
      setSettings(snap.settings);
      setMaterials(snap.materials);
      setContacts(snap.contacts);
      setTransactions(snap.transactions);
      setExpenses(snap.expenses);
      setClosures(snap.closures);
      setCompanyLogo(readStoredLogo());
    });
  }, []);

  const materialsMap = useMemo(() => {
    const map: Record<string, Material> = {};
    for (const m of materials) map[m.id] = m;
    return map;
  }, [materials]);

  const signIn = useCallback(async () => {
    // Local mode does not require Google Sign-In
  }, []);

  const logOut = useCallback(async () => {
    setActiveAccessProfile(null);
  }, []);

  const saveSettings = useCallback(
    async (patch: Partial<BusinessSettings>) => {
      const touchesCompanyIdentity =
        patch.businessName !== undefined ||
        patch.rif !== undefined ||
        patch.phone !== undefined ||
        patch.address !== undefined;
      if (touchesCompanyIdentity && activeAccessProfile?.role !== 'admin') {
        showToast('Solo el perfil Admin puede modificar los datos de la empresa.', 'error');
        return;
      }
      await updateBusinessSettings(LOCAL_OWNER_ID, patch, settings);
      const rateKeys = new Set([
        'exchangeRateBsPerUsd',
        'exchangeRateBsPerEur',
        'exchangeRateBsPerUsdt',
      ]);
      const keys = Object.keys(patch);
      const isRatesOnly = keys.length > 0 && keys.every((k) => rateKeys.has(k));
      if (isRatesOnly) {
        const parts: string[] = [];
        if (patch.exchangeRateBsPerUsd !== undefined) {
          parts.push(`USD Bs ${Number(patch.exchangeRateBsPerUsd).toFixed(2)}`);
        }
        if (patch.exchangeRateBsPerEur !== undefined && Number(patch.exchangeRateBsPerEur) > 0) {
          parts.push(`EUR Bs ${Number(patch.exchangeRateBsPerEur).toFixed(2)}`);
        }
        if (patch.exchangeRateBsPerUsdt !== undefined && Number(patch.exchangeRateBsPerUsdt) > 0) {
          parts.push(`USDT Bs ${Number(patch.exchangeRateBsPerUsdt).toFixed(2)}`);
        }
        showToast(
          parts.length > 0
            ? `Tasas guardadas: ${parts.join(' · ')}`
            : 'Tasas de cambio actualizadas.'
        );
      } else {
        showToast('Configuración guardada localmente.');
      }
    },
    [settings, activeAccessProfile, showToast]
  );

  const seedMaterials = useCallback(async () => {
    await seedStarterMaterials(LOCAL_OWNER_ID);
    showToast('Catálogo inicial de 10 materiales cargado.');
  }, [showToast]);

  const saveCompanyLogo = useCallback(
    (dataUrl: string | null) => {
      if (activeAccessProfile?.role !== 'admin') {
        showToast('Solo el perfil Admin puede cambiar o eliminar el logo.', 'error');
        return;
      }
      const key = `chatarraapp_logo_${LOCAL_OWNER_ID}`;
      try {
        if (dataUrl) {
          window.localStorage.setItem(key, dataUrl);
          setCompanyLogo(dataUrl);
          showToast('Logo de la empresa guardado.');
        } else {
          window.localStorage.removeItem(key);
          setCompanyLogo(null);
          showToast('Logo eliminado.');
        }
      } catch {
        showToast('La imagen es demasiado grande para guardarla localmente.', 'error');
      }
    },
    [activeAccessProfile, showToast]
  );

  const unlockAccessProfile = useCallback(
    async (profileId: string, passcode: string): Promise<{ ok: boolean; error?: string }> => {
      const target = accessProfiles.find((p) => p.id === profileId);
      if (!target) return { ok: false, error: 'Perfil no encontrado.' };
      if (!target.active) return { ok: false, error: 'Este perfil está desactivado.' };
      if (!target.configured || !target.passcodeHash) {
        return { ok: false, error: 'Este perfil aún no ha sido configurado.' };
      }
      const valid = await verifyPasscode(passcode, target.passcodeHash);
      if (!valid) return { ok: false, error: 'Clave de acceso incorrecta.' };
      setActiveAccessProfile(target);
      showToast(`Bienvenido, ${target.name}.`);
      return { ok: true };
    },
    [accessProfiles, showToast]
  );

  const setupOperatorProfile = useCallback(
    async (
      profileId: string,
      name: string,
      passcode: string
    ): Promise<{ ok: boolean; error?: string }> => {
      const target = accessProfiles.find((p) => p.id === profileId);
      if (!target || target.role !== 'usuario') {
        return { ok: false, error: 'Perfil no válido.' };
      }
      if (!target.active) {
        return { ok: false, error: 'Este perfil está desactivado.' };
      }
      if (target.configured) {
        return { ok: false, error: 'Este cupo ya fue configurado. Ingresa con tu clave.' };
      }
      const cleanName = sanitizeProfileName(name);
      if (!cleanName) {
        return { ok: false, error: 'Ingresa un nombre válido.' };
      }
      const passErr = validatePasscode(passcode);
      if (passErr) return { ok: false, error: passErr };

      const hashed = await hashPasscode(passcode);
      const updatedRecord: AccessProfileRecord = {
        ...target,
        name: cleanName,
        configured: true,
        active: true,
        passcodeHash: hashed,
        updatedAt: new Date().toISOString(),
      };
      const nextList = accessProfiles.map((p) => (p.id === profileId ? updatedRecord : p));
      setAccessProfiles(nextList);
      saveAccessProfiles(LOCAL_OWNER_ID, nextList);
      setActiveAccessProfile(updatedRecord);
      showToast(`Perfil "${cleanName}" creado y activo.`);
      return { ok: true };
    },
    [accessProfiles, showToast]
  );

  const lockAccessProfile = useCallback(() => {
    setActiveAccessProfile(null);
  }, []);

  const adminUpdateOperatorProfile = useCallback(
    async (
      profileId: string,
      patch: { name: string; active: boolean; newPasscode?: string }
    ): Promise<{ ok: boolean; error?: string }> => {
      if (activeAccessProfile?.role !== 'admin') {
        return { ok: false, error: 'Acción permitida solo para Admin.' };
      }
      const target = accessProfiles.find((p) => p.id === profileId);
      if (!target || target.role !== 'usuario') {
        return { ok: false, error: 'Perfil de usuario no encontrado.' };
      }
      const cleanName = sanitizeProfileName(patch.name);
      if (!cleanName) return { ok: false, error: 'Ingresa un nombre válido.' };

      let nextHash = target.passcodeHash;
      if (patch.newPasscode) {
        const passErr = validatePasscode(patch.newPasscode);
        if (passErr) return { ok: false, error: passErr };
        nextHash = await hashPasscode(patch.newPasscode);
      }
      if (!nextHash) {
        return { ok: false, error: 'Asigna una clave para activar este perfil.' };
      }

      const updated: AccessProfileRecord = {
        ...target,
        name: cleanName,
        active: patch.active,
        configured: true,
        passcodeHash: nextHash,
        updatedAt: new Date().toISOString(),
      };
      const nextList = accessProfiles.map((p) => (p.id === profileId ? updated : p));
      setAccessProfiles(nextList);
      saveAccessProfiles(LOCAL_OWNER_ID, nextList);
      showToast(`Perfil "${cleanName}" actualizado.`);
      return { ok: true };
    },
    [activeAccessProfile, accessProfiles, showToast]
  );

  const adminResetOperatorProfile = useCallback(
    (profileId: string): { ok: boolean; error?: string } => {
      if (activeAccessProfile?.role !== 'admin') {
        return { ok: false, error: 'Acción permitida solo para Admin.' };
      }
      const target = accessProfiles.find((p) => p.id === profileId);
      if (!target || target.role !== 'usuario') {
        return { ok: false, error: 'Perfil de usuario no encontrado.' };
      }
      const resetRecord: AccessProfileRecord = {
        ...target,
        name: `Usuario ${target.slotNumber}`,
        configured: false,
        active: true,
        passcodeHash: null,
        updatedAt: new Date().toISOString(),
      };
      const nextList = accessProfiles.map((p) => (p.id === profileId ? resetRecord : p));
      setAccessProfiles(nextList);
      saveAccessProfiles(LOCAL_OWNER_ID, nextList);
      showToast(`Cupo #${target.slotNumber} liberado.`);
      return { ok: true };
    },
    [activeAccessProfile, accessProfiles, showToast]
  );

  const adminChangePasscode = useCallback(
    async (
      currentPasscode: string,
      newPasscode: string
    ): Promise<{ ok: boolean; error?: string }> => {
      if (activeAccessProfile?.role !== 'admin') {
        return { ok: false, error: 'Acción permitida solo para Admin.' };
      }
      const admin = accessProfiles.find((p) => p.id === ADMIN_PROFILE_ID);
      if (!admin || !admin.passcodeHash) {
        return { ok: false, error: 'Perfil Admin no disponible.' };
      }
      const currentOk = await verifyPasscode(currentPasscode, admin.passcodeHash);
      if (!currentOk) {
        return { ok: false, error: 'La clave actual de Admin es incorrecta.' };
      }
      const passErr = validatePasscode(newPasscode);
      if (passErr) return { ok: false, error: passErr };

      const newHash = await hashPasscode(newPasscode);
      const updatedAdmin: AccessProfileRecord = {
        ...admin,
        passcodeHash: newHash,
        updatedAt: new Date().toISOString(),
      };
      const nextList = accessProfiles.map((p) => (p.id === ADMIN_PROFILE_ID ? updatedAdmin : p));
      setAccessProfiles(nextList);
      saveAccessProfiles(LOCAL_OWNER_ID, nextList);
      setActiveAccessProfile(updatedAdmin);
      showToast('Clave de Admin actualizada.');
      return { ok: true };
    },
    [activeAccessProfile, accessProfiles, showToast]
  );

  const adminResetDatabase = useCallback(
    async (
      adminPasscode: string,
      options: ResetDatabaseOptions
    ): Promise<{ ok: boolean; error?: string }> => {
      if (activeAccessProfile?.role !== 'admin') {
        return { ok: false, error: 'Acción permitida únicamente para el Administrador registrado.' };
      }
      const admin = accessProfiles.find((p) => p.id === ADMIN_PROFILE_ID);
      if (!admin || !admin.passcodeHash) {
        return { ok: false, error: 'Perfil Administrador no disponible.' };
      }
      if (!adminPasscode.trim()) {
        return { ok: false, error: 'Ingresa tu clave de Administrador para confirmar.' };
      }
      const valid = await verifyPasscode(adminPasscode, admin.passcodeHash);
      if (!valid) {
        return { ok: false, error: 'La clave de Administrador es incorrecta.' };
      }
      resetLocalDatabase(options);
      showToast('Base de datos reiniciada correctamente.');
      return { ok: true };
    },
    [activeAccessProfile, accessProfiles, showToast]
  );

  const value = useMemo<AppContextValue>(
    () => ({
      user: LOCAL_USER,
      profile: LOCAL_PROFILE,
      settings,
      authReady: true,
      dataLoading: false,
      materials,
      materialsMap,
      contacts,
      transactions,
      expenses,
      closures,
      signIn,
      logOut,
      saveSettings,
      companyLogo,
      saveCompanyLogo,
      accessProfiles,
      activeAccessProfile,
      isAdminProfile,
      unlockAccessProfile,
      setupOperatorProfile,
      lockAccessProfile,
      adminUpdateOperatorProfile,
      adminResetOperatorProfile,
      adminChangePasscode,
      adminResetDatabase,
      seedMaterials,
      balanceCurrency,
      hasChosenBalanceCurrency,
      setBalanceCurrency,
      currencyRates,
      toast,
      showToast,
      clearToast,
    }),
    [
      settings,
      materials,
      materialsMap,
      contacts,
      transactions,
      expenses,
      closures,
      signIn,
      logOut,
      saveSettings,
      companyLogo,
      saveCompanyLogo,
      accessProfiles,
      activeAccessProfile,
      isAdminProfile,
      unlockAccessProfile,
      setupOperatorProfile,
      lockAccessProfile,
      adminUpdateOperatorProfile,
      adminResetOperatorProfile,
      adminChangePasscode,
      adminResetDatabase,
      seedMaterials,
      balanceCurrency,
      hasChosenBalanceCurrency,
      setBalanceCurrency,
      currencyRates,
      toast,
      showToast,
      clearToast,
    ]
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp debe usarse dentro de AppProvider');
  return ctx;
}
