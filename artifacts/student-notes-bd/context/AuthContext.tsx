import AsyncStorage from "@react-native-async-storage/async-storage";
import * as SecureStore from "expo-secure-store";
import React, { createContext, useContext, useEffect, useState } from "react";
import { Platform } from "react-native";
import { decryptText, encryptText, safeDecryptObject } from "@/utils/crypto";
import { IS_DEMO, NetworkError, rpc, uploadAvatar } from "@/constants/supabase";

export interface User {
  id: number;
  name: string;
  email: string;
  avatarUrl?: string | null;
  role: "user" | "admin";
  points?: number;
  token: string;
  loginAt?: number;
}

export interface UpdateProfileOptions {
  name?: string;
  currentPassword?: string;
  newPassword?: string;
  deleteAccount?: boolean;
  avatarUri?: string;
  avatarName?: string;
  avatarType?: string;
  avatarFile?: Blob;
}

interface AuthContextType {
  user: User | null;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  updateProfile: (opts: UpdateProfileOptions) => Promise<void>;
  refreshUser: () => Promise<void>;
  isLoggedIn: boolean;
}

const AuthContext = createContext<AuthContextType | null>(null);

// ── Storage keys ──────────────────────────────────────────────────────────────
const USER_SESSION_KEY   = "snbd_user_session";

// ── Platform-aware secure storage ─────────────────────────────────────────────
async function secureSet(key: string, value: string): Promise<void> {
  if (Platform.OS === "web") {
    await AsyncStorage.setItem(key + "_web_enc", encryptText(value));
  } else {
    await SecureStore.setItemAsync(key, value);
  }
}

async function secureGet(key: string): Promise<string | null> {
  if (Platform.OS === "web") {
    const raw = await AsyncStorage.getItem(key + "_web_enc");
    if (!raw) return null;
    try { return decryptText(raw); } catch { return null; }
  }
  return SecureStore.getItemAsync(key);
}

async function secureDelete(key: string): Promise<void> {
  if (Platform.OS === "web") {
    await AsyncStorage.removeItem(key + "_web_enc");
  } else {
    await SecureStore.deleteItemAsync(key);
  }
}

// ── Security constants ────────────────────────────────────────────────────────
const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days (matches JWT)

// ── Session helpers ────────────────────────────────────────────────────────────
async function loadUserFromStorage(): Promise<User | null> {
  try {
    const raw = await secureGet(USER_SESSION_KEY);
    if (raw) {
      const u: User = JSON.parse(raw);
      if (u.loginAt && Date.now() - u.loginAt > SESSION_TTL_MS) {
        await secureDelete(USER_SESSION_KEY);
        return null;
      }
      return u;
    }
    // Migrate legacy session
    const legacy = await AsyncStorage.getItem("user_enc");
    if (legacy) {
      const u = safeDecryptObject<User>(legacy);
      if (u && u.loginAt && Date.now() - u.loginAt <= SESSION_TTL_MS) {
        await secureSet(USER_SESSION_KEY, JSON.stringify(u));
        await AsyncStorage.removeItem("user_enc");
        return u;
      }
      await AsyncStorage.removeItem("user_enc");
    }
    return null;
  } catch {
    return null;
  }
}

async function persistUser(u: User) {
  await secureSet(USER_SESSION_KEY, JSON.stringify(u));
}

async function clearUserFromStorage() {
  try { await secureDelete(USER_SESSION_KEY); } catch {}
  try { await AsyncStorage.removeItem("user_enc"); } catch {}
}

// ── Input sanitization ────────────────────────────────────────────────────────
function sanitizeEmail(e: string) { return e.trim().toLowerCase().slice(0, 254); }
function sanitizeName(n: string)  { return n.trim().replace(/[<>'"]/g, "").slice(0, 100); }
function validatePassword(p: string) {
  if (p.length < 6)   throw new Error("Password must be at least 6 characters.");
  if (p.length > 128) throw new Error("Password is too long.");
}
function isValidEmail(e: string) { return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e); }

// ── Provider ──────────────────────────────────────────────────────────────────
export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser]           = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const u = await loadUserFromStorage();
        if (u) {
          setUser(u);
          // Drop sessions from the old backend / expired sessions; refresh points.
          if (!IS_DEMO) {
            try {
              const fresh = await rpc<any>("me", { p_token: u.token });
              const merged = { ...u, ...fresh };
              setUser(merged);
              await persistUser(merged);
            } catch (e) {
              if (!(e instanceof NetworkError)) { setUser(null); await clearUserFromStorage(); }
            }
          }
        }
      } finally {
        setIsLoading(false);
      }
    })();
  }, []);

  async function saveUser(u: User) {
    setUser(u);
    await persistUser(u);
  }

  function requireServer() {
    if (IS_DEMO) throw new Error("App is not configured. Please contact support.");
  }

  /* ── login ─────────────────────────────────────────────────────────── */
  async function login(email: string, password: string) {
    requireServer();
    const res = await rpc<{ user?: any; token?: string; error?: string }>("login", {
      p_email: sanitizeEmail(email),
      p_password: password,
    });
    if (res.error || !res.user || !res.token) throw new Error(res.error || "Login failed");
    await saveUser({ ...res.user, token: res.token, loginAt: Date.now() });
  }

  /* ── register ──────────────────────────────────────────────────────── */
  async function register(name: string, email: string, password: string) {
    requireServer();
    const cleanEmail = sanitizeEmail(email);
    const cleanName  = sanitizeName(name);
    validatePassword(password);
    if (!isValidEmail(cleanEmail)) throw new Error("Invalid email address.");
    const res = await rpc<{ user: any; token: string }>("register", {
      p_name: cleanName,
      p_email: cleanEmail,
      p_password: password,
    });
    await saveUser({ ...res.user, token: res.token, loginAt: Date.now() });
  }

  /* ── refreshUser (points, role, name) ──────────────────────────────── */
  async function refreshUser() {
    if (!user?.token || IS_DEMO) return;
    try {
      const fresh = await rpc<any>("me", { p_token: user.token });
      await saveUser({ ...user, ...fresh });
    } catch (e) {
      if (e instanceof NetworkError) return;       // offline: keep session
      setUser(null);                                // invalid/expired session
      await clearUserFromStorage();
    }
  }

  /* ── updateProfile ─────────────────────────────────────────────────── */
  async function updateProfile(opts: UpdateProfileOptions) {
    if (!user) throw new Error("Not logged in");
    requireServer();
    if (opts.name && opts.name.trim().length === 0) throw new Error("Name cannot be empty.");
    if (opts.newPassword) validatePassword(opts.newPassword);

    let nextUser = user;
    if (opts.name || opts.newPassword) {
      const updated = await rpc<any>("update_profile", {
        p_token: user.token,
        p_name: opts.name ? sanitizeName(opts.name) : null,
        p_current_password: opts.currentPassword ?? null,
        p_new_password: opts.newPassword ?? null,
      });
      nextUser = { ...nextUser, ...updated };
    }

    if (opts.avatarUri) {
      const blob: Blob = opts.avatarFile ?? (await (await fetch(opts.avatarUri)).blob());
      const url = await uploadAvatar(user.id, blob, opts.avatarType || blob.type || "image/jpeg");
      const updated = await rpc<any>("set_avatar", { p_token: user.token, p_avatar_url: url });
      nextUser = { ...nextUser, ...updated };
    }

    await saveUser(nextUser);
  }

  /* ── logout ─────────────────────────────────────────────────────────── */
  async function logout() {
    const token = user?.token;
    setUser(null);
    await clearUserFromStorage();
    if (token && !IS_DEMO) { try { await rpc("logout", { p_token: token }, 5000); } catch {} }
  }

  return (
    <AuthContext.Provider value={{ user, isLoading, login, register, logout, updateProfile, refreshUser, isLoggedIn: !!user }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
