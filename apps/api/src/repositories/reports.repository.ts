import type { DocumentType } from '../../../../packages/shared/src/medical';
import { drizzle } from 'drizzle-orm/d1';
import {
  and,
  eq,
  desc,
  asc,
  sql,
  isNull,
  or,
  inArray,
  lt,
  ne,
  count,
  getTableColumns,
} from 'drizzle-orm';
import {
  medicalReports as reports,
  reportExtractions as extractions,
  labResults,
  users,
} from '../db/schema';
import { AppError, notFound } from '../utils/errors';
import type {
  ExtractedReport,
  ValidationWarning,
} from '../../../../packages/shared/src/reports';
export type ReportRow = typeof reports.$inferSelect;
export type ExtractionRow = typeof extractions.$inferSelect;
export function reportsRepository(binding: D1Database, userId: string) {
  const db = drizzle(binding),
    owner = eq(reports.userId, userId),
    now = () => new Date().toISOString();
  const get = async (id: string) => {
    const [r] = await db
      .select()
      .from(reports)
      .where(and(owner, eq(reports.id, id)));
    if (!r) throw notFound();
    return r;
  };
  const items = async (id: string, runVersion?: number) => {
    return db
      .select()
      .from(extractions)
      .where(
        and(
          eq(extractions.userId, userId),
          eq(extractions.reportId, id),
          runVersion !== undefined ? eq(extractions.runVersion, runVersion) : undefined,
        ),
      )
      .orderBy(desc(extractions.runVersion), asc(extractions.itemIndex));
  };
  const active = sql`exists (select 1 from users where id = ${userId} and deletion_requested_at is null)`;
  return {
    get,
    items,
    async history(id: string, limit: number, page: number) {
      const scope = and(eq(extractions.reportId, id), eq(extractions.userId, userId));
      const order = [desc(extractions.runVersion), asc(extractions.itemIndex)];
      const pageQuery = <T extends 'id' | 'runVersion'>(column: T) =>
        db
          .select({ value: extractions[column] })
          .from(extractions)
          .where(scope)
          .orderBy(...order)
          .limit(limit)
          .offset((page - 1) * limit);
      // Keep peers outside the page for duplicate/conflict warnings, but
      // never load the JSON and review histories of unrelated runs.
      const [[total], ids, peers] = await db.batch([
        db.select({ value: count() }).from(extractions).where(scope),
        pageQuery('id'),
        db
          .select()
          .from(extractions)
          .where(and(scope, inArray(extractions.runVersion, pageQuery('runVersion'))))
          .orderBy(...order),
      ]);
      const selected = new Set(ids.map((row) => row.value));
      return {
        total: total.value,
        rows: peers.filter((row) => selected.has(row.id)),
        peers,
      };
    },
    userId,
    async activeAccount() {
      const [u] = await db.select().from(users).where(eq(users.id, userId));
      if (!u || u.deletionRequestedAt)
        throw new AppError(
          409,
          'ACCOUNT_DELETING',
          'Account deletion is in progress. Retry Delete all my data to finish.',
        );
    },
    async beginAccountDeletion() {
      await db
        .update(users)
        .set({ deletionRequestedAt: now() })
        .where(eq(users.id, userId));
    },
    async list(limit = 25, page = 1, laboratoryOnly = false) {
      const scope = laboratoryOnly
        ? and(
            owner,
            sql`not exists (select 1 from medical_documents d where d.id=${reports.id} and d.user_id=${userId} and d.document_type != 'laboratory_report')`,
          )
        : owner;
      const [rows, [total]] = await Promise.all([
        db
          .select()
          .from(reports)
          .where(scope)
          .orderBy(desc(reports.createdAt), desc(reports.id))
          .limit(limit)
          .offset((page - 1) * limit),
        db.select({ value: count() }).from(reports).where(scope),
      ]);
      return { rows, total: total.value };
    },
    async reserveUpload(input: {
      id: string;
      objectKey: string;
      originalFilename: string;
      mimeType: string;
      sizeBytes: number;
      fileHash: string;
      pageCount: number;
      dataClass: 'synthetic' | 'real';
      documentType: DocumentType;
      token: string;
    }) {
      const stamp = now(),
        expires = new Date(Date.now() + 120000).toISOString();
      // Reserve both rows atomically. A duplicate upload must never change a
      // user's existing classification, even when submitted via another route.
      await binding.batch([
        binding
          .prepare(
            `INSERT INTO medical_reports
          (id,user_id,object_key,original_filename,mime_type,size_bytes,file_hash,page_count,data_class,
           status,storage_state,processing_token,lease_expires_at,created_at,updated_at)
          SELECT ?,?,?,?,?,?,?,?,?,'uploaded','pending',?,?,?,? FROM users
          WHERE id=? AND deletion_requested_at IS NULL ON CONFLICT(user_id,file_hash) DO NOTHING`,
          )
          .bind(
            input.id,
            userId,
            input.objectKey,
            input.originalFilename,
            input.mimeType,
            input.sizeBytes,
            input.fileHash,
            input.pageCount,
            input.dataClass,
            input.token,
            expires,
            stamp,
            stamp,
            userId,
          ),
        binding
          .prepare(
            `INSERT INTO medical_documents
          (id,user_id,document_type,type_confirmed,created_at,updated_at)
          SELECT id,user_id,?,?,created_at,updated_at FROM medical_reports
          WHERE id=? AND user_id=? AND processing_token=?`,
          )
          .bind(
            input.documentType,
            input.documentType === 'unknown' ? 0 : 1,
            input.id,
            userId,
            input.token,
          ),
      ]);
      const [row] = await db
        .select()
        .from(reports)
        .where(and(owner, eq(reports.fileHash, input.fileHash)));
      if (!row)
        throw new AppError(
          409,
          'ACCOUNT_DELETING',
          'The upload cannot start while the account is being deleted.',
        );
      return row;
    },
    async claimUploadRepair(id: string, token: string) {
      const [row] = await db
        .update(reports)
        .set({
          processingToken: token,
          leaseExpiresAt: new Date(Date.now() + 120000).toISOString(),
          storageState: 'pending',
          status: 'uploaded',
          updatedAt: now(),
        })
        .where(
          and(
            owner,
            eq(reports.id, id),
            inArray(reports.storageState, ['pending', 'cleanup_required']),
            or(isNull(reports.leaseExpiresAt), lt(reports.leaseExpiresAt, now())),
            active,
          ),
        )
        .returning();
      return row;
    },
    async finishUpload(id: string, token: string) {
      const [row] = await db
        .update(reports)
        .set({
          storageState: 'stored',
          processingToken: null,
          leaseExpiresAt: null,
          status: 'uploaded',
          errorCode: null,
          updatedAt: now(),
        })
        .where(
          and(
            owner,
            eq(reports.id, id),
            eq(reports.processingToken, token),
            eq(reports.storageState, 'pending'),
            active,
          ),
        )
        .returning();
      if (!row)
        throw new AppError(
          409,
          'UPLOAD_STOPPED',
          'The upload was interrupted or account deletion began.',
        );
      return row;
    },
    async claimUploadCleanup(id: string, token: string) {
      const [row] = await db
        .update(reports)
        .set({ leaseExpiresAt: new Date(Date.now() + 120000).toISOString() })
        .where(
          and(
            owner,
            eq(reports.id, id),
            eq(reports.processingToken, token),
            eq(reports.storageState, 'pending'),
          ),
        )
        .returning();
      return !!row;
    },
    async failUpload(id: string, token: string, cleanupFailed: boolean) {
      await db
        .update(reports)
        .set({
          status: 'failed',
          storageState: cleanupFailed ? 'cleanup_required' : 'pending',
          errorCode: cleanupFailed ? 'CLEANUP_REQUIRED' : 'UPLOAD_FAILED',
          processingToken: null,
          leaseExpiresAt: null,
          updatedAt: now(),
        })
        .where(and(owner, eq(reports.id, id), eq(reports.processingToken, token)));
    },
    async recover(id: string) {
      const report = await get(id);
      const stamp = now();
      const processingExpired =
        report.status === 'processing' &&
        report.leaseExpiresAt &&
        report.leaseExpiresAt < stamp;
      const confirmationExpired =
        report.confirmExpiresAt && report.confirmExpiresAt < stamp;
      if (!processingExpired && !confirmationExpired) return report;
      if (processingExpired)
        await db
          .update(reports)
          .set({
            status: 'failed',
            errorCode: 'PROCESSING_INTERRUPTED',
            processingToken: null,
            leaseExpiresAt: null,
            updatedAt: now(),
          })
          .where(
            and(
              owner,
              eq(reports.id, id),
              eq(reports.status, 'processing'),
              lt(reports.leaseExpiresAt, now()),
            ),
          );
      if (confirmationExpired)
        await db
          .update(reports)
          .set({
            confirmToken: null,
            confirmExpiresAt: null,
            errorCode: 'CONFIRMATION_INTERRUPTED',
            updatedAt: now(),
          })
          .where(and(owner, eq(reports.id, id), lt(reports.confirmExpiresAt, now())));
      return get(id);
    },
    async claimExtraction(
      id: string,
      token: string,
      timeout: number,
      model: string,
      version: string,
      rateLimit: number,
      kind: 'laboratory' | 'classification' | 'prescription' = 'laboratory',
      snapshot?: Pick<ReportRow, 'status' | 'updatedAt'>,
    ) {
      const previous = snapshot ?? (await this.recover(id));
      const cutoff = new Date(Date.now() - 60000).toISOString(),
        stamp = now();
      const [quota] = await db
        .update(users)
        .set({
          reportExtractWindow: sql`case when report_extract_window is null or report_extract_window < ${cutoff} then ${stamp} else report_extract_window end`,
          reportExtractCount: sql`case when report_extract_window is null or report_extract_window < ${cutoff} then 1 else report_extract_count + 1 end`,
        })
        .where(
          and(
            eq(users.id, userId),
            isNull(users.deletionRequestedAt),
            or(
              isNull(users.reportExtractWindow),
              lt(users.reportExtractWindow, cutoff),
              sql`report_extract_count < ${rateLimit}`,
            ),
          ),
        )
        .returning();
      if (!quota)
        throw new AppError(
          429,
          'EXTRACTION_RATE_LIMIT',
          'Report extraction is rate limited for this account. Wait a minute and retry.',
        );
      const [row] = await db
        .update(reports)
        .set({
          status: 'processing',
          processingToken: token,
          leaseExpiresAt: new Date(Date.now() + timeout + 15000).toISOString(),
          extractionModel: kind === 'laboratory' ? model : reports.extractionModel,
          extractionVersion: kind === 'laboratory' ? version : reports.extractionVersion,
          runVersion:
            kind === 'laboratory' ? sql`${reports.runVersion}+1` : reports.runVersion,
          errorCode: null,
          updatedAt: now(),
        })
        .where(
          and(
            owner,
            eq(reports.id, id),
            eq(reports.storageState, 'stored'),
            // Keep a stale reader from replacing a newly completed extraction.
            ne(reports.status, 'processing'),
            eq(reports.status, previous.status),
            eq(reports.updatedAt, previous.updatedAt),
            kind === 'prescription'
              ? sql`not exists (select 1 from prescriptions where document_id=${id} and user_id=${userId} and state='confirmed')`
              : undefined,
            isNull(reports.confirmToken),
            sql`not exists (select 1 from prescriptions where document_id=${id} and user_id=${userId} and state like 'confirming:%')`,
            active,
            kind === 'classification'
              ? undefined
              : sql`exists (select 1 from medical_documents where id=${id} and user_id=${userId} and document_type=${kind === 'laboratory' ? 'laboratory_report' : 'prescription'})`,
            kind === 'laboratory'
              ? sql`not exists (select 1 from report_extractions where report_id=${id} and user_id=${userId} and confirmed_lab_result_id is not null)`
              : undefined,
          ),
        )
        .returning();
      if (!row)
        throw new AppError(
          409,
          'EXTRACTION_CONFLICT',
          'Extraction is already running, confirmation is active, or this report already has imported measurements.',
        );
      return row;
    },
    async renewExtractionLease(id: string, token: string, leaseMs: number) {
      const [row] = await db
        .update(reports)
        .set({
          leaseExpiresAt: new Date(Date.now() + leaseMs).toISOString(),
          updatedAt: now(),
        })
        .where(
          and(
            owner,
            eq(reports.id, id),
            eq(reports.processingToken, token),
            eq(reports.status, 'processing'),
            eq(reports.storageState, 'stored'),
            active,
          ),
        )
        .returning();
      return !!row;
    },
    async completeExtraction(
      id: string,
      token: string,
      result: ExtractedReport,
      warnings: ValidationWarning[][],
      documentWarnings: string[],
    ) {
      const report = await get(id);
      if (
        report.processingToken !== token ||
        report.status !== 'processing' ||
        report.storageState !== 'stored'
      )
        throw new AppError(
          409,
          'EXTRACTION_STOPPED',
          'This extraction attempt is no longer active.',
        );
      const stamp = now();
      const statements = result.items.map((item, index) => {
        const entry = {
          id: crypto.randomUUID(),
          reportId: id,
          userId,
          runVersion: report.runVersion,
          itemIndex: index,
          ...item,
          normalizedUnit: warnings[index].some(
            (w) =>
              w.code === 'UNSUPPORTED_UNIT' ||
              w.code === 'MISSING_UNIT' ||
              w.code === 'UNSUPPORTED_BIOMARKER',
          )
            ? null
            : item.originalUnit,
          originalJson: JSON.stringify(item),
          correctionsJson: '{}',
          reviewHistory: '[]',
          reviewStatus: 'pending',
          validationWarnings: JSON.stringify(warnings[index]),
          revision: 0,
          confirmedLabResultId: null,
          createdAt: stamp,
          updatedAt: stamp,
        };
        const values = Object.keys(getTableColumns(extractions)).map(
          (k) => entry[k as keyof typeof entry] ?? null,
        );
        return db.insert(extractions).select(
          sql`select ${sql.join(
            values.map((v) => sql`${v}`),
            sql`, `,
          )} from medical_reports where id=${id} and user_id=${userId} and processing_token=${token} and status='processing' and storage_state='stored' and ${active}`,
        );
      });
      // Each insert and the final state transition share a single D1 batch transaction.
      const transition = db
        .update(reports)
        .set({
          status: 'review_required',
          processingToken: null,
          leaseExpiresAt: null,
          laboratoryName: result.laboratoryName,
          reportDate: result.reportDate,
          specimenCollectionDate: result.specimenCollectionDate,
          documentWarnings: JSON.stringify(documentWarnings),
          processedAt: stamp,
          errorCode: null,
          updatedAt: stamp,
        })
        .where(
          and(
            owner,
            eq(reports.id, id),
            eq(reports.processingToken, token),
            eq(reports.status, 'processing'),
            active,
          ),
        );
      if (statements.length) {
        const [first, ...rest] = statements;
        await db.batch([first, ...rest, transition]);
      } else await transition;
      const completed = await get(id);
      if (
        completed.runVersion !== report.runVersion ||
        completed.status !== 'review_required'
      )
        throw new AppError(
          409,
          'EXTRACTION_STOPPED',
          'This extraction attempt was superseded.',
        );
      return completed;
    },
    async failExtraction(id: string, token: string, code: string) {
      await db
        .update(reports)
        .set({
          status: 'failed',
          processingToken: null,
          leaseExpiresAt: null,
          errorCode: code,
          updatedAt: now(),
        })
        .where(
          and(
            owner,
            eq(reports.id, id),
            eq(reports.processingToken, token),
            eq(reports.status, 'processing'),
          ),
        );
    },
    async item(id: string, extractionId: string) {
      const [row] = await db
        .select()
        .from(extractions)
        .where(
          and(
            eq(extractions.reportId, id),
            eq(extractions.id, extractionId),
            eq(extractions.userId, userId),
          ),
        );
      if (!row) throw notFound();
      return row;
    },
    async review(
      id: string,
      item: ExtractionRow,
      changes: {
        correctionsJson: string;
        reviewHistory: string;
        reviewStatus: ExtractionRow['reviewStatus'];
        validationWarnings: string;
      },
    ) {
      const stamp = now();
      const [updated] = await db
        .update(extractions)
        .set({ ...changes, revision: item.revision + 1, updatedAt: stamp })
        .where(
          and(
            eq(extractions.id, item.id),
            eq(extractions.reportId, id),
            eq(extractions.userId, userId),
            eq(extractions.revision, item.revision),
            isNull(extractions.confirmedLabResultId),
            sql`exists(select 1 from medical_reports where id=${id} and user_id=${userId} and run_version=${item.runVersion} and storage_state='stored' and status in ('review_required','completed') and confirm_token is null)`,
            active,
          ),
        )
        .returning();
      if (!updated)
        throw new AppError(
          409,
          'REVIEW_CONFLICT',
          'The item changed or is being confirmed. Reload the report before editing.',
        );
      await db
        .update(reports)
        .set({ status: 'review_required', updatedAt: stamp })
        .where(
          and(
            owner,
            eq(reports.id, id),
            isNull(reports.confirmToken),
            eq(reports.runVersion, item.runVersion),
            inArray(reports.status, ['review_required', 'completed']),
            eq(reports.storageState, 'stored'),
          ),
        );
      return updated;
    },
    async lockConfirmation(id: string, token: string) {
      await this.recover(id);
      const [row] = await db
        .update(reports)
        .set({
          confirmToken: token,
          confirmExpiresAt: new Date(Date.now() + 60000).toISOString(),
          updatedAt: now(),
        })
        .where(
          and(
            owner,
            eq(reports.id, id),
            eq(reports.storageState, 'stored'),
            inArray(reports.status, ['review_required', 'completed']),
            isNull(reports.confirmToken),
            sql`not exists (select 1 from prescriptions where document_id=${id} and user_id=${userId} and state like 'confirming:%')`,
            active,
          ),
        )
        .returning();
      if (!row)
        throw new AppError(
          409,
          'CONFIRMATION_BUSY',
          'This report is not ready or another confirmation is running.',
        );
      return row;
    },
    async assertConfirmation(id: string, token: string) {
      const report = await get(id);
      if (
        report.confirmToken !== token ||
        report.storageState !== 'stored' ||
        !report.confirmExpiresAt ||
        report.confirmExpiresAt < now()
      )
        throw new AppError(
          409,
          'CONFIRMATION_STOPPED',
          'Confirmation was interrupted. Retry to resume safely.',
        );
      await this.activeAccount();
    },
    async unlockConfirmation(id: string, token: string, complete: boolean) {
      await db
        .update(reports)
        .set({
          confirmToken: null,
          confirmExpiresAt: null,
          status: complete ? 'completed' : 'review_required',
          reviewedAt: now(),
          updatedAt: now(),
        })
        .where(and(owner, eq(reports.id, id), eq(reports.confirmToken, token)));
    },
    async beginDelete(id: string, mode: 'keep' | 'delete') {
      const r = await this.recover(id);
      if (r.storageState === 'deleting') {
        if (r.deletionMode !== mode)
          throw new AppError(
            409,
            'DELETION_MODE_CONFLICT',
            'Retry with the same measurement deletion choice.',
          );
        return r;
      }
      if (
        (r.processingToken && r.leaseExpiresAt && r.leaseExpiresAt > now()) ||
        r.confirmToken
      )
        throw new AppError(
          409,
          'REPORT_BUSY',
          'Wait for report processing or confirmation before deleting.',
        );
      const [row] = await db
        .update(reports)
        .set({ storageState: 'deleting', deletionMode: mode, updatedAt: now() })
        .where(
          and(
            owner,
            eq(reports.id, id),
            isNull(reports.confirmToken),
            eq(reports.storageState, r.storageState),
            or(isNull(reports.processingToken), lt(reports.leaseExpiresAt, now())),
          ),
        )
        .returning();
      if (!row)
        throw new AppError(
          409,
          'REPORT_BUSY',
          'The report is busy. Retry deletion shortly.',
        );
      return row;
    },
    async deleteMetadata(id: string, mode: 'keep' | 'delete') {
      const report = await get(id);
      if (report.storageState !== 'deleting' || report.deletionMode !== mode)
        throw new AppError(
          409,
          'DELETION_MODE_CONFLICT',
          'Retry with the original deletion choice.',
        );
      const actions = [];
      if (mode === 'delete')
        actions.push(
          db
            .delete(labResults)
            .where(and(eq(labResults.userId, userId), eq(labResults.reportId, id))),
        );
      actions.push(
        db
          .delete(reports)
          .where(and(owner, eq(reports.id, id), eq(reports.storageState, 'deleting'))),
      );
      await db.batch(actions as [(typeof actions)[number], ...typeof actions]);
    },
    async deletionFailed(id: string) {
      await db
        .update(reports)
        .set({ errorCode: 'DELETION_FAILED', updatedAt: now() })
        .where(and(owner, eq(reports.id, id)));
    },
  };
}
export type ReportsRepository = ReturnType<typeof reportsRepository>;
