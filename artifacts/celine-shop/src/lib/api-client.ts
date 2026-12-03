import { getApiBaseUrl } from "./api";
import { toast } from "@/hooks/use-toast";

/** Small typed-enough helper for operational endpoints not yet in the generated OpenAPI client. */
export async function apiClient<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = localStorage.getItem("celine_token");
  const response = await fetch(`${getApiBaseUrl()}${path}`, {
    ...init,
    headers: {
      ...(init.body ? { "Content-Type": "application/json" } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...init.headers,
    },
  });
  const payload = await response.json().catch(() => null);
  if (!response.ok) {
    const message = payload?.error || "Une erreur est survenue.";
    toast({
      title: "Erreur",
      description: message,
      variant: "default",
    });
    throw new Error(message);
  }
  return payload as T;
}
