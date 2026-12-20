import { z } from 'zod';
import { APICallError, NoObjectGeneratedError } from 'ai';
import { medicalRepository, type SqlRow } from '../../repositories/medical.repository';
import { reportsRepository } from '../../repositories/reports.repository';
import { reportService } from '../reports/report.service';
import {
  reportConfig,
  validateReportFile,
  type ReportEnvironment,
} from '../reports/storage.service';
import {
  createDocumentProcessor,
  CLASSIFICATION_VERSION,
  PRESCRIPTION_VERSION,
  type DocumentProcessor,
} from './processor';
import {
  classificationSchema,
  prescriptionExtractionSchema,
  type MedicalDocument,
  type DocumentType,
} from '../../../../../packages/shared/src/medical';
import { validateClassification } from './validation';
import { AppError } from '../../utils/errors';
export function documentDto(row: SqlRow): MedicalDocument {
  return {
    id: String(row.id),
    documentType: row.document_type as DocumentType,
    typeConfirmed: !!row.type_confirmed,
    classification: row.classification_json
      ? classificationSchema.parse(JSON.parse(String(row.classification_json)))
      : null,
    revision: Number(row.revision),
    state: String(row.state),
    errorCode: (row.report_error_code ?? row.error_code) as string | null,
    prescriptionId: (row.prescription_id as string | null) ?? null,
    originalFilename: String(row.original_filename),
    mimeType: String(row.mime_type),
    pageCount: Number(row.page_count),
    createdAt: String(row.created_at),
    reportStatus: String(row.report_status),
    dataClass: row.data_class as 'synthetic' | 'real',
  };
}
export function documentService(
  env: ReportEnvironment,
  userId: string,
  override?: DocumentProcessor,
) {
  const repo = medicalRepository(env.DB, userId),
    reports = reportsRepository(env.DB, userId),
    storage = reportService(env, userId, override?.laboratory),
    config = reportConfig(env);
  const processor = override ?? createDocumentProcessor(env);
  async function process(
    id: string,
    kind: 'classification' | 'prescription',
    consent: boolean,
    password?: string,
    signal?: AbortSignal,
  ) {
    if (consent !== true)
      throw new AppError(
        400,
        'CONSENT_REQUIRED',
        'Consent is required before sending a medical document to Gemini.',
      );
    const doc = await repo.document(id),
      report = await reports.get(id);
    await repo.assertActive();
    if (report.dataClass !== 'synthetic' && !config.realDataEnabled)
      throw new AppError(
        403,
        'SYNTHETIC_ONLY',
        'This prototype accepts synthetic documents only.',
      );
    if (!override && !env.GOOGLE_GENERATIVE_AI_API_KEY)
      throw new AppError(
        503,
        'MODEL_NOT_CONFIGURED',
        'Configure the server-side model before extracting documents.',
      );
    if (
      kind === 'prescription' &&
      (doc.document_type !== 'prescription' ||
        (!doc.type_confirmed &&
          (!doc.classification_json ||
            classificationSchema.parse(JSON.parse(String(doc.classification_json)))
              .requiresClarification)))
    )
      throw new AppError(
        422,
        'DOCUMENT_TYPE_REQUIRED',
        'Select or confirm Prescription as the document type before extracting.',
      );
    const confirmed = await repo.one(
      "SELECT id FROM prescriptions WHERE document_id=? AND user_id=? AND state='confirmed'",
      [id, userId],
    );
    if (confirmed && kind === 'prescription')
      throw new AppError(
        409,
        'PRESCRIPTION_LOCKED',
        'This document already has a confirmed prescription. Upload a new prescription to preserve its history.',
      );
    const token = crypto.randomUUID(),
      version = kind === 'classification' ? CLASSIFICATION_VERSION : PRESCRIPTION_VERSION;
    await reports.claimExtraction(
      id,
      token,
      config.timeoutMs,
      config.model,
      version,
      config.extractionsPerMinute,
      kind,
    );
    const abort = AbortSignal.any([
      AbortSignal.timeout(config.timeoutMs),
      ...(signal ? [signal] : []),
    ]);
    try {
      const { object } = await storage.file(id);
      const bytes = new Uint8Array(await object.arrayBuffer());
      const checked = await validateReportFile(bytes, report.mimeType, env, {
        password,
        prepareForExtraction: true,
      });
      if (checked.fileHash !== report.fileHash)
        throw new AppError(
          422,
          'FILE_CHANGED',
          'The stored file differs from the upload.',
        );
      const input = {
        bytes: checked.processingBytes ?? bytes,
        mimeType: report.mimeType,
        pageCount: report.pageCount,
        signal: abort,
      };
      const job = (async () => {
        const inspection = await processor.inspect(input);
        const result =
          kind === 'classification'
            ? validateClassification(
                classificationSchema.parse(await processor.classify(input, inspection)),
                report.pageCount,
              )
            : prescriptionExtractionSchema.parse(
                await processor.prescription(input, inspection),
              );
        return { inspection, result };
      })();
      let listener: (() => void) | undefined;
      const interrupted = new Promise<never>((_, reject) => {
        listener = () => reject(new Error('ABORTED'));
        if (abort.aborted) listener();
        else abort.addEventListener('abort', listener, { once: true });
      });
      let output: Awaited<typeof job>;
      try {
        output = await Promise.race([job, interrupted]);
      } finally {
        if (listener) abort.removeEventListener('abort', listener);
      }
      if (abort.aborted) throw new Error('ABORTED');
      const { inspection, result } = output,
        extractionId = crypto.randomUUID(),
        now = new Date().toISOString();
      const guard =
        "EXISTS (SELECT 1 FROM medical_reports WHERE id=? AND user_id=? AND processing_token=? AND storage_state='stored') AND EXISTS (SELECT 1 FROM users WHERE id=? AND deletion_requested_at IS NULL)";
      const guardValues = [id, userId, token, userId];
      const statements = [
        repo.statement(
          `INSERT INTO document_extractions (id,user_id,document_id,kind,version,original_json,inspection_json,created_at) SELECT ?,?,?,?,?,?,?,? WHERE ${guard}`,
          [
            extractionId,
            userId,
            id,
            kind,
            version,
            JSON.stringify(result),
            JSON.stringify({
              strategy: inspection.strategy,
              warnings: inspection.warnings,
              pages: inspection.pages.map((p) => ({
                page: p.page,
                reliable: p.reliable,
                textLength: p.text.length,
              })),
            }),
            now,
            ...guardValues,
          ],
        ),
      ];
      if (kind === 'prescription') {
        const rx = prescriptionExtractionSchema.parse(result);
        statements.push(
          repo.statement(
            `INSERT INTO prescriptions (id,user_id,document_id,original_json,version,created_at,updated_at) SELECT ?,?,?,?,?,?,? WHERE ${guard}`,
            [
              extractionId,
              userId,
              id,
              JSON.stringify(rx),
              version,
              now,
              now,
              ...guardValues,
            ],
          ),
        );
        for (let index = 0; index < rx.medications.length; index++)
          statements.push(
            repo.statement(
              `INSERT INTO prescription_items (id,user_id,prescription_id,item_index,original_json,created_at,updated_at) SELECT ?,?,?,?,?,?,? WHERE ${guard}`,
              [
                crypto.randomUUID(),
                userId,
                extractionId,
                index,
                JSON.stringify(rx.medications[index]),
                now,
                now,
                ...guardValues,
              ],
            ),
          );
        statements.push(
          repo.statement(
            `UPDATE medical_documents SET state='review_required',revision=revision+1,error_code=NULL,updated_at=? WHERE id=? AND user_id=? AND ${guard}`,
            [now, id, userId, ...guardValues],
          ),
        );
      } else {
        const cls = classificationSchema.parse(result);
        statements.push(
          repo.statement(
            `UPDATE medical_documents SET classification_json=?, document_type=CASE WHEN type_confirmed=1 THEN document_type ELSE ? END,state='classified',revision=revision+1,error_code=NULL,updated_at=? WHERE id=? AND user_id=? AND ${guard}`,
            [JSON.stringify(cls), cls.documentType, now, id, userId, ...guardValues],
          ),
        );
      }
      statements.push(
        repo.statement(
          `UPDATE medical_reports SET status=?,processing_token=NULL,lease_expires_at=NULL,error_code=NULL,updated_at=? WHERE id=? AND user_id=? AND processing_token=?`,
          [
            kind === 'classification'
              ? ['completed', 'review_required'].includes(report.status)
                ? report.status
                : 'uploaded'
              : 'review_required',
            now,
            id,
            userId,
            token,
          ],
        ),
      );
      const results = await env.DB.batch(statements);
      if (!results[0].meta.changes)
        throw new AppError(
          409,
          'EXTRACTION_STOPPED',
          'This extraction no longer owns its processing lease.',
        );
      return {
        document: await get(id),
        extractionId,
        prescriptionId: kind === 'prescription' ? extractionId : null,
      };
    } catch (error) {
      const code = abort.aborted
        ? 'EXTRACTION_INTERRUPTED'
        : APICallError.isInstance(error) && error.statusCode === 429
          ? 'MODEL_RATE_LIMIT'
          : error instanceof z.ZodError || NoObjectGeneratedError.isInstance(error)
            ? 'INVALID_EXTRACTION'
            : error instanceof AppError
              ? error.code
              : 'EXTRACTION_FAILED';
      await reports.failExtraction(id, token, code);
      if (error instanceof AppError) throw error;
      throw new AppError(
        abort.aborted
          ? 504
          : code === 'MODEL_RATE_LIMIT'
            ? 429
            : code === 'INVALID_EXTRACTION'
              ? 422
              : 503,
        code,
        'The document could not be processed reliably. Retry or upload a clearer copy.',
      );
    }
  }
  async function get(id: string) {
    await reports.recover(id);
    const row = await repo.document(id);
    const rx = await repo.one(
      'SELECT id FROM prescriptions WHERE document_id=? AND user_id=? ORDER BY created_at DESC LIMIT 1',
      [id, userId],
    );
    return documentDto({ ...row, prescription_id: rx?.id ?? null });
  }
  return {
    async upload(
      file: File,
      dataClass: 'synthetic' | 'real',
      type: DocumentType,
      password?: string,
    ) {
      const uploaded = await storage.upload(file, dataClass, password);
      if (!uploaded.duplicate) {
        const now = new Date().toISOString();
        await repo
          .statement(
            `INSERT INTO medical_documents (id,user_id,document_type,type_confirmed,created_at,updated_at) VALUES (?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET document_type=excluded.document_type,type_confirmed=excluded.type_confirmed WHERE medical_documents.revision=0`,
            [uploaded.report.id, userId, type, type === 'unknown' ? 0 : 1, now, now],
          )
          .run();
      }
      return { document: await get(uploaded.report.id), duplicate: uploaded.duplicate };
    },
    async list(limit: number, page: number) {
      const result = await repo.listDocuments(limit, page);
      return {
        data: result.rows.map(documentDto),
        meta: { limit, page, total: result.total, hasMore: page * limit < result.total },
        config: { maxBytes: config.maxBytes, realDataEnabled: config.realDataEnabled },
      };
    },
    get,
    file: storage.file,
    async setType(id: string, type: DocumentType, revision: number) {
      return documentDto(await repo.setType(id, type, revision));
    },
    classify: (id: string, consent: boolean, password?: string, signal?: AbortSignal) =>
      process(id, 'classification', consent, password, signal),
    async extract(id: string, consent: boolean, password?: string, signal?: AbortSignal) {
      const doc = await get(id);
      if (doc.documentType === 'laboratory_report') {
        await storage.extract(id, consent, signal, password);
        return { document: await get(id), prescriptionId: null };
      }
      if (doc.documentType !== 'prescription')
        throw new AppError(
          422,
          'METADATA_ONLY',
          'This document type supports private storage and classification only.',
        );
      return process(id, 'prescription', consent, password, signal);
    },
    remove: storage.remove,
  };
}
