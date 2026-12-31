import { createMedicalRoutes } from './routes/medical';
import { createReportRoutes } from './routes/reports';
import { createAgentRoutes } from './routes/agent';
import { Hono } from 'hono';
import { healthRoutes } from './routes/health';
import { handleError } from './utils/http';
import { consumeDocumentJobs } from './services/documents/queue';
import { createKnowledgeRoutes } from './routes/knowledge';
import { limitRequestBody } from './middleware/request-size';
import { authenticateRequest } from './middleware/authenticate-request';
import type { WorkerEnv } from './environment';

const app = new Hono<WorkerEnv>();
app.use('/api/*', async (c, next) => {
  await next();
  c.header('Cache-Control', 'private, no-store, no-transform');
  c.header('X-Content-Type-Options', 'nosniff');
});
app.use('/api/*', limitRequestBody);
app.use('/api/*', authenticateRequest);
app.onError(handleError);
app.notFound((c) =>
  c.json({ error: { code: 'NOT_FOUND', message: 'Endpoint not found' } }, 404),
);
app.route('/api', createReportRoutes());
app.route('/api', createMedicalRoutes());
app.route('/api', healthRoutes);
app.route('/api', createAgentRoutes());
app.route('/api', createKnowledgeRoutes());
export default Object.assign(app, {
  async queue(batch: MessageBatch<unknown>, env: WorkerEnv['Bindings']) {
    await consumeDocumentJobs([...batch.messages], env);
  },
});
