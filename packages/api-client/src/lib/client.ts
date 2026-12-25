import ky from "ky";

let baseUrl = "/api";
let tenantSlug: string | null = null;
let authToken: string | null = null;

function createClient() {
  return ky.create({
    prefixUrl: baseUrl,
    hooks: {
      beforeRequest: [
        (request) => {
          if (tenantSlug) {
            request.headers.set("x-tenant-slug", tenantSlug);
          }
          if (authToken) {
            request.headers.set("Authorization", `Bearer ${authToken}`);
          }
        },
      ],
    },
    retry: {
      limit: 2,
      statusCodes: [408, 413, 429, 500, 502, 503, 504],
    },
    timeout: 30000,
  });
}

export let apiClient = createClient();

export function configureApiClient(options: {
  baseUrl?: string;
  tenantSlug?: string;
  authToken?: string;
}) {
  if (options.baseUrl) baseUrl = options.baseUrl;
  if (options.tenantSlug) tenantSlug = options.tenantSlug;
  if (options.authToken !== undefined) authToken = options.authToken;
  apiClient = createClient();
}

// Bearer token for native clients; read at request time by the beforeRequest hook.
export function setAuthToken(token: string | null) {
  authToken = token;
}

export async function apiFetch<T>(
  path: string,
  options?: Parameters<typeof apiClient.get>[1],
): Promise<T> {
  return apiClient.get(path, options).json<T>();
}

export async function apiPost<T>(
  path: string,
  data?: unknown,
  options?: Parameters<typeof apiClient.post>[1],
): Promise<T> {
  return apiClient.post(path, { json: data, ...options }).json<T>();
}

export async function apiPatch<T>(
  path: string,
  data?: unknown,
  options?: Parameters<typeof apiClient.patch>[1],
): Promise<T> {
  return apiClient.patch(path, { json: data, ...options }).json<T>();
}

export async function apiDelete<T>(
  path: string,
  options?: Parameters<typeof apiClient.delete>[1],
): Promise<T> {
  return apiClient.delete(path, options).json<T>();
}

