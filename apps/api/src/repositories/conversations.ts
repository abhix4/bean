import { drizzle } from 'drizzle-orm/d1';
import { and, eq, desc, lt, sql, getTableColumns, inArray } from 'drizzle-orm';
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
  const owned = eq(conversations.userId, userId);
  const publicFields = {
    id: conversations.id,
    title: conversations.title,
    createdAt: conversations.createdAt,
    updatedAt: conversations.updatedAt,
  };
  const get = async (id: string) => {
    const [row] = await db
      .select(publicFields)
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
  async function historyPage(id: string, limit: number, page: number) {
    const conversation = await get(id);
    await expire(id);
    const rows = await db
      .select(getTableColumns(messages))
      .from(messages)
      .innerJoin(conversations, eq(conversations.id, messages.conversationId))
      .where(and(owned, eq(messages.conversationId, id)))
      .orderBy(desc(messages.createdAt), desc(messages.id))
      .limit(limit + 1)
      .offset((page - 1) * limit);
    return {
      conversation,
      data: rows.slice(0, limit).reverse().map(decode),
      hasMore: rows.length > limit,
    };
  }
  return {
    get,
    getRequest,
    async list(limit = 50, page = 1) {
      return db
        .select(publicFields)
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
    historyPage,
    async history(id: string, limit = 100, page = 1) {
      return (await historyPage(id, limit, page)).data;
    },
    async remove(id: string) {
      await get(id);
      await expire(id);
      const [deleted] = await db
        .delete(conversations)
        .where(
          and(
            owned,
            eq(conversations.id, id),
            sql`not exists (select 1 from agent_requests where conversation_id = ${id} and user_id = ${userId} and status = 'running')`,
          ),
        )
        .returning({ id: conversations.id });
      if (!deleted)
        throw new AppError(
          409,
          'TURN_RUNNING',
          'Stop the active response before deleting this conversation.',
        );
    },
    async claim(input: { id: string; conversationId: string; text: string }) {
      await get(input.conversationId);
      const now = new Date().toISOString();
      await expire(input.conversationId);
      const existing = await getRequest(input.id);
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
      const request: typeof agentRequests.$inferSelect = {
        ...input,
        userId,
        status: 'running',
        leaseId,
        userMessageId: existing?.userMessageId ?? crypto.randomUUID(),
        assistantMessageId: existing?.assistantMessageId ?? crypto.randomUUID(),
        createdAt: existing?.createdAt ?? now,
        updatedAt: now,
      };
      // Acquire the lease and persist both messages in one D1 transaction.
      // A concurrent or stale attempt cannot touch the winning turn's messages.
      const acquire = existing
        ? binding
            .prepare(
              `UPDATE OR IGNORE agent_requests SET status='running', lease_id=?, updated_at=?
          WHERE id=? AND user_id=? AND conversation_id=? AND lease_id=? AND status=?`,
            )
            .bind(
              leaseId,
              now,
              input.id,
              userId,
              input.conversationId,
              existing.leaseId,
              existing.status,
            )
        : binding
            .prepare(
              `INSERT INTO agent_requests
          (id,user_id,conversation_id,user_message_id,assistant_message_id,text,status,lease_id,created_at,updated_at)
          SELECT ?,user_id,id,?,?,?,'running',?,?,? FROM conversations WHERE id=? AND user_id=?
          ON CONFLICT DO NOTHING`,
            )
            .bind(
              input.id,
              request.userMessageId,
              request.assistantMessageId,
              input.text,
              leaseId,
              now,
              now,
              input.conversationId,
              userId,
            );
      const lease = 'FROM agent_requests WHERE id=? AND user_id=? AND lease_id=?';
      const args = [input.id, userId, leaseId];
      const [claimed] = await binding.batch([
        acquire,
        binding
          .prepare(
            `INSERT INTO messages (id,conversation_id,role,parts,status,request_id,created_at)
          SELECT user_message_id,conversation_id,'user',?,'completed',id,created_at ${lease}
          ON CONFLICT(id) DO NOTHING`,
          )
          .bind(JSON.stringify([{ type: 'text', text: request.text }]), ...args),
        binding
          .prepare(
            `INSERT INTO messages (id,conversation_id,role,parts,status,request_id,created_at)
          SELECT assistant_message_id,conversation_id,'assistant','[]','running',id,? ${lease}
          ON CONFLICT(id) DO UPDATE SET status='running'`,
          )
          .bind(new Date(Date.parse(request.createdAt) + 1).toISOString(), ...args),
        binding
          .prepare(
            `UPDATE conversations SET updated_at=? WHERE id=? AND user_id=? AND EXISTS (SELECT 1 ${lease})`,
          )
          .bind(now, input.conversationId, userId, ...args),
      ]);
      if (!claimed.meta.changes)
        throw new AppError(
          409,
          'TURN_RUNNING',
          'Another response is active, or this request identifier is unavailable.',
        );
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
      // Check status and lease in the writes themselves. Preserve partial
      // snapshots after cancellation, but never reopen completed/failed turns.
      const current = and(
        eq(agentRequests.id, requestId),
        eq(agentRequests.userId, userId),
        eq(agentRequests.leaseId, leaseId),
        inArray(agentRequests.status, ['running', 'interrupted']),
      );
      const assistant = db
        .select({ id: agentRequests.assistantMessageId })
        .from(agentRequests)
        .where(current);
      await db.batch([
        db
          .update(messages)
          .set({
            parts: JSON.stringify(message.parts),
            status: sql`case when status = 'interrupted' then 'interrupted' else ${status} end`,
          })
          .where(eq(messages.id, assistant)),
        db
          .update(agentRequests)
          .set({ status, updatedAt: new Date().toISOString() })
          .where(and(current, eq(agentRequests.status, 'running'))),
      ]);
    },
    async cancel(requestId: string) {
      const request = await getRequest(requestId);
      if (!request) throw notFound();
      if (request.status !== 'running') return;
      const running = and(
        eq(agentRequests.id, requestId),
        eq(agentRequests.userId, userId),
        eq(agentRequests.leaseId, request.leaseId),
        eq(agentRequests.status, 'running'),
      );
      const [, stopped] = await db.batch([
        db
          .update(messages)
          .set({ status: 'interrupted' })
          .where(
            eq(
              messages.id,
              db
                .select({ id: agentRequests.assistantMessageId })
                .from(agentRequests)
                .where(running),
            ),
          ),
        db
          .update(agentRequests)
          .set({ status: 'interrupted', updatedAt: new Date().toISOString() })
          .where(running)
          .returning({ leaseId: agentRequests.leaseId }),
      ]);
      return stopped[0]?.leaseId;
    },
  };
}
export type ConversationRepository = ReturnType<typeof conversationRepository>;
