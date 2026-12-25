import {
  knowledgeAdapters,
  type KnowledgeEnvironment,
} from '../services/knowledge/adapters';
import { knowledgeService } from '../services/knowledge/service';
import type { AgentKnowledge } from '../agent/knowledge-tools';
import { Hono } from 'hono';
import { z } from 'zod';
import type { LanguageModel } from 'ai';
import { conversationRepository } from '../repositories/conversations';
import { chatRequestSchema } from '../../../../packages/shared/src/agent';
import {
  configuredModel,
  hasModelCredentials,
  type ModelConfig,
} from '../agent/provider';
import { runAgent, replayMessage, stopAgent } from '../agent/agent';
import { safetyResponse } from '../agent/prompt';
import { notFound } from '../utils/errors';
export type AgentEnv = {
  Bindings: ModelConfig &
    KnowledgeEnvironment & {
      AGENT_MEDICAL_ENABLED?: string;
      AGENT_MEDICAL_PILOT_UIDS?: string;
      DB: D1Database;
      AGENT_HISTORY_MESSAGES?: string;
      AGENT_CONTEXT_CHARS?: string;
      AGENT_TIMEOUT_MS?: string;
    };
  Variables: { userId: string };
};
const id = z.string().uuid();
const paging = z
  .object({
    page: z.coerce.number().int().positive().default(1),
    limit: z.coerce.number().int().min(1).max(100).default(50),
  })
  .strict();
const configNumber = (
  value: string | undefined,
  fallback: number,
  min: number,
  max: number,
) => {
  const n = Number(value);
  return value && Number.isFinite(n)
    ? Math.max(min, Math.min(max, Math.floor(n)))
    : fallback;
};
export function createAgentRoutes(
  options: { getModel?: (env: ModelConfig) => LanguageModel } = {},
) {
  const routes = new Hono<AgentEnv>();
  routes.use('*', async (c, next) => {
    c.header('Cache-Control', 'no-store');
    await next();
  });
  const repo = (c: { env: { DB: D1Database }; get: (key: 'userId') => string }) =>
    conversationRepository(c.env.DB, c.get('userId'));
  routes.post('/conversations', async (c) => {
    const v = z
      .object({
        id: id.optional(),
        title: z.string().trim().min(1).max(80).default('New conversation'),
      })
      .strict()
      .parse(await c.req.json());
    return c.json(
      { data: await repo(c).create(v.id ?? crypto.randomUUID(), v.title) },
      201,
    );
  });
  routes.get('/conversations', async (c) => {
    const q = paging.parse(c.req.query());
    return c.json({ data: await repo(c).list(q.limit, q.page) });
  });
  routes.get('/conversations/:id', async (c) => {
    const r = repo(c);
    const conversationId = id.parse(c.req.param('id'));
    const q = paging.parse(c.req.query());
    const conversation = await r.get(conversationId);
    const data = await r.history(conversationId, q.limit, q.page);
    return c.json({
      data,
      meta: {
        conversation,
        status: 'stored',
        page: q.page,
        limit: q.limit,
        hasMore: (await r.count(conversationId)) > q.page * q.limit,
      },
    });
  });
  routes.delete('/conversations/:id', async (c) => {
    await repo(c).remove(id.parse(c.req.param('id')));
    return c.json({ data: { deleted: true } });
  });
  routes.post('/chat/:id/stop', async (c) => {
    const requestId = id.parse(c.req.param('id'));
    await repo(c).cancel(requestId);
    stopAgent(c.get('userId'), requestId);
    return c.json({ data: { stopped: true } });
  });
  routes.post('/chat', async (c) => {
    const input = chatRequestSchema.parse(await c.req.json());
    const store = repo(c);
    await store.create(
      input.conversationId,
      input.text.replace(/\s+/g, ' ').slice(0, 72),
    );
    // Configuration is checked before accepting a turn; ownership is checked first.
    const existing = await store.getRequest(input.requestId);
    if (
      existing?.conversationId !== undefined &&
      existing.conversationId !== input.conversationId
    )
      throw notFound();
    if (
      !options.getModel &&
      !hasModelCredentials(c.env) &&
      !safetyResponse(input.text) &&
      existing?.status !== 'completed'
    )
      return c.json(
        {
          error: {
            code: 'MODEL_NOT_CONFIGURED',
            message:
              'Add GOOGLE_GENERATIVE_AI_API_KEY to the server environment to enable the companion.',
          },
        },
        503,
      );
    const { request, replay } = await store.claim({
      id: input.requestId,
      conversationId: input.conversationId,
      text: input.text,
    });
    if (replay) {
      const message = await store.assistant(request.id);
      if (!message) throw notFound();
      return replayMessage(message);
    }
    try {
      const medicalPilot =
        c.env.AGENT_MEDICAL_ENABLED === 'true' &&
        (c.env.AGENT_MEDICAL_PILOT_UIDS ?? '')
          .split(',')
          .map((id) => id.trim())
          .includes(c.get('userId'));
      let knowledge: AgentKnowledge | undefined;
      // The agent receives only read capabilities; no admin service or credentials.
      if (medicalPilot && c.env.KNOWLEDGE_LOCAL_MODE === 'true') {
        try {
          const deps = knowledgeAdapters(c.env, {
            signal: c.req.raw.signal,
            timeoutMs: 8000,
          });
          const service = knowledgeService(deps);
          knowledge = {
            search: service.searchReport,
            eligible: async (source) =>
              Boolean(
                await deps.db
                  .prepare(
                    "SELECT c.id FROM knowledge_chunks c JOIN knowledge_document_versions v ON v.id=c.document_version_id WHERE c.id=? AND c.document_version_id=? AND v.document_id=? AND v.version=? AND c.status='active' AND v.state='ready' AND EXISTS(SELECT 1 FROM knowledge_reviews r WHERE r.document_version_id=v.id AND r.decision='approved' AND r.extraction_hash=v.extraction_hash)",
                  )
                  .bind(
                    source.chunkId,
                    source.documentVersionId,
                    source.documentId,
                    source.version,
                  )
                  .first(),
              ),
          };
        } catch {
          /* Missing local bindings yield explicit unavailable evidence. */
        }
      }
      const started = await runAgent({
        medicalPilot,
        knowledge,
        db: c.env.DB,
        userId: c.get('userId'),
        store,
        request,
        model: safetyResponse(input.text)
          ? undefined
          : (options.getModel ?? configuredModel)(c.env),
        signal: c.req.raw.signal,
        historyLimit: configNumber(c.env.AGENT_HISTORY_MESSAGES, 20, 2, 40),
        contextChars: configNumber(c.env.AGENT_CONTEXT_CHARS, 24000, 4000, 48000),
        timeoutMs: configNumber(c.env.AGENT_TIMEOUT_MS, 60000, 1000, 90000),
      });
      const safeDone = started.done.catch(() => {
        /* No medical data or provider details are logged. A stale lease is recovered on retry. */
      });
      try {
        c.executionCtx.waitUntil(safeDone);
      } catch {
        void safeDone;
      }
      return started.response;
    } catch {
      stopAgent(c.get('userId'), request.id);
      await store.save(
        request.id,
        request.leaseId,
        { id: request.assistantMessageId, role: 'assistant', parts: [] },
        'failed',
      );
      return c.json(
        {
          error: {
            code: 'AGENT_UNAVAILABLE',
            message: 'The companion could not start. You can safely retry this turn.',
          },
        },
        503,
      );
    }
  });
  return routes;
}
