import { drizzle } from 'drizzle-orm/d1';
import { and, eq, desc, lt, ne, sql } from 'drizzle-orm';
import type { UIMessage } from 'ai';
import { agentRequests, conversations, messages } from '../db/schema';
import { AppError, notFound } from '../utils/errors';
import type {
  AgentDataParts,
  AgentMetadata,
  AgentStatus,
} from '../../../../packages/shared/src/agent';
export type AgentMessage = UIMessage<AgentMetadata, AgentDataParts>;
function decode(row: typeof messages.$inferSelect): AgentMessage {
  let parts: AgentMessage['parts'];
  try {
    if (!row.requestId)
      return {
        id: row.id,
        role: row.role as AgentMessage['role'],
        parts: [{ type: 'text', text: row.parts }],
      };
    const parsed: unknown = JSON.parse(row.parts);
    parts = Array.isArray(parsed)
      ? (parsed as AgentMessage['parts'])
      : [{ type: 'text', text: row.parts }];
  } catch {
    parts = [{ type: 'text', text: row.parts }];
  }
  return {
    id: row.id,
    role: row.role as AgentMessage['role'],
    parts,
    metadata: row.requestId
      ? { requestId: row.requestId, status: row.status as AgentStatus }
      : undefined,
  };
}
export function conversationRepository(binding: D1Database, userId: string) {
  const db = drizzle(binding);
  const owned = and(eq(conversations.userId, userId));
  const get = async (id: string) => {
    const [row] = await db
      .select()
      .from(conversations)
      .where(and(owned, eq(conversations.id, id)));
    if (!row) throw notFound();
    return row;
  };
  const getRequest = async (id: string) => {
    const [row] = await db
      .select()
      .from(agentRequests)
      .where(and(eq(agentRequests.id, id), eq(agentRequests.userId, userId)));
    return row;
  };
  const expire = async (conversationId: string) => {
    const stale = new Date(Date.now() - 120000).toISOString();
    await db.batch([
      db
        .update(messages)
        .set({ status: 'interrupted' })
        .where(
          and(
            eq(messages.conversationId, conversationId),
            eq(messages.status, 'running'),
            sql`exists (select 1 from agent_requests where agent_requests.id = messages.request_id and agent_requests.user_id = ${userId} and agent_requests.status = 'running' and agent_requests.updated_at < ${stale})`,
          ),
        ),
      db
        .update(agentRequests)
        .set({ status: 'interrupted' })
        .where(
          and(
            eq(agentRequests.userId, userId),
            eq(agentRequests.conversationId, conversationId),
            eq(agentRequests.status, 'running'),
            lt(agentRequests.updatedAt, stale),
          ),
        ),
    ]);
  };
  return {
    get,
    getRequest,
    async list(limit = 50, page = 1) {
      return db
        .select()
        .from(conversations)
        .where(owned)
        .orderBy(desc(conversations.updatedAt), desc(conversations.id))
        .limit(limit)
        .offset((page - 1) * limit);
    },
    async create(id: string, title: string) {
      await db
        .insert(conversations)
        .values({
          id,
          userId,
          title,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        })
        .onConflictDoNothing();
      return get(id);
    },
    async history(id: string, limit = 100, page = 1) {
      await get(id);
      await expire(id);
      const rows = await db
        .select()
        .from(messages)
        .where(eq(messages.conversationId, id))
        .orderBy(desc(messages.createdAt), desc(messages.id))
        .limit(limit)
        .offset((page - 1) * limit);
      return rows.reverse().map(decode);
    },
    async remove(id: string) {
      await get(id);
      await expire(id);
      const active = await db
        .select({ id: agentRequests.id })
        .from(agentRequests)
        .where(
          and(
            eq(agentRequests.conversationId, id),
            eq(agentRequests.userId, userId),
            eq(agentRequests.status, 'running'),
          ),
        )
        .limit(1);
      if (active.length)
        throw new AppError(
          409,
          'TURN_RUNNING',
          'Stop the active response before deleting this conversation.',
        );
      await db.delete(conversations).where(and(owned, eq(conversations.id, id)));
    },
    async claim(input: { id: string; conversationId: string; text: string }) {
      await get(input.conversationId);
      const now = new Date().toISOString();
      await expire(input.conversationId);
      let existing = await getRequest(input.id);
      if (
        existing &&
        (existing.text !== input.text || existing.conversationId !== input.conversationId)
      )
        throw new AppError(
          409,
          'REQUEST_CONFLICT',
          'That request identifier was already used for a different message.',
        );
      if (existing?.status === 'completed') return { request: existing, replay: true };
      if (existing?.status === 'running')
        throw new AppError(
          409,
          'TURN_RUNNING',
          'This response is already running. Wait or stop it before retrying.',
        );
      const leaseId = crypto.randomUUID();
      try {
        if (existing) {
          const [claimed] = await db
            .update(agentRequests)
            .set({ status: 'running', leaseId, updatedAt: now })
            .where(
              and(
                eq(agentRequests.id, input.id),
                eq(agentRequests.userId, userId),
                ne(agentRequests.status, 'running'),
                eq(agentRequests.leaseId, existing.leaseId),
                eq(agentRequests.status, existing.status),
              ),
            )
            .returning();
          if (!claimed)
            throw new AppError(409, 'TURN_RUNNING', 'A response is already running.');
          existing = claimed;
        } else {
          const [created] = await db
            .insert(agentRequests)
            .values({
              id: input.id,
              userId,
              conversationId: input.conversationId,
              text: input.text,
              status: 'running',
              leaseId,
              userMessageId: crypto.randomUUID(),
              assistantMessageId: crypto.randomUUID(),
              createdAt: now,
              updatedAt: now,
            })
            .returning();
          existing = created;
        }
      } catch (error) {
        if (error instanceof AppError) throw error;
        throw new AppError(
          409,
          'TURN_RUNNING',
          'Another response is active, or this request identifier is unavailable.',
        );
      }
      const request = existing;
      await db.batch([
        db
          .insert(messages)
          .values({
            id: request.userMessageId,
            conversationId: request.conversationId,
            role: 'user',
            parts: JSON.stringify([{ type: 'text', text: request.text }]),
            status: 'completed',
            requestId: request.id,
            createdAt: request.createdAt,
          })
          .onConflictDoNothing(),
        db
          .insert(messages)
          .values({
            id: request.assistantMessageId,
            conversationId: request.conversationId,
            role: 'assistant',
            parts: '[]',
            status: 'running',
            requestId: request.id,
            createdAt: new Date(Date.parse(request.createdAt) + 1).toISOString(),
          })
          .onConflictDoUpdate({ target: messages.id, set: { status: 'running' } }),
        db
          .update(conversations)
          .set({ updatedAt: now })
          .where(and(owned, eq(conversations.id, request.conversationId))),
      ]);
      return { request, replay: false };
    },
    async assistant(requestId: string) {
      const req = await getRequest(requestId);
      if (!req) throw notFound();
      await get(req.conversationId);
      const [row] = await db
        .select()
        .from(messages)
        .where(
          and(
            eq(messages.id, req.assistantMessageId),
            eq(messages.conversationId, req.conversationId),
          ),
        );
      return row ? decode(row) : undefined;
    },
    async active(requestId: string, leaseId: string) {
      const request = await getRequest(requestId);
      if (!request || request.leaseId !== leaseId || request.status !== 'running')
        throw new AppError(409, 'TURN_STOPPED', 'This response has stopped.');
      return request;
    },
    async save(
      requestId: string,
      leaseId: string,
      message: AgentMessage,
      status: AgentStatus,
    ) {
      const request = await getRequest(requestId);
      if (!request || request.leaseId !== leaseId) return;
      // A cancellation is final for this lease; keep snapshots, never mark it complete.
      const finalStatus = request.status === 'interrupted' ? 'interrupted' : status;
      const currentLease = sql`exists (select 1 from agent_requests where id = ${requestId} and user_id = ${userId} and lease_id = ${leaseId})`;
      const savedStatus = sql`case when (select status from agent_requests where id = ${requestId} and user_id = ${userId}) = 'interrupted' then 'interrupted' else ${finalStatus} end`;
      await db.batch([
        db
          .update(messages)
          .set({ parts: JSON.stringify(message.parts), status: savedStatus })
          .where(
            and(
              eq(messages.id, request.assistantMessageId),
              eq(messages.conversationId, request.conversationId),
              currentLease,
            ),
          ),
        db
          .update(agentRequests)
          .set({ status: savedStatus, updatedAt: new Date().toISOString() })
          .where(
            and(
              eq(agentRequests.id, requestId),
              eq(agentRequests.userId, userId),
              eq(agentRequests.leaseId, leaseId),
            ),
          ),
      ]);
    },
    async cancel(requestId: string) {
      const request = await getRequest(requestId);
      if (!request) throw notFound();
      if (request.status === 'running')
        await db.batch([
          db
            .update(agentRequests)
            .set({ status: 'interrupted', updatedAt: new Date().toISOString() })
            .where(
              and(eq(agentRequests.id, requestId), eq(agentRequests.userId, userId)),
            ),
          db
            .update(messages)
            .set({ status: 'interrupted' })
            .where(
              and(
                eq(messages.id, request.assistantMessageId),
                eq(messages.conversationId, request.conversationId),
              ),
            ),
        ]);
    },
    async count(id: string) {
      await get(id);
      const [r] = await db
        .select({ n: sql<number>`count(*)` })
        .from(messages)
        .where(eq(messages.conversationId, id));
      return r.n;
    },
  };
}
export type ConversationRepository = ReturnType<typeof conversationRepository>;
