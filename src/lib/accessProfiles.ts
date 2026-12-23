export type AccessRole = 'admin' | 'usuario';

export interface PasscodeHash {
  saltHex: string;
  hashHex: string;
  iterations: number;
}

export interface AccessProfileRecord {
  id: string;
  slotNumber: number; // 0 = Admin, 1..12 = Operator users
  name: string;
  role: AccessRole;
  configured: boolean;
  active: boolean;
  passcodeHash: PasscodeHash | null;
  updatedAt: string;
}

export const MAX_OPERATOR_SLOTS = 12;
export const ADMIN_PROFILE_ID = 'admin';
export const MIN_PASSCODE_LENGTH = 4;
export const MAX_PASSCODE_LENGTH = 32;
export const MAX_PROFILE_NAME_LENGTH = 40;

const PBKDF2_ITERATIONS = 100000;

// Precomputed PBKDF2-SHA256 verifier for the initial Admin profile (never stored in plaintext)
const DEFAULT_ADMIN_PASSCODE_HASH: PasscodeHash = {
  saltHex: 'b66272f5a2f39cd8a58a0f11ead22c76',
  hashHex: '1934611fd7273e3323fd631062ee6d3ad848bfec33178dccf44bcc4e5870d9c3',
  iterations: 100000,
};

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function hexToBytes(hex: string): Uint8Array<ArrayBuffer> {
  const clean = hex.trim();
  const buffer = new ArrayBuffer(clean.length / 2);
  const out = new Uint8Array(buffer);
  for (let i = 0; i < out.length; i += 1) {
    out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

function constantTimeEqualHex(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

async function derivePbkdf2Hex(
  passcode: string,
  saltBytes: Uint8Array<ArrayBuffer>,
  iterations: number
): Promise<string> {
  if (typeof crypto === 'undefined' || !crypto.subtle) {
    throw new Error('Este navegador no soporta cifrado seguro para validar claves.');
  }
  const encoder = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    encoder.encode(passcode),
    { name: 'PBKDF2' },
    false,
    ['deriveBits']
  );
  const bits = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: saltBytes,
      iterations,
      hash: 'SHA-256',
    },
    keyMaterial,
    256
  );
  return bytesToHex(new Uint8Array(bits));
}

export async function hashPasscode(passcode: string): Promise<PasscodeHash> {
  const saltBuffer = new ArrayBuffer(16);
  const saltBytes = new Uint8Array(saltBuffer);
  crypto.getRandomValues(saltBytes);
  const hashHex = await derivePbkdf2Hex(passcode, saltBytes, PBKDF2_ITERATIONS);
  return {
    saltHex: bytesToHex(saltBytes),
    hashHex,
    iterations: PBKDF2_ITERATIONS,
  };
}

export async function verifyPasscode(
  passcode: string,
  expected: PasscodeHash | null
): Promise<boolean> {
  if (!expected || !passcode) return false;
  if (!expected.saltHex || !expected.hashHex || !Number.isFinite(expected.iterations)) {
    return false;
  }
  try {
    const saltBytes = hexToBytes(expected.saltHex);
    const derived = await derivePbkdf2Hex(passcode, saltBytes, expected.iterations);
    return constantTimeEqualHex(derived, expected.hashHex);
  } catch {
    return false;
  }
}

export function sanitizeProfileName(raw: string): string {
  return raw.replace(/\s+/g, ' ').trim().slice(0, MAX_PROFILE_NAME_LENGTH);
}

export function validatePasscode(raw: string): string | null {
  if (!raw || raw.length < MIN_PASSCODE_LENGTH) {
    return `La clave debe tener al menos ${MIN_PASSCODE_LENGTH} caracteres.`;
  }
  if (raw.length > MAX_PASSCODE_LENGTH) {
    return `La clave no puede exceder ${MAX_PASSCODE_LENGTH} caracteres.`;
  }
  return null;
}

export function createDefaultAccessProfiles(): AccessProfileRecord[] {
  const nowIso = new Date().toISOString();
  const adminProfile: AccessProfileRecord = {
    id: ADMIN_PROFILE_ID,
    slotNumber: 0,
    name: 'Admin',
    role: 'admin',
    configured: true,
    active: true,
    passcodeHash: { ...DEFAULT_ADMIN_PASSCODE_HASH },
    updatedAt: nowIso,
  };

  const operators: AccessProfileRecord[] = Array.from({ length: MAX_OPERATOR_SLOTS }, (_, idx) => {
    const num = idx + 1;
    return {
      id: `usuario-${num}`,
      slotNumber: num,
      name: `Usuario ${num}`,
      role: 'usuario',
      configured: false,
      active: true,
      passcodeHash: null,
      updatedAt: nowIso,
    };
  });

  return [adminProfile, ...operators];
}

function isValidHash(value: unknown): value is PasscodeHash {
  if (!value || typeof value !== 'object') return false;
  const v = value as Partial<PasscodeHash>;
  return (
    typeof v.saltHex === 'string' &&
    /^[a-f0-9]+$/i.test(v.saltHex) &&
    v.saltHex.length >= 16 &&
    typeof v.hashHex === 'string' &&
    /^[a-f0-9]+$/i.test(v.hashHex) &&
    v.hashHex.length === 64 &&
    typeof v.iterations === 'number' &&
    v.iterations >= 10000
  );
}

function storageKey(uid: string): string {
  return `chatarraapp_profiles_${uid}`;
}

export function loadAccessProfiles(uid: string): AccessProfileRecord[] {
  const defaults = createDefaultAccessProfiles();
  try {
    const raw = window.localStorage.getItem(storageKey(uid));
    if (!raw) {
      saveAccessProfiles(uid, defaults);
      return defaults;
    }
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      saveAccessProfiles(uid, defaults);
      return defaults;
    }

    const byId = new Map<string, Partial<AccessProfileRecord>>();
    for (const item of parsed) {
      if (item && typeof item === 'object' && typeof item.id === 'string') {
        byId.set(item.id, item as Partial<AccessProfileRecord>);
      }
    }

    const merged = defaults.map((def) => {
      const saved = byId.get(def.id);
      if (!saved) return def;

      if (def.role === 'admin') {
        const validHash = isValidHash(saved.passcodeHash)
          ? saved.passcodeHash
          : def.passcodeHash;
        return {
          ...def,
          name: 'Admin',
          role: 'admin' as const,
          configured: true,
          active: true,
          passcodeHash: validHash,
          updatedAt: typeof saved.updatedAt === 'string' ? saved.updatedAt : def.updatedAt,
        };
      }

      const validHash = isValidHash(saved.passcodeHash) ? saved.passcodeHash : null;
      const configured = Boolean(saved.configured && validHash);
      const name =
        typeof saved.name === 'string' && sanitizeProfileName(saved.name)
          ? sanitizeProfileName(saved.name)
          : def.name;
      return {
        ...def,
        name: configured ? name : def.name,
        configured,
        active: typeof saved.active === 'boolean' ? saved.active : true,
        passcodeHash: configured ? validHash : null,
        updatedAt: typeof saved.updatedAt === 'string' ? saved.updatedAt : def.updatedAt,
      };
    });

    return merged;
  } catch {
    return defaults;
  }
}

export function saveAccessProfiles(uid: string, profiles: AccessProfileRecord[]): void {
  try {
    window.localStorage.setItem(storageKey(uid), JSON.stringify(profiles));
  } catch {
    // Ignore storage quota errors silently
  }
}
