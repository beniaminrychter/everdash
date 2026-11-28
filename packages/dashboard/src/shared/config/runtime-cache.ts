export const runtimeConfigStorageKey = 'everdash:offline-config:v1';

export function clearOfflineRuntimeConfig(): void {
  try {
    localStorage.removeItem(runtimeConfigStorageKey);
  } catch {
    // Browser storage is optional; server authorization remains authoritative.
  }
}
