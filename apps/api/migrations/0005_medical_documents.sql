CREATE TABLE `appointments` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`document_id` text,
	`prescription_id` text,
	`payload_json` text NOT NULL,
	`revision` integer DEFAULT 0 NOT NULL,
	`idempotency_key` text NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`document_id`) REFERENCES `medical_reports`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`prescription_id`) REFERENCES `prescriptions`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `appointments_owner_date` ON `appointments` (`user_id`,`created_at`);--> statement-breakpoint
CREATE UNIQUE INDEX `appointments_dedupe` ON `appointments` (`user_id`,`idempotency_key`);--> statement-breakpoint
CREATE TABLE `document_extractions` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`document_id` text,
	`kind` text NOT NULL,
	`version` text NOT NULL,
	`original_json` text NOT NULL,
	`inspection_json` text NOT NULL,
	`created_at` text NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`document_id`) REFERENCES `medical_reports`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `document_extractions_owner_date` ON `document_extractions` (`user_id`,`created_at`);--> statement-breakpoint
CREATE TABLE `medical_documents` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`document_type` text DEFAULT 'unknown' NOT NULL,
	`type_confirmed` integer DEFAULT 0 NOT NULL,
	`classification_json` text,
	`revision` integer DEFAULT 0 NOT NULL,
	`state` text DEFAULT 'stored' NOT NULL,
	`lease_token` text,
	`lease_expires_at` text,
	`error_code` text,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	FOREIGN KEY (`id`) REFERENCES `medical_reports`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `medical_documents_owner_date` ON `medical_documents` (`user_id`,`created_at`);--> statement-breakpoint
CREATE TABLE `medication_logs` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`document_id` text,
	`prescription_id` text,
	`medication_id` text NOT NULL,
	`payload_json` text NOT NULL,
	`revision` integer DEFAULT 0 NOT NULL,
	`idempotency_key` text NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`document_id`) REFERENCES `medical_reports`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`prescription_id`) REFERENCES `prescriptions`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`medication_id`) REFERENCES `medications`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `medication_logs_owner_date` ON `medication_logs` (`user_id`,`created_at`);--> statement-breakpoint
CREATE UNIQUE INDEX `medication_logs_dedupe` ON `medication_logs` (`user_id`,`idempotency_key`);--> statement-breakpoint
CREATE TABLE `medication_schedules` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`document_id` text,
	`prescription_id` text,
	`medication_id` text NOT NULL,
	`payload_json` text NOT NULL,
	`revision` integer DEFAULT 0 NOT NULL,
	`idempotency_key` text NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`document_id`) REFERENCES `medical_reports`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`prescription_id`) REFERENCES `prescriptions`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`medication_id`) REFERENCES `medications`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `medication_schedules_owner_date` ON `medication_schedules` (`user_id`,`created_at`);--> statement-breakpoint
CREATE UNIQUE INDEX `medication_schedules_dedupe` ON `medication_schedules` (`user_id`,`idempotency_key`);--> statement-breakpoint
CREATE TABLE `medications` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`document_id` text,
	`prescription_id` text,
	`prescription_item_id` text,
	`payload_json` text NOT NULL,
	`revision` integer DEFAULT 0 NOT NULL,
	`idempotency_key` text NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`document_id`) REFERENCES `medical_reports`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`prescription_id`) REFERENCES `prescriptions`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`prescription_item_id`) REFERENCES `prescription_items`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `medications_owner_date` ON `medications` (`user_id`,`created_at`);--> statement-breakpoint
CREATE UNIQUE INDEX `medications_dedupe` ON `medications` (`user_id`,`idempotency_key`);--> statement-breakpoint
CREATE UNIQUE INDEX `medications_source_item` ON `medications` (`user_id`,`prescription_item_id`);--> statement-breakpoint
CREATE TABLE `prescription_items` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`prescription_id` text NOT NULL,
	`item_index` integer NOT NULL,
	`original_json` text NOT NULL,
	`corrections_json` text DEFAULT '{}' NOT NULL,
	`schedule_json` text,
	`review_history` text DEFAULT '[]' NOT NULL,
	`review_status` text DEFAULT 'pending' NOT NULL,
	`revision` integer DEFAULT 0 NOT NULL,
	`confirmed` integer DEFAULT 0 NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`prescription_id`) REFERENCES `prescriptions`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `prescription_items_owner_date` ON `prescription_items` (`user_id`,`created_at`);--> statement-breakpoint
CREATE UNIQUE INDEX `prescription_item_index` ON `prescription_items` (`prescription_id`,`item_index`);--> statement-breakpoint
CREATE TABLE `prescriptions` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`document_id` text,
	`state` text DEFAULT 'draft' NOT NULL,
	`original_json` text NOT NULL,
	`corrections_json` text DEFAULT '{}' NOT NULL,
	`revision` integer DEFAULT 0 NOT NULL,
	`confirmed_json` text,
	`version` text NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	FOREIGN KEY (`id`) REFERENCES `document_extractions`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`document_id`) REFERENCES `medical_reports`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `prescriptions_owner_date` ON `prescriptions` (`user_id`,`created_at`);--> statement-breakpoint
CREATE TABLE `test_orders` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`document_id` text,
	`prescription_id` text,
	`payload_json` text NOT NULL,
	`revision` integer DEFAULT 0 NOT NULL,
	`idempotency_key` text NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`document_id`) REFERENCES `medical_reports`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`prescription_id`) REFERENCES `prescriptions`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `test_orders_owner_date` ON `test_orders` (`user_id`,`created_at`);--> statement-breakpoint
CREATE UNIQUE INDEX `test_orders_dedupe` ON `test_orders` (`user_id`,`idempotency_key`);--> statement-breakpoint
CREATE TABLE `treatment_events` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`document_id` text,
	`prescription_id` text,
	`payload_json` text NOT NULL,
	`revision` integer DEFAULT 0 NOT NULL,
	`idempotency_key` text NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`document_id`) REFERENCES `medical_reports`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`prescription_id`) REFERENCES `prescriptions`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `treatment_events_owner_date` ON `treatment_events` (`user_id`,`created_at`);--> statement-breakpoint
CREATE UNIQUE INDEX `treatment_events_dedupe` ON `treatment_events` (`user_id`,`idempotency_key`);
--> statement-breakpoint
INSERT OR IGNORE INTO medical_documents (id,user_id,document_type,type_confirmed,created_at,updated_at) SELECT id,user_id,'laboratory_report',1,created_at,updated_at FROM medical_reports;
