import * as SecureStore from "expo-secure-store";

const TOKEN_KEY = "nimasu.qk.auth.token";
const TENANT_KEY = "nimasu.qk.tenant.slug";

export async function saveToken(token: string): Promise<void> {
  await SecureStore.setItemAsync(TOKEN_KEY, token);
}

export async function getToken(): Promise<string | null> {
  return SecureStore.getItemAsync(TOKEN_KEY);
}

export async function clearToken(): Promise<void> {
  await SecureStore.deleteItemAsync(TOKEN_KEY);
}

export async function saveTenantSlug(slug: string): Promise<void> {
  await SecureStore.setItemAsync(TENANT_KEY, slug);
}

export async function getTenantSlug(): Promise<string | null> {
  return SecureStore.getItemAsync(TENANT_KEY);
}

export async function clearTenant(): Promise<void> {
  await SecureStore.deleteItemAsync(TENANT_KEY);
}

