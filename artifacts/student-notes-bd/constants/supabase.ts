/**
 * Student Notes BD — Supabase client (no extra dependency, plain fetch).
 *
 * All data lives in the dedicated Postgres schema "snbd" and is reached ONLY
 * through RPC functions (see snbd_supabase_schema.sql). The publishable key is
 * safe to ship in the app. NEVER put a secret / service_role key here.
 */
export const SUPABASE_URL =
  process.env.EXPO_PUBLIC_SUPABASE_URL || "https://dmcyeawqfhyrlodorohs.supabase.co";
export const SUPABASE_KEY =
  process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
  "sb_publishable_kF6-wmCW7ooafi2qkGstew_eSEwMd6W";

export const IS_DEMO = !SUPABASE_URL || !SUPABASE_KEY;
export const SCHEMA = "snbd";
export const AVATAR_BUCKET = "snbd-avatars";

export class NetworkError extends Error {
  constructor(message = "ইন্টারনেট সংযোগ নেই। Internet চালু করে আবার চেষ্টা করুন।") {
    super(message);
    this.name = "NetworkError";
  }
}

function baseHeaders(extra: Record<string, string> = {}) {
  return { apikey: SUPABASE_KEY, ...extra };
}

async function timedFetch(url: string, init: RequestInit, ms: number) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), ms);
  try {
    return await fetch(url, { ...init, signal: ctrl.signal });
  } catch {
    throw new NetworkError();
  } finally {
    clearTimeout(timer);
  }
}

/** Call a function in the snbd schema. Throws Error(message) on failure. */
export async function rpc<T = any>(
  fn: string,
  args: Record<string, unknown> = {},
  ms = 15000,
): Promise<T> {
  const res = await timedFetch(
    `${SUPABASE_URL}/rest/v1/rpc/${fn}`,
    {
      method: "POST",
      headers: baseHeaders({
        "Content-Type": "application/json",
        Accept: "application/json",
        "Content-Profile": SCHEMA,
        "Accept-Profile": SCHEMA,
      }),
      body: JSON.stringify(args),
    },
    ms,
  );

  const text = await res.text();
  let data: any = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = null; }

  if (!res.ok) {
    if (data?.code === "PGRST106" || data?.code === "PGRST202") {
      throw new Error("Server setup incomplete (schema snbd). Please contact support.");
    }
    throw new Error(data?.message || "Something went wrong. Please try again.");
  }
  return data as T;
}

/** Upload a profile picture to the snbd-avatars bucket; returns its public URL. */
export async function uploadAvatar(
  userId: number,
  blob: Blob,
  mimeType: string,
): Promise<string> {
  const allowed: Record<string, string> = {
    "image/jpeg": "jpg", "image/jpg": "jpg", "image/png": "png", "image/webp": "webp",
  };
  const type = allowed[mimeType] ? mimeType : blob.type;
  const ext = allowed[type];
  if (!ext) throw new Error("Only JPG, PNG or WEBP pictures are allowed.");
  if (blob.size > 2 * 1024 * 1024) throw new Error("Picture must be smaller than 2 MB.");

  const path = `u${userId}_${Date.now()}.${ext}`;
  const res = await timedFetch(
    `${SUPABASE_URL}/storage/v1/object/${AVATAR_BUCKET}/${path}`,
    {
      method: "POST",
      headers: baseHeaders({ "Content-Type": type, "x-upsert": "false" }),
      body: blob,
    },
    30000,
  );
  if (!res.ok) throw new Error("Profile picture upload failed. Please try again.");
  return `${SUPABASE_URL}/storage/v1/object/public/${AVATAR_BUCKET}/${path}`;
}
