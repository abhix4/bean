import { AppError } from '../../utils/errors';
import { RetryableExtractionFailure } from '../reports/extraction-failure';
import { reportService } from '../reports/report.service';
import type { ReportEnvironment } from '../reports/storage.service';
import type { ReportExtractor } from '../../ai/report-extraction/extractor';
import { documentService } from './document.service';
import { documentJobSchema } from './jobs';
import type { DocumentProcessor } from './processor';
export type DocumentQueueMessage = {
  body: unknown;
  attempts: number;
  ack(): void;
  retry(options?: { delaySeconds?: number }): void;
};
export type DocumentJobDependencies = {
  reportExtractor?: ReportExtractor;
  processor?: DocumentProcessor;
};
function retryDelay(attempts: number) {
  return Math.min(60, 5 * 2 ** Math.max(0, attempts - 1));
}
export async function consumeDocumentJobs(
  messages: DocumentQueueMessage[],
  env: ReportEnvironment,
  dependencies: DocumentJobDependencies = {},
) {
  await Promise.all(
    messages.map(async (message) => {
      const parsed = documentJobSchema.safeParse(message.body);
      if (!parsed.success) {
        console.error(
          JSON.stringify({ event: 'document_job_rejected', reason: 'invalid_payload' }),
        );
        message.ack();
        return;
      }
      const job = parsed.data;
      try {
        if (job.kind === 'report_extraction') {
          await reportService(env, job.userId, dependencies.reportExtractor).runQueued(
            job.reportId,
            job.token,
            message.attempts,
          );
        } else {
          await documentService(env, job.userId, dependencies.processor).runQueued(
            job.documentId,
            job.kind === 'document_classification' ? 'classification' : 'prescription',
            job.token,
            message.attempts,
            job.previousReportStatus,
          );
        }
        message.ack();
      } catch (error) {
        if (error instanceof RetryableExtractionFailure) {
          message.retry({ delaySeconds: retryDelay(message.attempts) });
          return;
        }
        if (error instanceof AppError) {
          message.ack();
          return;
        }
        console.error(
          JSON.stringify({
            event: 'document_job_failed',
            kind: job.kind,
            attempt: message.attempts,
          }),
        );
        // The failure itself could not be recorded. Let the queue's delivery
        // limit and dead-letter policy handle it instead of losing the job.
        message.retry({ delaySeconds: retryDelay(message.attempts) });
      }
    }),
  );
}
