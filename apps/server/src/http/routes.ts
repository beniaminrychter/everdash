import type { FastifyInstance, FastifyReply } from 'fastify';
import { validateDashboard } from '@everdash/contracts/config/validate';
import {
  DEFAULT_LIGHT_SWATCHES,
  normalizeSavedLightSwatches,
} from '@everdash/contracts/types/lightSwatches';
import type { SavedLightSwatch } from '@everdash/contracts/types/lightSwatches';
import type { ServerDependencies } from '../app';
import { resolveTabletSession, tabletCookie, tabletSameSite } from '../auth/admin-cookies';
import { readHomeAssistantLanguage } from '../home-assistant/language';
import { filterConfiguredStates, validateServiceCommand } from '../home-assistant/policy';
import { expectedOriginFor, requireTabletAccess } from './access-policy';
import { createAppVersionReader } from './app-version';
import { apiError } from './errors';
import { registerManageRoutes } from './manage-routes';
import { requestSignal } from './request-signal';
import { requireMutationOrigin } from './security';
import {
  registerTabletAccessRoutes,
  registerTabletDeviceManagementRoutes,
} from './tablet-access-routes';

function recoveryError(reply: FastifyReply, message: string) {
  reply.code(503).send(apiError('CONFIG_RECOVERY_REQUIRED', message));
}

export function registerApiRoutes(app: FastifyInstance, dependencies: ServerDependencies) {
  const config = dependencies.config;
  const expectedOrigin = expectedOriginFor(dependencies);
  const readAppVersion = createAppVersionReader(
    dependencies.staticDirectory,
    dependencies.appVersion,
  );

  if (dependencies.ingress) {
    if (dependencies.tabletAccess) {
      registerTabletDeviceManagementRoutes(app, dependencies, dependencies.tabletAccess);
    }
    registerManageRoutes(app, dependencies);
    app.setNotFoundHandler((_request, reply) => {
      reply.code(404).send(apiError('NOT_FOUND', 'The requested endpoint was not found.'));
    });
    return;
  }

  if (dependencies.tabletAccess) {
    registerTabletAccessRoutes(app, dependencies, dependencies.tabletAccess, readAppVersion);
  }
  registerManageRoutes(app, dependencies);

  // Tablet dashboard routes.
  let memorySwatches: SavedLightSwatch[] = DEFAULT_LIGHT_SWATCHES.map((item) => ({ ...item }));

  app.get('/api/light-swatches', async (request, reply) => {
    if (!requireTabletAccess(request, reply, dependencies)) {
      return;
    }

    const swatches = dependencies.lightSwatches
      ? dependencies.lightSwatches.read()
      : memorySwatches.map((item) => ({ ...item }));

    return { swatches };
  });

  app.put('/api/light-swatches', async (request, reply) => {
    if (!requireTabletAccess(request, reply, dependencies)) {
      return;
    }

    if (!(await requireMutationOrigin(request, reply, expectedOrigin))) {
      return;
    }

    const body = request.body;
    const raw =
      typeof body === 'object' && body !== null && 'swatches' in body
        ? (body as { swatches: unknown }).swatches
        : null;
    const normalized = normalizeSavedLightSwatches(raw);

    if (normalized === null) {
      reply
        .code(400)
        .send(apiError('INVALID_LIGHT_SWATCHES', 'Light swatches payload is invalid.'));
      return;
    }

    const saved = dependencies.lightSwatches
      ? await dependencies.lightSwatches.save(normalized)
      : (memorySwatches = normalized.map((item) => ({ ...item })));

    return { swatches: saved };
  });

  app.get('/api/bootstrap', async (request, reply) => {
    if (!requireTabletAccess(request, reply, dependencies)) {
      return;
    }
    if (dependencies.tabletAccess) {
      const resolved = resolveTabletSession(request.headers, (session) =>
        dependencies.tabletAccess!.authorized(session),
      );
      if (resolved) {
        dependencies.tabletAccess.touchSession(resolved.session, request.ip);
        if (!resolved.fromCookie) {
          const sameSite = tabletSameSite(request.headers['user-agent']);
          reply.header(
            'Set-Cookie',
            tabletCookie(resolved.session, request.protocol === 'https', sameSite),
          );
        }
      }
    }
    const snapshot = config.read();
    if (!snapshot) {
      recoveryError(reply, config.diagnostic?.message ?? 'Dashboard configuration needs recovery.');
      return;
    }
    const language = await readHomeAssistantLanguage(
      dependencies.homeAssistant,
      requestSignal(request, reply),
    );
    const appVersion = readAppVersion();
    return {
      mode: 'direct',
      configured: config.isConfigured,
      revision: snapshot.revision,
      config: snapshot.config,
      ...(language ? { language } : {}),
      ...(appVersion ? { appVersion } : {}),
    };
  });

  app.get('/api/ha/states', async (request, reply) => {
    if (!requireTabletAccess(request, reply, dependencies)) {
      return;
    }
    const snapshot = config.read();
    if (!snapshot) {
      recoveryError(reply, config.diagnostic?.message ?? 'Dashboard configuration needs recovery.');
      return;
    }
    const parsed = validateDashboard(snapshot.config);
    if (!parsed.ok) {
      recoveryError(reply, 'Dashboard configuration needs recovery.');
      return;
    }
    return filterConfiguredStates(
      await dependencies.homeAssistant.getStates(requestSignal(request, reply)),
      parsed.config,
    );
  });

  app.get<{ Params: { entityId: string } }>('/api/ha/states/:entityId', async (request, reply) => {
    if (!requireTabletAccess(request, reply, dependencies)) {
      return;
    }
    if (!/^[a-z_]+\.[a-z0-9_]+$/.test(request.params.entityId)) {
      reply.code(400).send(apiError('INVALID_ENTITY_ID', 'Entity ID is invalid.'));
      return;
    }
    const snapshot = config.read();
    if (!snapshot) {
      recoveryError(reply, 'Dashboard configuration needs recovery.');
      return;
    }
    const parsed = validateDashboard(snapshot.config);
    if (
      !parsed.ok ||
      !filterConfiguredStates([{ entity_id: request.params.entityId }], parsed.config).length
    ) {
      reply
        .code(404)
        .send(apiError('ENTITY_NOT_CONFIGURED', 'Entity is not configured in this dashboard.'));
      return;
    }
    return dependencies.homeAssistant.getState(
      request.params.entityId,
      requestSignal(request, reply),
    );
  });

  app.post<{ Params: { domain: string; service: string } }>(
    '/api/ha/services/:domain/:service',
    async (request, reply) => {
      if (!requireTabletAccess(request, reply, dependencies)) {
        return;
      }
      if (!(await requireMutationOrigin(request, reply, expectedOrigin))) {
        return;
      }
      const snapshot = config.read();
      if (!snapshot) {
        recoveryError(reply, 'Dashboard configuration needs recovery.');
        return;
      }
      const parsed = validateDashboard(snapshot.config);
      if (!parsed.ok) {
        recoveryError(reply, 'Dashboard configuration needs recovery.');
        return;
      }
      const data = validateServiceCommand(
        request.params.domain,
        request.params.service,
        request.body,
        parsed.config,
      );
      return dependencies.homeAssistant.callService(
        request.params.domain,
        request.params.service,
        data,
        requestSignal(request, reply),
      );
    },
  );

  app.setNotFoundHandler((_request, reply) => {
    reply.code(404).send(apiError('NOT_FOUND', 'The requested endpoint was not found.'));
  });
}
