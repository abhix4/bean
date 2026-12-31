import { sql } from 'drizzle-orm';
import {
  sqliteTable,
  text,
  integer,
  real,
  index,
  uniqueIndex,
} from 'drizzle-orm/sqlite-core';
import type { CheckIn, Profile } from '../../../../packages/shared/src';
export const users = sqliteTable('users', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  timezone: text('timezone').notNull(),
  deletionRequestedAt: text('deletion_requested_at'),
  reportExtractWindow: text('report_extract_window'),
  reportExtractCount: integer('report_extract_count').notNull().default(0),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
});
export const healthProfiles = sqliteTable('health_profiles', {
  id: text('id').primaryKey(),
  userId: text('user_id')
    .notNull()
    .unique()
    .references(() => users.id, { onDelete: 'cascade' }),
  dateOfBirth: text('date_of_birth'),
  medicalHistory: text('medical_history').notNull().default(''),
  preferredLanguage: text('preferred_language').notNull().default('English'),
  prescribedFluidTargetMl: integer('prescribed_fluid_target_ml'),
  age: integer('age'),
  gender: text('gender').$type<Profile['gender']>(),
  ckdStage: text('ckd_stage').$type<Profile['ckdStage']>(),
  country: text('country'),
  dailyLabMarkers: text('daily_lab_markers', { mode: 'json' }).$type<string[]>(),
  onboardingCompletedAt: text('onboarding_completed_at'),
  updatedAt: text('updated_at').notNull(),
});
export const fluidLogs = sqliteTable(
  'fluid_logs',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    amountMl: real('amount_ml').notNull(),
    fluidType: text('fluid_type').notNull(),
    measuredAt: text('measured_at').notNull(),
    createdAt: text('created_at').notNull(),
    idempotencyKey: text('idempotency_key').notNull(),
  },
  (t) => [
    index('fluid_logs_user_date').on(t.userId, t.measuredAt),
    uniqueIndex('fluid_logs_dedupe').on(t.userId, t.idempotencyKey),
  ],
);
export const urineLogs = sqliteTable(
  'urine_logs',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    volumeMl: real('volume_ml'),
    notes: text('notes').notNull(),
    measuredAt: text('measured_at').notNull(),
    createdAt: text('created_at').notNull(),
    idempotencyKey: text('idempotency_key').notNull(),
  },
  (t) => [
    index('urine_logs_user_date').on(t.userId, t.measuredAt),
    uniqueIndex('urine_logs_dedupe').on(t.userId, t.idempotencyKey),
  ],
);
export const bloodPressureLogs = sqliteTable(
  'blood_pressure_logs',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    systolic: integer('systolic').notNull(),
    diastolic: integer('diastolic').notNull(),
    measuredAt: text('measured_at').notNull(),
    createdAt: text('created_at').notNull(),
    idempotencyKey: text('idempotency_key').notNull(),
  },
  (t) => [
    index('blood_pressure_logs_user_date').on(t.userId, t.measuredAt),
    uniqueIndex('blood_pressure_logs_dedupe').on(t.userId, t.idempotencyKey),
  ],
);
export const healthLogs = sqliteTable(
  'health_logs',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    description: text('description').notNull(),
    checkIn: text('check_in', { mode: 'json' }).$type<CheckIn>(),
    intensity: integer('intensity'),
    location: text('location'),
    duration: text('duration'),
    notes: text('notes').notNull().default(''),
    measuredAt: text('measured_at').notNull(),
    createdAt: text('created_at').notNull(),
    idempotencyKey: text('idempotency_key').notNull(),
  },
  (t) => [
    index('health_logs_user_date').on(t.userId, t.measuredAt),
    uniqueIndex('health_logs_dedupe').on(t.userId, t.idempotencyKey),
  ],
);
export const labResults = sqliteTable(
  'lab_results',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    sourceType: text('source_type').notNull().default('manual'),
    reportId: text('report_id').references(
      (): import('drizzle-orm/sqlite-core').AnySQLiteColumn => medicalReports.id,
      { onDelete: 'set null' },
    ),
    reportExtractionId: text('report_extraction_id').references(
      (): import('drizzle-orm/sqlite-core').AnySQLiteColumn => reportExtractions.id,
      { onDelete: 'set null' },
    ),
    reportPage: integer('report_page'),
    specimenType: text('specimen_type'),
    sourceMedicalDate: text('source_medical_date'),
    marker: text('marker').notNull(),
    value: real('value').notNull(),
    unit: text('unit').notNull(),
    notes: text('notes').notNull(),
    measuredAt: text('measured_at').notNull(),
    createdAt: text('created_at').notNull(),
    idempotencyKey: text('idempotency_key').notNull(),
  },
  (t) => [
    index('lab_results_user_date').on(t.userId, t.measuredAt),
    uniqueIndex('lab_results_report_extraction').on(t.userId, t.reportExtractionId),
    uniqueIndex('lab_results_dedupe').on(t.userId, t.idempotencyKey),
  ],
);
export const conversations = sqliteTable(
  'conversations',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    title: text('title').notNull(),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (t) => [index('conversation_owner').on(t.userId)],
);
export const messages = sqliteTable(
  'messages',
  {
    id: text('id').primaryKey(),
    conversationId: text('conversation_id')
      .notNull()
      .references(() => conversations.id, { onDelete: 'cascade' }),
    role: text('role').notNull(),
    parts: text('parts').notNull(),
    status: text('status').notNull().default('completed'),
    requestId: text('request_id'),
    createdAt: text('created_at').notNull(),
  },
  (t) => [index('messages_conversation').on(t.conversationId)],
);

// One durable generation per client request; retries retain the same logical turn.
export const agentRequests = sqliteTable(
  'agent_requests',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    conversationId: text('conversation_id')
      .notNull()
      .references(() => conversations.id, { onDelete: 'cascade' }),
    userMessageId: text('user_message_id').notNull(),
    assistantMessageId: text('assistant_message_id').notNull(),
    text: text('text').notNull(),
    status: text('status', {
      enum: ['running', 'completed', 'interrupted', 'failed'],
    }).notNull(),
    leaseId: text('lease_id').notNull(),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (t) => [
    index('agent_requests_owner').on(t.userId, t.conversationId),
    uniqueIndex('agent_requests_active')
      .on(t.conversationId)
      .where(sql`${t.status} = 'running'`),
  ],
);

export const medicalReports = sqliteTable(
  'medical_reports',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    originalFilename: text('original_filename').notNull(),
    objectKey: text('object_key').notNull().unique(),
    mimeType: text('mime_type').notNull(),
    sizeBytes: integer('size_bytes').notNull(),
    fileHash: text('file_hash').notNull(),
    pageCount: integer('page_count').notNull(),
    status: text('status', {
      enum: ['uploaded', 'processing', 'review_required', 'completed', 'failed'],
    })
      .notNull()
      .default('uploaded'),
    storageState: text('storage_state').notNull().default('pending'),
    dataClass: text('data_class', { enum: ['synthetic', 'real'] })
      .notNull()
      .default('synthetic'),
    reportDate: text('report_date'),
    laboratoryName: text('laboratory_name'),
    specimenCollectionDate: text('specimen_collection_date'),
    extractionModel: text('extraction_model'),
    extractionVersion: text('extraction_version'),
    errorCode: text('error_code'),
    documentWarnings: text('document_warnings').notNull().default('[]'),
    runVersion: integer('run_version').notNull().default(0),
    processingToken: text('processing_token'),
    leaseExpiresAt: text('lease_expires_at'),
    confirmToken: text('confirm_token'),
    confirmExpiresAt: text('confirm_expires_at'),
    deletionMode: text('deletion_mode'),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
    processedAt: text('processed_at'),
    reviewedAt: text('reviewed_at'),
  },
  (t) => [
    index('reports_owner_date').on(t.userId, t.createdAt),
    uniqueIndex('reports_owner_hash').on(t.userId, t.fileHash),
  ],
);
export const reportExtractions = sqliteTable(
  'report_extractions',
  {
    id: text('id').primaryKey(),
    reportId: text('report_id')
      .notNull()
      .references(() => medicalReports.id, { onDelete: 'cascade' }),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    runVersion: integer('run_version').notNull(),
    itemIndex: integer('item_index').notNull(),
    biomarker: text('biomarker'),
    originalMarkerName: text('original_marker_name'),
    rawValue: text('raw_value'),
    numericValue: real('numeric_value'),
    originalUnit: text('original_unit'),
    normalizedUnit: text('normalized_unit'),
    referenceRange: text('reference_range'),
    measurementDate: text('measurement_date'),
    specimenType: text('specimen_type'),
    sourcePage: integer('source_page'),
    sourceExcerpt: text('source_excerpt'),
    originalJson: text('original_json').notNull(),
    correctionsJson: text('corrections_json').notNull().default('{}'),
    reviewHistory: text('review_history').notNull().default('[]'),
    reviewStatus: text('review_status', {
      enum: ['pending', 'accepted', 'corrected', 'rejected'],
    })
      .notNull()
      .default('pending'),
    validationWarnings: text('validation_warnings').notNull().default('[]'),
    revision: integer('revision').notNull().default(0),
    confirmedLabResultId: text('confirmed_lab_result_id'),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (t) => [
    index('extractions_owner_report').on(t.userId, t.reportId, t.runVersion),
    uniqueIndex('extractions_run_item').on(t.reportId, t.runVersion, t.itemIndex),
  ],
);

// V1.2 extends existing private report objects; no binary data is duplicated.
export const medicalDocuments = sqliteTable(
  'medical_documents',
  {
    id: text('id')
      .primaryKey()
      .references(() => medicalReports.id, { onDelete: 'cascade' }),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    documentType: text('document_type').notNull().default('unknown'),
    typeConfirmed: integer('type_confirmed').notNull().default(0),
    classificationJson: text('classification_json'),
    revision: integer('revision').notNull().default(0),
    state: text('state').notNull().default('stored'),
    leaseToken: text('lease_token'),
    leaseExpiresAt: text('lease_expires_at'),
    errorCode: text('error_code'),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (t) => [index('medical_documents_owner_date').on(t.userId, t.createdAt)],
);
export const documentExtractions = sqliteTable(
  'document_extractions',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    documentId: text('document_id').references(() => medicalReports.id, {
      onDelete: 'set null',
    }),
    kind: text('kind').notNull(),
    version: text('version').notNull(),
    originalJson: text('original_json').notNull(),
    inspectionJson: text('inspection_json').notNull(),
    createdAt: text('created_at').notNull(),
  },
  (t) => [index('document_extractions_owner_date').on(t.userId, t.createdAt)],
);
export const prescriptions = sqliteTable(
  'prescriptions',
  {
    id: text('id')
      .primaryKey()
      .references(() => documentExtractions.id, { onDelete: 'cascade' }),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    documentId: text('document_id').references(() => medicalReports.id, {
      onDelete: 'set null',
    }),
    state: text('state').notNull().default('draft'),
    originalJson: text('original_json').notNull(),
    correctionsJson: text('corrections_json').notNull().default('{}'),
    revision: integer('revision').notNull().default(0),
    confirmedJson: text('confirmed_json'),
    version: text('version').notNull(),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (t) => [
    index('prescriptions_owner_date').on(t.userId, t.createdAt),
    index('prescriptions_owner_document_date').on(
      t.userId,
      t.documentId,
      t.createdAt,
      t.id,
    ),
  ],
);
export const prescriptionItems = sqliteTable(
  'prescription_items',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    prescriptionId: text('prescription_id')
      .notNull()
      .references(() => prescriptions.id, { onDelete: 'cascade' }),
    itemIndex: integer('item_index').notNull(),
    originalJson: text('original_json').notNull(),
    correctionsJson: text('corrections_json').notNull().default('{}'),
    scheduleJson: text('schedule_json'),
    reviewHistory: text('review_history').notNull().default('[]'),
    reviewStatus: text('review_status').notNull().default('pending'),
    revision: integer('revision').notNull().default(0),
    confirmed: integer('confirmed').notNull().default(0),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (t) => [
    index('prescription_items_owner_date').on(t.userId, t.createdAt),
    uniqueIndex('prescription_item_index').on(t.prescriptionId, t.itemIndex),
  ],
);
export const medications = sqliteTable(
  'medications',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    documentId: text('document_id').references(() => medicalReports.id, {
      onDelete: 'set null',
    }),
    prescriptionId: text('prescription_id').references(() => prescriptions.id, {
      onDelete: 'set null',
    }),
    prescriptionItemId: text('prescription_item_id').references(
      () => prescriptionItems.id,
      { onDelete: 'set null' },
    ),
    payloadJson: text('payload_json').notNull(),
    revision: integer('revision').notNull().default(0),
    idempotencyKey: text('idempotency_key').notNull(),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (t) => [
    index('medications_owner_date').on(t.userId, t.createdAt),
    uniqueIndex('medications_dedupe').on(t.userId, t.idempotencyKey),
    uniqueIndex('medications_source_item').on(t.userId, t.prescriptionItemId),
  ],
);
export const medicationSchedules = sqliteTable(
  'medication_schedules',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    documentId: text('document_id').references(() => medicalReports.id, {
      onDelete: 'set null',
    }),
    prescriptionId: text('prescription_id').references(() => prescriptions.id, {
      onDelete: 'set null',
    }),
    medicationId: text('medication_id')
      .notNull()
      .references(() => medications.id, { onDelete: 'cascade' }),
    payloadJson: text('payload_json').notNull(),
    revision: integer('revision').notNull().default(0),
    idempotencyKey: text('idempotency_key').notNull(),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (t) => [
    index('medication_schedules_owner_date').on(t.userId, t.createdAt),
    uniqueIndex('medication_schedules_dedupe').on(t.userId, t.idempotencyKey),
  ],
);
export const medicationLogs = sqliteTable(
  'medication_logs',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    documentId: text('document_id').references(() => medicalReports.id, {
      onDelete: 'set null',
    }),
    prescriptionId: text('prescription_id').references(() => prescriptions.id, {
      onDelete: 'set null',
    }),
    medicationId: text('medication_id')
      .notNull()
      .references(() => medications.id, { onDelete: 'cascade' }),
    payloadJson: text('payload_json').notNull(),
    revision: integer('revision').notNull().default(0),
    idempotencyKey: text('idempotency_key').notNull(),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (t) => [
    index('medication_logs_owner_date').on(t.userId, t.createdAt),
    uniqueIndex('medication_logs_dedupe').on(t.userId, t.idempotencyKey),
  ],
);
export const testOrders = sqliteTable(
  'test_orders',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    documentId: text('document_id').references(() => medicalReports.id, {
      onDelete: 'set null',
    }),
    prescriptionId: text('prescription_id').references(() => prescriptions.id, {
      onDelete: 'set null',
    }),
    payloadJson: text('payload_json').notNull(),
    revision: integer('revision').notNull().default(0),
    idempotencyKey: text('idempotency_key').notNull(),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (t) => [
    index('test_orders_owner_date').on(t.userId, t.createdAt),
    uniqueIndex('test_orders_dedupe').on(t.userId, t.idempotencyKey),
  ],
);
export const appointments = sqliteTable(
  'appointments',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    documentId: text('document_id').references(() => medicalReports.id, {
      onDelete: 'set null',
    }),
    prescriptionId: text('prescription_id').references(() => prescriptions.id, {
      onDelete: 'set null',
    }),
    payloadJson: text('payload_json').notNull(),
    revision: integer('revision').notNull().default(0),
    idempotencyKey: text('idempotency_key').notNull(),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (t) => [
    index('appointments_owner_date').on(t.userId, t.createdAt),
    uniqueIndex('appointments_dedupe').on(t.userId, t.idempotencyKey),
  ],
);
export const treatmentEvents = sqliteTable(
  'treatment_events',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    documentId: text('document_id').references(() => medicalReports.id, {
      onDelete: 'set null',
    }),
    prescriptionId: text('prescription_id').references(() => prescriptions.id, {
      onDelete: 'set null',
    }),
    payloadJson: text('payload_json').notNull(),
    revision: integer('revision').notNull().default(0),
    idempotencyKey: text('idempotency_key').notNull(),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (t) => [
    index('treatment_events_owner_date').on(t.userId, t.createdAt),
    uniqueIndex('treatment_events_dedupe').on(t.userId, t.idempotencyKey),
  ],
);
