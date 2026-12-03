/**
 * Returns the base URL for direct API calls (image upload, etc.)
 * Works in both dev (Replit proxy) and production.
 */
export function getApiBaseUrl(): string {
  // In Vite, BASE_URL ends with '/' — trim it, then append /api
  const base = import.meta.env.BASE_URL?.replace(/\/$/, "") || "";
  return `${base}/api`;
}
