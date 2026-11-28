import type { Request } from "express";

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "0.0.0.0", "::1"]);

function firstHeaderValue(value: string | string[] | undefined): string {
  const raw = Array.isArray(value) ? value[0] : value;
  return raw?.split(",")[0]?.trim() ?? "";
}

function requestOrigin(req: Request): string {
  const host = firstHeaderValue(req.headers["x-forwarded-host"]) ||
    firstHeaderValue(req.headers.host);
  const proto = firstHeaderValue(req.headers["x-forwarded-proto"]) || "https";
  return host ? `${proto}://${host}` : "";
}

/**
 * Uploaded notes created by older builds can contain localhost or relative
 * file URLs. Those URLs work on the development machine but never on a phone.
 * Resolve them against the public host used for the current API request.
 */
export function publicFileUrl(fileUrl: string, req: Request): string {
  const raw = fileUrl.trim();
  const origin = requestOrigin(req);
  if (!raw || !origin) return raw;

  if (raw.startsWith("uploads/")) {
    return `${origin}/api/files/${raw.slice("uploads/".length)}`;
  }

  try {
    const url = new URL(raw);
    if (LOCAL_HOSTS.has(url.hostname)) {
      url.protocol = new URL(origin).protocol;
      url.host = new URL(origin).host;
    }
    return url.toString();
  } catch {
    if (raw.startsWith("/")) return `${origin}${raw}`;
    return raw;
  }
}