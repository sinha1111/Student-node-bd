/**
 * Cryptographic utilities for Student Notes BD
 *
 * Passwords  → SHA-256 hashed (one-way, irreversible)
 * Stored data → XOR stream cipher + Base64 encoding (encryption at rest)
 * Tokens     → cryptographically random 32-byte hex strings
 *
 * Sensitive auth sessions are stored in expo-secure-store (device Keychain/Keystore).
 * Other encrypted data uses XOR+Base64 as an obfuscation layer in AsyncStorage.
 */
import * as ExpoC from "expo-crypto";

const APP_SECRET = "SNBD_2026_S3cur3K3y!#Appl!c4t!0n$Enc_v1";
const HASH_SALT  = "snbd_pwsalt_2026_bd_student_notes";

// ── Password hashing (SHA-256 + salt — one-way) ──────────────────────────────
export async function hashPassword(plain: string): Promise<string> {
  return ExpoC.digestStringAsync(
    ExpoC.CryptoDigestAlgorithm.SHA256,
    `${HASH_SALT}:${plain}:${APP_SECRET}`
  );
}

// ── Cryptographically random session token (32-byte hex) ─────────────────────
export async function generateSecureToken(): Promise<string> {
  const bytes = await ExpoC.getRandomBytesAsync(32);
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

// ── Symmetric encryption for AsyncStorage (XOR stream cipher + Base64) ────────
export function encryptText(text: string): string {
  const key = APP_SECRET;
  let xored = "";
  for (let i = 0; i < text.length; i++) {
    xored += String.fromCharCode(
      text.charCodeAt(i) ^ key.charCodeAt(i % key.length)
    );
  }
  return btoa(unescape(encodeURIComponent(xored)));
}

export function decryptText(encrypted: string): string {
  const key = APP_SECRET;
  const raw = decodeURIComponent(escape(atob(encrypted)));
  let result = "";
  for (let i = 0; i < raw.length; i++) {
    result += String.fromCharCode(
      raw.charCodeAt(i) ^ key.charCodeAt(i % key.length)
    );
  }
  return result;
}

export function encryptObject<T>(obj: T): string {
  return encryptText(JSON.stringify(obj));
}

export function decryptObject<T>(encrypted: string): T {
  return JSON.parse(decryptText(encrypted)) as T;
}

export function safeDecryptObject<T>(raw: string): T | null {
  try {
    return decryptObject<T>(raw);
  } catch {
    try {
      return JSON.parse(raw) as T;
    } catch {
      return null;
    }
  }
}
