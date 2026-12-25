import { createMedicalRoutes } from '../src/routes/medical';
import { inspectDocument } from '../src/services/documents/processor';
import { syntheticPrescription } from './medical-fixture';
// Synthetic browser fixture only. This entry point is never used by the production Worker.
import { Hono } from 'hono';
import { MockLanguageModelV2 } from 'ai/test';
import { simulateReadableStream } from 'ai';
import { createAgentRoutes, type AgentEnv } from '../src/routes/agent';
import { healthRoutes } from '../src/routes/health';
import { repository } from '../src/repositories/health';
import { createReportRoutes, type ReportsEnv } from '../src/routes/reports';
import { standardExtraction, standardItem } from './report-output-fixture';
import { handleError } from '../src/utils/http';
const model = new MockLanguageModelV2({
  doGenerate: async ({ prompt }) => {
    const user = prompt.find((message) => message.role === 'user');
    const part = user?.content.find((part) => part.type === 'text');
    const { sources } = JSON.parse(part && 'text' in part ? part.text : '{}') as {
      sources: string[];
    };
    return {
      warnings: [],
      content: [
        {
          type: 'text',
          text: JSON.stringify({
            entries: sources.flatMap((text, sourceIndex) =>
              /^(?:I drank|Log) 250 ml of water$/i.test(text)
                ? [
                    {
                      sourceIndex,
                      intent: 'record',
                      owner: 'self',
                      fluidType: 'water',
                      amountText: '250 ml',
                      timeAmbiguous: false,
                    },
                  ]
                : [],
            ),
          }),
        },
      ],
      finishReason: 'stop',
      usage: { inputTokens: 10, outputTokens: 10, totalTokens: 20 },
    };
  },
  doStream: async (options) => {
    type Chunk =
      Awaited<
        ReturnType<MockLanguageModelV2['doStream']>
      >['stream'] extends ReadableStream<infer T>
        ? T
        : never;
    const last = options.prompt.at(-1);
    const text = JSON.stringify(
      [...options.prompt].reverse().find((p) => p.role === 'user'),
    );
    const chunks: Chunk[] = [{ type: 'stream-start', warnings: [] }];
    if (text.includes('Show streaming example')) {
      chunks.push(
        { type: 'text-start', id: 'answer' },
        {
          type: 'text-delta',
          id: 'answer',
          delta:
            'This reply arrives a little at a time, so you can start reading while Bean is still writing. The remaining words continue streaming into the same message without waiting for the entire answer to finish.',
        },
        { type: 'text-end', id: 'answer' },
        {
          type: 'finish',
          finishReason: 'stop',
          usage: { inputTokens: 10, outputTokens: 40, totalTokens: 50 },
        },
      );
    } else if (last?.role === 'tool')
      chunks.push(
        { type: 'text-start', id: 'answer' },
        {
          type: 'text-delta',
          id: 'answer',
          delta: /add.{0,30}(?:medicine|medication)/i.test(text)
            ? 'Review the medicine card and confirm the details. Nothing has been saved yet.'
            : 'Your recorded details are shown above.',
        },
        { type: 'text-end', id: 'answer' },
        {
          type: 'finish',
          finishReason: 'stop',
          usage: { inputTokens: 10, outputTokens: 10, totalTokens: 20 },
        },
      );
    else {
      const prepareMedicine = /add.{0,30}(?:medicine|medication)/i.test(text);
      const medications = !prepareMedicine && /medication/i.test(text);
      const log = !medications && /drank|log 250/i.test(text);
      chunks.push(
        {
          type: 'tool-call',
          toolName: prepareMedicine
            ? 'prepareMedicationEntry'
            : medications
              ? 'getCurrentMedications'
              : log
                ? 'logFluidIntake'
                : 'getFluidIntakeTotal',
          toolCallId: crypto.randomUUID(),
          input: JSON.stringify(
            prepareMedicine
              ? { sourceIndex: 0, medicationName: 'Cardace' }
              : medications
                ? { page: 1, limit: 20 }
                : log
                  ? { sourceIndex: 0, amountMl: 250, fluidType: 'Water' }
                  : {},
          ),
        },
        {
          type: 'finish',
          finishReason: 'tool-calls',
          usage: { inputTokens: 10, outputTokens: 10, totalTokens: 20 },
        },
      );
    }
    return {
      stream: simulateReadableStream({
        chunks,
        initialDelayInMs: null,
        chunkDelayInMs: 40,
      }),
    };
  },
});
const app = new Hono<AgentEnv & ReportsEnv>();
app.use('*', async (c, next) => {
  const syntheticUser =
    'synthetic-browser-' + (c.req.header('X-Synthetic-User') || 'default');
  c.set('userId', syntheticUser);
  await repository(c.env.DB, syntheticUser).ensureProfile(
    'Synthetic Browser',
    'Asia/Kolkata',
  );
  await next();
});
app.onError(handleError);
app.route(
  '/api',
  createReportRoutes(async () => ({
    ...standardExtraction([{ ...standardItem, testId: 'renal', specimenType: null }]),
    tests: [
      {
        id: 'renal',
        name: 'Kidney function',
        specimenType: 'serum',
        measurementDate: '2026-12-18',
        sourcePage: 1,
        sourceExcerpt: 'Kidney function: specimen serum; collected 2026-12-18',
      },
    ],
  })),
);
app.route(
  '/api',
  createMedicalRoutes({
    inspect: inspectDocument,
    classify: async (input) => ({
      documentType: 'prescription',
      additionalTypes: input.pageCount > 1 ? ['laboratory_report'] : [],
      pages: [
        { type: 'prescription', from: 1, to: 1, evidence: 'Synthetic prescription' },
      ],
      evidence: 'Prescription',
      warnings: [],
      requiresClarification: false,
    }),
    prescription: async () => structuredClone(syntheticPrescription),
    laboratory: async () => standardExtraction(),
  }),
);
app.route('/api', healthRoutes);
app.route('/api', createAgentRoutes({ getModel: () => model }));
export default app;
