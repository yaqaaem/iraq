/**
 * Zero-Knowledge Personal Document Vault (IraqYar v7.0)
 * Uses native Web Crypto API (PBKDF2-SHA256 + AES-256-GCM) to encrypt personal
 * notes and document scans strictly inside the browser (IndexedDB).
 * Zero server uploads — the passphrase never leaves memory.
 */

export interface VaultItem {
  id: string;
  title: string;
  category: 'passport' | 'residency' | 'hawza' | 'bank' | 'medical' | 'other';
  note: string;
  documentNumber?: string;
  expiryDate?: string;
  imageDataUrl?: string;
  updatedAt: string;
}

export interface EncryptedVaultBlob {
  schemaVersion: 1;
  algorithm: 'AES-GCM-256';
  kdf: 'PBKDF2-SHA256';
  iterations: number;
  saltB64: string;
  ivB64: string;
  ciphertextB64: string;
  updatedAt: string;
}

const DB_NAME = 'iraqyar_vault_v7';
const STORE_NAME = 'vault';
const VAULT_RECORD_KEY = 'primary_encrypted_vault';
const PBKDF2_ITERATIONS = 150_000;

function bytesToBase64(bytes: Uint8Array): string {
  if (typeof Buffer !== 'undefined') {
    return Buffer.from(bytes).toString('base64');
  }
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64ToBytes(b64: string): Uint8Array {
  if (typeof Buffer !== 'undefined') {
    return new Uint8Array(Buffer.from(b64, 'base64'));
  }
  const binary = atob(b64);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

async function deriveAesKey(passphrase: string, salt: Uint8Array, iterations: number): Promise<CryptoKey> {
  const enc = new TextEncoder();
  const baseKey = await globalThis.crypto.subtle.importKey(
    'raw',
    enc.encode(passphrase),
    { name: 'PBKDF2' },
    false,
    ['deriveKey']
  );
  return globalThis.crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: salt as BufferSource,
      iterations,
      hash: 'SHA-256',
    },
    baseKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

export async function encryptVaultItems(
  items: VaultItem[],
  passphrase: string
): Promise<EncryptedVaultBlob> {
  if (!passphrase || passphrase.length < 6) {
    throw new Error('رمز گاوصندوق باید حداقل ۶ کاراکتر باشد.');
  }
  const salt = globalThis.crypto.getRandomValues(new Uint8Array(16));
  const iv = globalThis.crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveAesKey(passphrase, salt, PBKDF2_ITERATIONS);
  const plaintext = new TextEncoder().encode(JSON.stringify({ items }));
  const encryptedBuf = await globalThis.crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    key,
    plaintext
  );
  return {
    schemaVersion: 1,
    algorithm: 'AES-GCM-256',
    kdf: 'PBKDF2-SHA256',
    iterations: PBKDF2_ITERATIONS,
    saltB64: bytesToBase64(salt),
    ivB64: bytesToBase64(iv),
    ciphertextB64: bytesToBase64(new Uint8Array(encryptedBuf)),
    updatedAt: new Date().toISOString(),
  };
}

export async function decryptVaultItems(
  blob: EncryptedVaultBlob,
  passphrase: string
): Promise<VaultItem[]> {
  if (!blob || blob.schemaVersion !== 1 || blob.algorithm !== 'AES-GCM-256') {
    throw new Error('ساختار فایل رمزنگاری‌شده نامعتبر است.');
  }
  const salt = base64ToBytes(blob.saltB64);
  const iv = base64ToBytes(blob.ivB64);
  const ciphertext = base64ToBytes(blob.ciphertextB64);
  const iterations =
    typeof blob.iterations === 'number' && blob.iterations >= 10_000
      ? blob.iterations
      : PBKDF2_ITERATIONS;
  const key = await deriveAesKey(passphrase, salt, iterations);
  try {
    const decryptedBuf = await globalThis.crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: iv as BufferSource },
      key,
      ciphertext as BufferSource
    );
    const parsed = JSON.parse(new TextDecoder().decode(decryptedBuf)) as { items?: unknown };
    if (!Array.isArray(parsed.items)) return [];
    return parsed.items as VaultItem[];
  } catch {
    throw new Error('رمز عبور اشتباه است یا فایل آسیب دیده است.');
  }
}

export function isValidEncryptedVaultBlob(input: unknown): input is EncryptedVaultBlob {
  if (!input || typeof input !== 'object') return false;
  const b = input as Record<string, unknown>;
  return (
    b.schemaVersion === 1 &&
    b.algorithm === 'AES-GCM-256' &&
    b.kdf === 'PBKDF2-SHA256' &&
    typeof b.saltB64 === 'string' &&
    typeof b.ivB64 === 'string' &&
    typeof b.ciphertextB64 === 'string'
  );
}

function openVaultDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function loadEncryptedVaultFromDb(): Promise<EncryptedVaultBlob | null> {
  if (typeof indexedDB === 'undefined') return null;
  try {
    const db = await openVaultDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const getReq = store.get(VAULT_RECORD_KEY);
      getReq.onsuccess = () => {
        const val = getReq.result;
        resolve(isValidEncryptedVaultBlob(val) ? val : null);
      };
      getReq.onerror = () => reject(getReq.error);
    });
  } catch {
    return null;
  }
}

export async function saveEncryptedVaultToDb(blob: EncryptedVaultBlob): Promise<void> {
  if (typeof indexedDB === 'undefined') return;
  const db = await openVaultDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).put(blob, VAULT_RECORD_KEY);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function clearEncryptedVaultDb(): Promise<void> {
  if (typeof indexedDB === 'undefined') return;
  const db = await openVaultDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).delete(VAULT_RECORD_KEY);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}
