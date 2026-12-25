import { configureApiClient, setAuthToken } from "@nimasu/qk-api-client";
import { API_BASE_URL, API_HOST } from "./config";
import {
  saveToken,
  saveTenantSlug,
  clearToken,
  clearTenant,
  getToken,
} from "./auth-store";

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  avatarUrl?: string | null;
}

// Point the shared api-client at this backend + tenant. Called on sign-in and
// on cold-start bootstrap so every hook request carries the right headers.
export function applyClientConfig(tenantSlug: string, token: string | null) {
  configureApiClient({ baseUrl: API_BASE_URL, tenantSlug });
  setAuthToken(token);
}

export async function signInWithPassword(params: {
  email: string;
  password: string;
  tenantSlug: string;
}): Promise<AuthUser> {
  const { email, password, tenantSlug } = params;

  // Raw fetch (not the ky client) so we can read the `set-auth-token` response
  // header, which carries the full bearer token for native clients.
  const res = await fetch(`${API_HOST}/api/auth/sign-in/email`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-tenant-slug": tenantSlug,
    },
    body: JSON.stringify({ email, password }),
  });

  if (!res.ok) {
    let message = "Sign in failed";
    try {
      const body = (await res.json()) as { message?: string };
      if (body?.message) message = body.message;
    } catch {
      // non-JSON error body — keep default message
    }
    throw new Error(message);
  }

  const token = res.headers.get("set-auth-token");
  if (!token) {
    throw new Error("No auth token returned by server");
  }

  const body = (await res.json()) as { user: AuthUser };

  await saveToken(token);
  await saveTenantSlug(tenantSlug);
  applyClientConfig(tenantSlug, token);

  return body.user;
}

export async function signOut(): Promise<void> {
  const token = await getToken();
  try {
    await fetch(`${API_HOST}/api/auth/sign-out`, {
      method: "POST",
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
  } catch {
    // Best-effort server sign-out; local state is cleared regardless.
  }
  await clearToken();
  await clearTenant();
  setAuthToken(null);
}

export async function getCurrentUser(): Promise<AuthUser | null> {
  const token = await getToken();
  if (!token) return null;

  const res = await fetch(`${API_HOST}/api/auth/get-session`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) return null;

  const body = (await res.json()) as { user?: AuthUser } | null;
  return body?.user ?? null;
}

