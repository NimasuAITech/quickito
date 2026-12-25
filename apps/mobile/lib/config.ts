import Constants from "expo-constants";

// Resolves the backend host the mobile app talks to, in priority order:
//   1. EXPO_PUBLIC_API_URL   — explicit override (set per-environment / deployed)
//   2. Metro LAN host        — physical devices reach the dev machine over LAN
//   3. http://localhost:3000 — iOS simulator / Android emulator loopback
function resolveHost(): string {
  const explicit = process.env.EXPO_PUBLIC_API_URL;
  if (explicit) return explicit.replace(/\/$/, "");

  const hostUri = Constants.expoConfig?.hostUri;
  if (hostUri) {
    const host = hostUri.split(":")[0];
    if (host) return `http://${host}:3000`;
  }

  return "http://localhost:3000";
}

export const API_HOST = resolveHost();
export const API_PREFIX = "/api";

// Full base URL handed to configureApiClient (hooks call relative paths like
// "qk/enquiries", which resolve under <host>/api — matching apps/web/api/qk/*).
export const API_BASE_URL = `${API_HOST}${API_PREFIX}`;

