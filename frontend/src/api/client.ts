const API_BASE = import.meta.env.VITE_API_URL || "/api/v1";

export function formatINR(amount: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(amount);
}

export function authMediaUrl(url: string, download = false): string {
  if (!url) return "";
  if (url.startsWith("/api/v1/activities/files/")) {
    const params = new URLSearchParams();
    const token = localStorage.getItem("playschool_token");
    if (token) params.set("token", token);
    if (download) params.set("download", "1");
    const qs = params.toString();
    if (qs) {
      const sep = url.includes("?") ? "&" : "?";
      return `${url}${sep}${qs}`;
    }
  }
  return url;
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const token = localStorage.getItem("playschool_token");
  const headers = new Headers(options.headers || {});
  if (!(options.body instanceof FormData) && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  if (!response.ok) {
    let message = `Request failed (${response.status})`;
    try {
      const data = await response.json();
      if (data?.detail) {
        message = typeof data.detail === "string" ? data.detail : JSON.stringify(data.detail);
      }
    } catch {
      // ignore non-json errors
    }
    throw new Error(message);
  }

  return response.json() as Promise<T>;
}
