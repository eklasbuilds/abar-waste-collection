"use client";
/** Every call to Express goes through here, so the bearer token is attached in one place. */

export const API_URL = (process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000").replace(/\/$/, "");

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public code?: string,
    public errors?: Record<string, string>,
  ) {
    super(message);
  }
}

// Kept in memory only. The long-lived session stays in an httpOnly cookie that scripts cannot read.
let token: { value: string; expiresAt: number } | null = null;
let pending: Promise<string | null> | null = null;

export const clearToken = () => {
  token = null;
};

async function getToken(): Promise<string | null> {
  if (token && token.expiresAt - Date.now() > 30_000) return token.value;
  pending ??= fetch("/api/auth/token")
    .then(async (res) => {
      if (!res.ok) return null;
      const { token: value } = (await res.json()) as { token: string };
      const { exp } = JSON.parse(atob(value.split(".")[1].replaceAll("-", "+").replaceAll("_", "/"))) as { exp: number };
      token = { value, expiresAt: exp * 1000 };
      return value;
    })
    .finally(() => {
      pending = null;
    });
  return pending;
}

type Options = { method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE"; body?: unknown; public?: boolean };

export async function api<T>(path: string, options: Options = {}, isRetry = false): Promise<T> {
  const isForm = options.body instanceof FormData;
  let response: Response;
  try {
    const bearer = options.public ? null : await getToken();
    response = await fetch(`${API_URL}/api${path}`, {
      method: options.method ?? "GET",
      headers: {
        ...(bearer && { Authorization: `Bearer ${bearer}` }),
        ...(options.body !== undefined && !isForm && { "Content-Type": "application/json" }),
      },
      body: isForm ? (options.body as FormData) : options.body === undefined ? undefined : JSON.stringify(options.body),
    });
  } catch {
    throw new ApiError(0, "We could not reach the server. Check your connection and try again.", "NETWORK");
  }
  if (response.status === 401 && !options.public) {
    clearToken();
    if (!isRetry) return api<T>(path, options, true);
    // A full page load on purpose: it drops all cached private data
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.assign(`/unauthorized?next=${encodeURIComponent(window.location.pathname)}`);
  }
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    throw new ApiError(response.status, data?.message ?? "Something went wrong. Please try again.", data?.code, data?.errors);
  }
  return data as T;
}

export const errorMessage = (error: unknown) => (error instanceof Error ? error.message : "Something went wrong. Please try again.");

export const query = (params: Record<string, string | number | undefined>) => {
  const entries = Object.entries(params).filter(([, v]) => v !== undefined && v !== "");
  return entries.length ? `?${new URLSearchParams(entries.map(([k, v]) => [k, String(v)]))}` : "";
};
