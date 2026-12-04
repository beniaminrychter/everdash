import { normalizeSavedLightSwatches } from '@everdash/contracts/types/lightSwatches';
import type { SavedLightSwatch } from '@everdash/contracts/types/lightSwatches';
import { applyTabletSessionHeader } from '@everdash/dashboard/shared/auth/tabletSession';

function requestSwatches(
  method: 'GET' | 'PUT',
  body?: { swatches: readonly SavedLightSwatch[] },
): Promise<SavedLightSwatch[]> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open(method, 'api/light-swatches');
    xhr.timeout = 10_000;
    xhr.setRequestHeader('Accept', 'application/json');
    applyTabletSessionHeader(xhr);

    if (body !== undefined) {
      xhr.setRequestHeader('Content-Type', 'application/json');
      xhr.setRequestHeader('X-EverDash-Request', '1');
    }

    xhr.addEventListener('load', () => {
      let parsed: unknown;

      try {
        parsed = JSON.parse(xhr.responseText);
      } catch {
        reject(new Error('EverDash returned an invalid response.'));
        return;
      }

      if (xhr.status < 200 || xhr.status >= 300) {
        reject(new Error('The request failed. Try again.'));
        return;
      }

      const raw =
        typeof parsed === 'object' && parsed !== null && 'swatches' in parsed
          ? (parsed as { swatches: unknown }).swatches
          : null;
      const normalized = normalizeSavedLightSwatches(raw);

      if (normalized === null) {
        reject(new Error('EverDash returned an invalid response.'));
        return;
      }

      resolve(normalized);
    });

    xhr.addEventListener('error', () =>
      reject(new Error('Cannot reach EverDash. Check the connection and retry.')),
    );
    xhr.addEventListener('timeout', () =>
      reject(new Error('EverDash did not respond in time. Try again.')),
    );
    xhr.send(body === undefined ? null : JSON.stringify(body));
  });
}

export const lightSwatchesApi = {
  get: () => requestSwatches('GET'),
  save: (swatches: readonly SavedLightSwatch[]) => requestSwatches('PUT', { swatches }),
};
