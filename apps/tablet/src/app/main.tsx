/* oxlint-disable no-use-before-define -- Dashboard bootstrap and retry callbacks are mutually recursive. */
import { RegisterDeviceGate } from './RegisterDeviceGate';
import { render } from 'preact';
import { useCallback, useEffect, useState } from 'preact/hooks';
import { App } from './App';
import { useRuntimeConfig } from './hooks/useRuntimeConfig';
import { registerWorker } from './registerWorker';
import { removeReloadMarker } from './hardReload';
import { checkForAppUpdate } from './appUpdate';
import { StatusPage } from './StatusPage';
import { validateDashboard } from '@everdash/contracts/config/validate';
import {
  applyTabletSessionHeader,
  clearTabletSession,
  getTabletSession,
  isValidTabletSessionToken,
  loadTabletSession,
  saveTabletSession,
} from '@everdash/dashboard/shared/auth/tabletSession';
import type { RuntimeSnapshot } from '@everdash/dashboard/features/configuration/data/api';
import { resolveLanguage } from '@everdash/ui/i18n/index';
import type { Language } from '@everdash/ui/i18n/index';

interface BootstrapResponse {
  mode?: 'direct' | 'management';
  configured?: boolean;
  revision?: string;
  config?: unknown;
  language?: string;
  appVersion?: string;
}

removeReloadMarker();

// Safari 12 only applies :active styles once a touch listener exists on the document.
document.addEventListener('touchstart', () => undefined, false);
const root = document.querySelector('#app')!;

function RuntimeApp({
  initial,
  mode,
  initiallyAuthorized = true,
  pinEnabled = false,
  defaultLanguage = 'en',
}: {
  initial: RuntimeSnapshot;
  mode: 'direct' | 'management';
  initiallyAuthorized?: boolean;
  pinEnabled?: boolean;
  defaultLanguage?: Language;
}) {
  const [accessLost, setAccessLost] = useState(false);
  const handleUnauthorized = useCallback(() => {
    try {
      localStorage.removeItem('everdash:offline-config:v1');
    } catch {
      // Ignore storage errors when returning to registration.
    }
    setAccessLost(true);
    loadDashboard();
  }, []);
  useEffect(() => {
    window.addEventListener('everdash-unauthorized', handleUnauthorized);

    return () => window.removeEventListener('everdash-unauthorized', handleUnauthorized);
  }, [handleUnauthorized]);
  const { snapshot, publish, authorized } = useRuntimeConfig(
    initial,
    handleUnauthorized,
    initiallyAuthorized,
  );
  useEffect(() => {
    try {
      localStorage.setItem('everdash:offline-config:v1', JSON.stringify(initial));
    } catch {
      // The runtime dashboard remains available without offline layout storage.
    }
  }, [initial]);
  if (accessLost) {
    return <p>Checking access…</p>;
  }
  const validated = validateDashboard(snapshot.config);
  if (!validated.ok) {
    return (
      <StatusPage mode="error" message="EverDash received an invalid dashboard configuration." />
    );
  }
  return (
    <App
      config={validated.config}
      dashboardDocument={snapshot.config}
      revision={snapshot.revision}
      mode={mode}
      onConfigPublished={publish}
      sessionAuthorized={authorized}
      pinEnabled={pinEnabled}
      defaultLanguage={defaultLanguage}
    />
  );
}

function loadAuthorizedDashboard(pinEnabled = false) {
  const xhr = new XMLHttpRequest();
  xhr.open('GET', 'api/bootstrap');
  xhr.timeout = 10_000;
  xhr.setRequestHeader('Accept', 'application/json');
  applyTabletSessionHeader(xhr);
  xhr.addEventListener('load', () => {
    let response: BootstrapResponse;
    try {
      response = JSON.parse(xhr.responseText) as BootstrapResponse;
    } catch {
      render(
        <StatusPage
          mode="error"
          message="EverDash returned an invalid response."
          onRetry={loadDashboard}
        />,
        root,
      );
      return;
    }
    if (xhr.status === 401 && 'code' in response && response.code === 'TABLET_ACCESS_REQUIRED') {
      loadDashboard();
      return;
    }
    if (xhr.status === 401 && response.mode === 'management') {
      render(<StatusPage mode="management" />, root);
      return;
    }
    if (xhr.status < 200 || xhr.status >= 300) {
      const message =
        response && 'message' in response && typeof response.message === 'string'
          ? response.message
          : 'EverDash could not be reached. Check the connection and retry.';
      render(<StatusPage mode="error" message={message} onRetry={loadDashboard} />, root);
      return;
    }
    checkForAppUpdate(response.appVersion);
    const parsed = validateDashboard(response.config);
    if (!parsed.ok) {
      render(
        <StatusPage
          mode="error"
          message="EverDash received an invalid dashboard configuration."
          onRetry={loadDashboard}
        />,
        root,
      );
      return;
    }
    const mode = response.mode === 'management' ? 'management' : 'direct';
    const defaultLanguage = resolveLanguage(response.language);
    render(
      <RuntimeApp
        initial={{ revision: response.revision ?? 'unrevisioned', config: parsed.document }}
        mode={mode}
        pinEnabled={pinEnabled}
        defaultLanguage={defaultLanguage}
      />,
      root,
    );
    if (response.mode !== 'management') {
      registerWorker();
    }
  });
  xhr.addEventListener('error', () => {
    render(<StatusPage mode="error" onRetry={loadDashboard} />, root);
  });
  xhr.addEventListener('timeout', () => {
    render(
      <StatusPage
        mode="error"
        message="EverDash did not respond in time. Try again."
        onRetry={loadDashboard}
      />,
      root,
    );
  });
  xhr.send();
}

function offline() {
  render(<p>EverDash is offline. Reconnect and reload.</p>, root);
}

let sessionRejectedAttempt = 0;
let accessCheckSequence = 0;

function loadDashboard(afterRegistration = false, attemptedAsyncRecovery = false) {
  const sequence = ++accessCheckSequence;
  const sentToken = getTabletSession();
  const request = new XMLHttpRequest();

  request.open('GET', '/api/access');
  request.timeout = 10000;
  applyTabletSessionHeader(request);
  request.addEventListener('load', () => {
    if (sequence !== accessCheckSequence) {
      return;
    }

    if (request.status < 200 || request.status >= 300) {
      render(
        <StatusPage
          mode="error"
          message="EverDash could not be reached. Check the connection and retry."
          onRetry={() => loadDashboard()}
        />,
        root,
      );
      return;
    }

    try {
      const access = JSON.parse(request.responseText) as {
        status?: string;
        sessionToken?: unknown;
        appVersion?: string;
      };
      checkForAppUpdate(access.appVersion);
      if (access.status === 'registered') {
        if (isValidTabletSessionToken(access.sessionToken)) {
          void saveTabletSession(access.sessionToken);
        }
        sessionRejectedAttempt = 0;
        loadAuthorizedDashboard(true);
      } else if (access.status === 'registration_required') {
        if (!attemptedAsyncRecovery) {
          void loadTabletSession().then((recovered) => {
            if (sequence !== accessCheckSequence) {
              return;
            }
            if (recovered && recovered !== sentToken) {
              loadDashboard(afterRegistration, true);
              return;
            }
            void clearTabletSession();
            if (afterRegistration) {
              sessionRejectedAttempt += 1;
            }
            render(
              <RegisterDeviceGate
                onRegistered={() => loadDashboard(true)}
                sessionErrorAttempt={sessionRejectedAttempt}
              />,
              root,
            );
          });
          return;
        }
        void clearTabletSession();
        if (afterRegistration) {
          sessionRejectedAttempt += 1;
        }
        render(
          <RegisterDeviceGate
            onRegistered={() => loadDashboard(true)}
            sessionErrorAttempt={sessionRejectedAttempt}
          />,
          root,
        );
      } else {
        render(
          <StatusPage
            mode="error"
            message="Cannot check dashboard access. Reload to retry."
            onRetry={() => loadDashboard()}
          />,
          root,
        );
      }
    } catch {
      render(<p>Cannot check dashboard access. Reload to retry.</p>, root);
    }
  });
  request.addEventListener('error', offline);
  request.addEventListener('timeout', offline);
  request.send();
}
window.addEventListener('everdash-lock', () => {
  render(<p>Unregistering…</p>, root);
  try {
    localStorage.removeItem('everdash:offline-config:v1');
  } catch {
    // Unregister on the server even when browser storage is unavailable.
  }
  const request = new XMLHttpRequest();
  request.open('POST', '/api/access/unregister');
  request.timeout = 10_000;
  request.setRequestHeader('X-EverDash-Request', '1');
  applyTabletSessionHeader(request);
  request.addEventListener('loadend', () => {
    if (request.status >= 200 && request.status < 300) {
      void clearTabletSession().then(
        () => loadDashboard(),
        () => loadDashboard(),
      );
      return;
    }

    loadDashboard();
  });
  request.send();
});
loadDashboard();
