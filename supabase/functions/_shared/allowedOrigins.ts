/** Client-supplied origins must be origins, not URLs with credentials, paths or queries. */
export const FALLBACK_ORIGIN = "https://findrapp.fr";
const PUBLISHED_ORIGINS = new Set([
  FALLBACK_ORIGIN,
  "https://www.findrapp.fr",
  "https://findr-connection-finder.lovable.app",
]);

export function allowedOrigin(value: unknown, allowDevelopment = false): string {
  if (typeof value !== "string") return FALLBACK_ORIGIN;
  try {
    const url = new URL(value);
    if (url.username || url.password || url.search || url.hash || url.pathname !== "/") return FALLBACK_ORIGIN;
    if (PUBLISHED_ORIGINS.has(url.origin)) return url.origin;
    if (allowDevelopment && (
      (url.protocol === "https:" && !url.port && url.hostname.endsWith(".lovable.app")) ||
      (url.protocol === "http:" && url.hostname === "localhost")
    )) return url.origin;
  } catch { /* Invalid or relative origin: use the published destination. */ }
  return FALLBACK_ORIGIN;
}
