import { readFileSync, statSync } from 'node:fs';
import { resolve } from 'node:path';

const APP_VERSION_META =
  /<meta\s+name=["']everdash-app-version["']\s+content=["']([^"']+)["']\s*\/?>/i;

export function extractAppVersionFromHtml(html: string): string | undefined {
  const match = APP_VERSION_META.exec(html);
  const value = match?.[1]?.trim();

  return value || undefined;
}

export function createAppVersionReader(
  staticDirectory?: string,
  explicitVersion?: string,
): () => string | undefined {
  const fixed = explicitVersion?.trim();
  if (fixed) {
    return () => fixed;
  }

  if (!staticDirectory) {
    return () => undefined;
  }

  const indexPath = resolve(staticDirectory, 'index.html');
  let cachedMtimeMs: number | null = null;
  let cachedVersion: string | undefined;

  return () => {
    try {
      const stats = statSync(indexPath);

      if (cachedMtimeMs !== stats.mtimeMs) {
        cachedMtimeMs = stats.mtimeMs;
        cachedVersion = extractAppVersionFromHtml(readFileSync(indexPath, 'utf-8'));
      }

      return cachedVersion;
    } catch {
      cachedMtimeMs = null;
      cachedVersion = undefined;

      return undefined;
    }
  };
}
