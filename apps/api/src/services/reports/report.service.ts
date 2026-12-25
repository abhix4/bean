import { hasModelCredentials } from '../../agent/provider';
import { medicalRepository } from '../../repositories/medical.repository';
import { applyTestContext } from './test-context';
import {
  extractionFailure,
  isRetryableExtractionFailure,
  logExtractionFailure,
  RetryableExtractionFailure,
  type ExtractionStage,
} from './extraction-failure';
import { z } from 'zod';
import {
  reportsRepository,
  type ReportRow,
  type ExtractionRow,
} from '../../repositories/reports.repository';
import { repository } from '../../repositories/health';
import { healthService, publicRecord } from '../health';
import { AppError } from '../../utils/errors';
import { biomarkerSchema, validLabUnit } from '../../../../../packages/shared/src';
import {
  reportExtractionSchema,
  reviewPatchSchema,
  confirmReportSchema,
  type ExtractedMeasurement,
  type ExtractionDto,
  type ReportDto,
} from '../../../../../packages/shared/src/reports';
import {
  reportConfig,
  privateBucket,
  safeFilename,
  validateReportFile,
  type ReportEnvironment,
} from './storage.service';
import {
  validateExtraction,
  effectiveMeasurement,
  metadataWarnings,
  sanitizeAdvisorySuggestions,
} from './validation.service';
import {
  createReportExtractor,
  type ReportExtractor,
} from '../../ai/report-extraction/extractor';
import { EXTRACTION_VERSION } from '../../ai/report-extraction/prompt';
import { localMidnight } from '../../utils/dates';
function dto(row: ReportRow): ReportDto {
  const {
    id,
    originalFilename,
    mimeType,
    sizeBytes,
    pageCount,
    status,
    storageState,
    deletionMode,
    reportDate,
    laboratoryName,
    extractionModel,
    extractionVersion,
    runVersion,
    errorCode,
    createdAt,
    updatedAt,
    processedAt,
    reviewedAt,
    dataClass,
  } = row;
  return {
    id,
    originalFilename,
    mimeType,
    sizeBytes,
    pageCount,
    status,
    storageState,
    deletionMode,
    reportDate,
    laboratoryName,
    extractionModel,
    extractionVersion,
    runVersion,
    errorCode,
    createdAt,
    updatedAt,
    processedAt,
    reviewedAt,
    dataClass,
    documentWarnings: JSON.parse(row.documentWarnings),
  };
}
export function extractionDto(
  row: ExtractionRow,
  report: ReportRow,
  all: ExtractionRow[],
): ExtractionDto {
  const original = JSON.parse(row.originalJson) as ExtractedMeasurement,
    effective = effectiveMeasurement(row.originalJson, row.correctionsJson);
  const effectiveAll = all.map((v) =>
    v.id === row.id ? effective : effectiveMeasurement(v.originalJson, v.correctionsJson),
  );
  const warnings = validateExtraction(
    effective,
    original,
    report.pageCount,
    effectiveAll.filter((v) => v !== effective),
  );
  if (
    report.reportDate &&
    effective.measurementDate &&
    /^\d{4}-\d{2}-\d{2}$/.test(report.reportDate) &&
    effective.measurementDate.slice(0, 10) > report.reportDate
  )
    warnings.push({
      code: 'DATE_AFTER_REPORT',
      message: 'The measurement date is after the report date. Verify both dates.',
      blocking: false,
    });
  return {
    id: row.id,
    reportId: row.reportId,
    runVersion: row.runVersion,
    original,
    effective,
    reviewStatus: row.reviewStatus,
    revision: row.revision,
    warnings,
    confirmedLabResultId: row.confirmedLabResultId,
    corrected: row.correctionsJson !== '{}',
  };
}
export function reportService(
  env: ReportEnvironment,
  userId: string,
  override?: ReportExtractor,
) {
  const repo = reportsRepository(env.DB, userId),
    health = healthService(repository(env.DB, userId)),
    config = reportConfig(env);
  const requireClass = (dataClass: string) => {
    if (dataClass !== 'synthetic' && !config.realDataEnabled)
      throw new AppError(
        403,
        'SYNTHETIC_ONLY',
        'This prototype accepts synthetic reports only. Real-patient processing requires privacy review and explicit server configuration.',
      );
  };
  async function removeReport(id: string, mode: 'keep' | 'delete') {
    const report = await repo.beginDelete(id, mode);
    try {
      await privateBucket(env).delete(report.objectKey);
      await repo.deleteMetadata(id, mode);
    } catch (error) {
      try {
        await repo.deletionFailed(id);
      } catch {
        /* Metadata already retains the deletion intent and object key. */
      }
      if (error instanceof AppError) throw error;
      throw new AppError(
        503,
        'DELETION_FAILED',
        'The report could not be fully deleted. Retry with the same measurement deletion choice.',
      );
    }
  }
  async function executeExtraction(
    id: string,
    token: string,
    signal?: AbortSignal,
    password?: string,
    queuedAttempts?: number,
  ) {
    const deadline = AbortSignal.timeout(config.timeoutMs);
    const abort = AbortSignal.any([deadline, ...(signal ? [signal] : [])]);
    let stage: ExtractionStage = 'read_file';
    try {
      if (!(await repo.renewExtractionLease(id, token, config.timeoutMs + 15000)))
        throw new AppError(
          409,
          'EXTRACTION_STOPPED',
          'This extraction attempt is no longer active.',
        );
      const report = await repo.get(id);
      const object = await privateBucket(env).get(report.objectKey);
      if (!object || object.size !== report.sizeBytes || object.size > config.maxBytes)
        throw new AppError(
          422,
          'FILE_CHANGED',
          'The stored report is missing or changed. Upload a fresh copy.',
        );
      const bytes = new Uint8Array(await object.arrayBuffer());
      stage = 'validate_file';
      const checked = await validateReportFile(bytes, report.mimeType, env, {
        password,
        prepareForExtraction: true,
      });
      if (checked.fileHash !== report.fileHash)
        throw new AppError(
          422,
          'FILE_CHANGED',
          'The stored report does not match its upload.',
        );
      stage = 'model';
      const extraction = (override ?? createReportExtractor(env))({
        bytes: checked.processingBytes ?? bytes,
        mimeType: report.mimeType,
        signal: abort,
        pageCount: report.pageCount,
        onStage: (value) => {
          stage = value;
        },
      });
      const interrupted = new Promise<never>((_, reject) => {
        if (abort.aborted) reject(new Error('REPORT_ABORTED'));
        else
          abort.addEventListener('abort', () => reject(new Error('REPORT_ABORTED')), {
            once: true,
          });
      });
      const output = await Promise.race([extraction, interrupted]);
      stage = 'validate_output';
      const result = applyTestContext(reportExtractionSchema.parse(output));
      result.items = result.items.map(sanitizeAdvisorySuggestions);
      if (abort.aborted) throw new Error('REPORT_ABORTED');
      const warnings = result.items.map((item) =>
        validateExtraction(item, item, report.pageCount, result.items),
      );
      stage = 'save_draft';
      return dto(
        await repo.completeExtraction(
          id,
          token,
          result,
          warnings,
          metadataWarnings(result),
        ),
      );
    } catch (error) {
      const failure = extractionFailure(
        error,
        abort.aborted,
        stage,
        deadline.aborted && abort.reason === deadline.reason ? 'timeout' : 'cancelled',
      );
      failure.referenceId = logExtractionFailure(error, failure, 'laboratory', stage);
      if (
        queuedAttempts !== undefined &&
        isRetryableExtractionFailure(failure) &&
        queuedAttempts < config.jobMaxAttempts
      ) {
        await repo.renewExtractionLease(id, token, config.timeoutMs + 15000);
        throw new RetryableExtractionFailure(failure);
      }
      await repo.failExtraction(id, token, failure.code);
      throw failure;
    }
  }
  return {
    config,
    async upload(file: File, dataClass: 'synthetic' | 'real', password?: string) {
      await repo.activeAccount();
      requireClass(dataClass);
      const bucket = privateBucket(env);
      if (file.size > config.maxBytes)
        throw new AppError(
          413,
          'FILE_TOO_LARGE',
          'This report exceeds the configured file size limit.',
        );
      const bytes = new Uint8Array(await file.arrayBuffer()),
        validated = await validateReportFile(bytes, file.type, env, { password }),
        token = crypto.randomUUID(),
        newId = crypto.randomUUID();
      let report = await repo.reserveUpload({
        id: newId,
        objectKey: 'medical-reports/' + crypto.randomUUID(),
        originalFilename: safeFilename(file.name),
        sizeBytes: bytes.length,
        dataClass,
        token,
        ...validated,
      });
      if (report.id !== newId) {
        if (report.storageState === 'stored')
          return { report: dto(report), duplicate: true };
        const repaired = await repo.claimUploadRepair(report.id, token);
        if (!repaired)
          throw new AppError(
            409,
            'UPLOAD_IN_PROGRESS',
            'This file is already uploading or being deleted. Wait and retry.',
          );
        report = repaired;
      }
      try {
        await bucket.put(report.objectKey, bytes, {
          httpMetadata: { contentType: validated.mimeType },
          customMetadata: { reportId: report.id },
        });
        return {
          report: dto(await repo.finishUpload(report.id, token)),
          duplicate: false,
        };
      } catch {
        let cleanupFailed = false;
        try {
          // Fence cleanup before touching R2: an expired attempt must not remove
          // the identical object successfully stored by a newer repair attempt.
          if (await repo.claimUploadCleanup(report.id, token)) {
            try {
              await bucket.delete(report.objectKey);
            } catch {
              cleanupFailed = true;
            }
            await repo.failUpload(report.id, token, cleanupFailed);
          }
        } catch {
          cleanupFailed = true;
          /* The reservation retains its key and lease for explicit recovery. */
        }
        throw new AppError(
          503,
          cleanupFailed ? 'CLEANUP_REQUIRED' : 'UPLOAD_FAILED',
          'The upload could not finish. Its recovery record was retained; retry the upload or delete the failed report.',
        );
      }
    },
    async list(limit: number, page: number) {
      const result = await repo.list(limit, page, true);
      return {
        data: result.rows.map(dto),
        meta: { limit, page, total: result.total, hasMore: limit * page < result.total },
        config: {
          maxBytes: config.maxBytes,
          maxPages: config.maxPages,
          realDataEnabled: config.realDataEnabled,
          processingProvider: config.providerLabel,
        },
      };
    },
    async get(id: string) {
      return { ...dto(await repo.recover(id)), processingProvider: config.providerLabel };
    },
    async file(id: string) {
      const report = await repo.get(id);
      if (report.storageState !== 'stored')
        throw new AppError(
          409,
          'FILE_UNAVAILABLE',
          'The original file is not available until upload or deletion recovery completes.',
        );
      const object = await privateBucket(env).get(report.objectKey);
      if (!object)
        throw new AppError(404, 'FILE_NOT_FOUND', 'The original file is unavailable.');
      return { report, object };
    },
    async extract(id: string, consent: boolean, signal?: AbortSignal, password?: string) {
      if (consent !== true)
        throw new AppError(
          400,
          'CONSENT_REQUIRED',
          'Explicit consent is required before sending document contents to the selected AI provider.',
        );
      await repo.activeAccount();
      const before = await repo.get(id);
      const document = await medicalRepository(env.DB, userId).document(id);
      if (document.document_type !== 'laboratory_report')
        throw new AppError(
          422,
          'DOCUMENT_TYPE_MISMATCH',
          'Use Medical documents to classify and extract this document with the appropriate extractor.',
        );
      requireClass(before.dataClass);
      privateBucket(env);
      if (!override && !hasModelCredentials(env))
        throw new AppError(
          503,
          'MODEL_NOT_CONFIGURED',
          'Add GOOGLE_GENERATIVE_AI_API_KEY to the server environment before extracting reports.',
        );
      const token = crypto.randomUUID(),
        report = await repo.claimExtraction(
          id,
          token,
          config.timeoutMs,
          config.model,
          EXTRACTION_VERSION,
          config.extractionsPerMinute,
        );
      if (env.DOCUMENT_JOBS && !password) {
        try {
          await env.DOCUMENT_JOBS.send({
            kind: 'report_extraction',
            userId,
            reportId: id,
            token,
          });
          return dto(report);
        } catch (error) {
          const failure = new AppError(
            503,
            'EXTRACTION_QUEUE_FAILED',
            'The extraction could not be queued. Please retry extraction.',
          );
          failure.referenceId = logExtractionFailure(
            error,
            failure,
            'laboratory',
            'read_file',
          );
          await repo.failExtraction(id, token, failure.code);
          throw failure;
        }
      }
      return executeExtraction(id, token, signal, password);
    },
    async runQueued(id: string, token: string, attempts: number) {
      return executeExtraction(id, token, undefined, undefined, attempts);
    },
    async extractions(id: string, limit: number, page: number, history = false) {
      const report = await repo.recover(id),
        all = await repo.items(id, history ? undefined : report.runVersion);
      return {
        data: all.slice((page - 1) * limit, page * limit).map((row) =>
          extractionDto(
            row,
            report,
            all.filter((v) => v.runVersion === row.runVersion),
          ),
        ),
        meta: {
          page,
          limit,
          total: all.length,
          hasMore: page * limit < all.length,
          runVersion: report.runVersion,
        },
      };
    },
    async review(id: string, extractionId: string, input: unknown) {
      await repo.activeAccount();
      const patch = reviewPatchSchema.parse(input),
        report = await repo.recover(id),
        row = await repo.item(id, extractionId);
      if (row.runVersion !== report.runVersion || row.confirmedLabResultId)
        throw new AppError(
          409,
          'ITEM_LOCKED',
          'This item is from an older extraction or already imported. Edit imported values in Records.',
        );
      if (row.revision !== patch.revision)
        throw new AppError(
          409,
          'REVIEW_CONFLICT',
          'This item changed. Reload before editing.',
        );
      const corrections = { ...JSON.parse(row.correctionsJson), ...patch.corrections };
      const next = { ...row, correctionsJson: JSON.stringify(corrections) };
      const all = await repo.items(id, report.runVersion),
        candidate = extractionDto(next, report, all);
      if (
        (patch.reviewStatus === 'accepted' || patch.reviewStatus === 'corrected') &&
        candidate.warnings.some((w) => w.blocking)
      )
        throw new AppError(
          422,
          'REVIEW_REQUIRED',
          candidate.warnings
            .filter((w) => w.blocking)
            .map((w) => w.message)
            .join(' '),
        );
      const reviewStatus =
        patch.reviewStatus === 'accepted' && Object.keys(corrections).length
          ? 'corrected'
          : patch.reviewStatus;
      const history = JSON.parse(row.reviewHistory) as unknown[];
      history.push({
        at: new Date().toISOString(),
        revision: row.revision + 1,
        reviewStatus,
        corrections,
      });
      const updated = await repo.review(id, row, {
        correctionsJson: JSON.stringify(corrections),
        reviewHistory: JSON.stringify(history),
        reviewStatus,
        validationWarnings: JSON.stringify(candidate.warnings),
      });
      return extractionDto(updated, report, all);
    },
    async confirm(id: string, input: unknown) {
      await repo.activeAccount();
      const body = confirmReportSchema.parse(input),
        token = crypto.randomUUID(),
        report = await repo.lockConfirmation(id, token);
      let complete = false;
      try {
        const all = await repo.items(id, report.runVersion),
          selected = [...new Set(body.extractionIds)].map((itemId) => {
            const row = all.find((v) => v.id === itemId);
            if (!row) throw new AppError(404, 'NOT_FOUND', 'Record not found');
            return row;
          });
        // Validate every selected item before starting any write.
        for (const row of selected) {
          if (row.confirmedLabResultId) continue;
          const item = extractionDto(row, report, all);
          if (
            !['accepted', 'corrected'].includes(row.reviewStatus) ||
            item.warnings.some((w) => w.blocking)
          )
            throw new AppError(
              422,
              'REVIEW_REQUIRED',
              'Accept or correct each selected measurement before confirming.',
            );
          if (item.warnings.length && !body.acknowledgeWarnings)
            throw new AppError(
              400,
              'WARNINGS_NOT_ACKNOWLEDGED',
              'Review and acknowledge the remaining source/duplicate/date warnings.',
            );
        }
        const profile = await health.profile();
        const saved = [];
        for (const row of selected) {
          await repo.assertConfirmation(id, token);
          if (row.confirmedLabResultId) {
            try {
              saved.push({
                extractionId: row.id,
                record: publicRecord(await health.labs.get(row.confirmedLabResultId)),
                alreadyConfirmed: true,
              });
            } catch (error) {
              if (error instanceof AppError && error.status === 404)
                saved.push({
                  extractionId: row.id,
                  record: null,
                  alreadyConfirmed: true,
                  deleted: true,
                });
              else throw error;
            }
            continue;
          }
          const value = effectiveMeasurement(row.originalJson, row.correctionsJson);
          const marker = biomarkerSchema.parse(value.biomarker);
          if (!validLabUnit(marker, value.originalUnit ?? ''))
            throw new AppError(
              422,
              'UNSUPPORTED_UNIT',
              'Confirm a supported original unit.',
            );
          const measuredAt = z.iso.date().safeParse(value.measurementDate).success
            ? localMidnight(value.measurementDate!, profile.timezone || 'UTC')
            : new Date(value.measurementDate!).toISOString();
          const record = await health.labs.importConfirmed(
            {
              marker,
              value: value.numericValue!,
              unit: value.originalUnit ?? '',
              measuredAt,
              notes:
                'Imported from a user-reviewed report. Measurement date/time was confirmed by the user.',
            },
            'report-import:' + row.id,
            {
              reportId: id,
              extractionId: row.id,
              sourcePage: value.sourcePage,
              specimenType: value.specimenType,
              sourceMedicalDate: value.measurementDate?.slice(0, 10) ?? null,
              confirmationToken: token,
            },
          );
          saved.push({
            extractionId: row.id,
            record: publicRecord(record),
            alreadyConfirmed: false,
          });
        }
        const remaining = await repo.items(id, report.runVersion);
        complete = remaining.every(
          (row) => row.confirmedLabResultId || row.reviewStatus === 'rejected',
        );
        return { saved, completed: complete };
      } finally {
        await repo.unlockConfirmation(id, token, complete);
      }
    },
    remove: removeReport,
    async deleteAccount() {
      await repo.beginAccountDeletion();
      for (;;) {
        const page = await repo.list(50, 1);
        if (!page.rows.length) break;
        for (const report of page.rows)
          await removeReport(
            report.id,
            report.storageState === 'deleting' && report.deletionMode === 'keep'
              ? 'keep'
              : 'delete',
          );
      }
      await health.profiles.remove();
      return { deleted: true };
    },
  };
}
