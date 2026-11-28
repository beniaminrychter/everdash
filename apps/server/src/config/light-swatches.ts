import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  DEFAULT_LIGHT_SWATCHES,
  normalizeSavedLightSwatches,
} from '@everdash/contracts/types/lightSwatches';
import type { SavedLightSwatch } from '@everdash/contracts/types/lightSwatches';
import { ensurePrivateDirectory, writeAtomicJson } from '../persistence/atomic-json';

interface PersistedSwatchesFile {
  version: 1;
  swatches: SavedLightSwatch[];
}

export interface LightSwatchesRepositoryOptions {
  directory: string;
}

export class LightSwatchesRepository {
  private readonly filePath: string;
  private cached: SavedLightSwatch[] | null = null;
  private queue: Promise<void> = Promise.resolve();

  constructor(private readonly options: LightSwatchesRepositoryOptions) {
    this.filePath = join(options.directory, 'light-swatches.json');
  }

  read(): SavedLightSwatch[] {
    if (this.cached !== null) {
      return this.cached.map((item) => ({ ...item }));
    }

    if (!existsSync(this.filePath)) {
      this.cached = DEFAULT_LIGHT_SWATCHES.map((item) => ({ ...item }));
      return this.cached.map((item) => ({ ...item }));
    }

    try {
      const parsed: unknown = JSON.parse(readFileSync(this.filePath, 'utf8'));
      const raw =
        typeof parsed === 'object' && parsed !== null && 'swatches' in parsed
          ? (parsed as { swatches: unknown }).swatches
          : null;
      const normalized = normalizeSavedLightSwatches(raw);
      this.cached = normalized ?? DEFAULT_LIGHT_SWATCHES.map((item) => ({ ...item }));
    } catch {
      this.cached = DEFAULT_LIGHT_SWATCHES.map((item) => ({ ...item }));
    }

    return this.cached.map((item) => ({ ...item }));
  }

  async save(swatches: readonly SavedLightSwatch[]): Promise<SavedLightSwatch[]> {
    const normalized = normalizeSavedLightSwatches(swatches);

    if (normalized === null) {
      throw new Error('Invalid light swatches payload.');
    }

    const result = this.queue.then(() => {
      ensurePrivateDirectory(this.options.directory);
      const payload: PersistedSwatchesFile = {
        swatches: normalized,
        version: 1,
      };
      writeAtomicJson(this.filePath, payload);
      this.cached = normalized;

      return normalized.map((item) => ({ ...item }));
    });

    this.queue = result.then(
      () => undefined,
      () => undefined,
    );

    return result;
  }
}
