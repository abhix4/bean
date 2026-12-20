CREATE TABLE `medical_reports` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`original_filename` text NOT NULL,
	`object_key` text NOT NULL,
	`mime_type` text NOT NULL,
	`size_bytes` integer NOT NULL,
	`file_hash` text NOT NULL,
	`page_count` integer NOT NULL,
	`status` text DEFAULT 'uploaded' NOT NULL,
	`storage_state` text DEFAULT 'pending' NOT NULL,
	`data_class` text DEFAULT 'synthetic' NOT NULL,
	`report_date` text,
	`laboratory_name` text,
	`specimen_collection_date` text,
	`extraction_model` text,
	`extraction_version` text,
	`error_code` text,
	`document_warnings` text DEFAULT '[]' NOT NULL,
	`run_version` integer DEFAULT 0 NOT NULL,
	`processing_token` text,
	`lease_expires_at` text,
	`confirm_token` text,
	`confirm_expires_at` text,
	`deletion_mode` text,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`processed_at` text,
	`reviewed_at` text,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `medical_reports_object_key_unique` ON `medical_reports` (`object_key`);--> statement-breakpoint
CREATE INDEX `reports_owner_date` ON `medical_reports` (`user_id`,`created_at`);--> statement-breakpoint
CREATE UNIQUE INDEX `reports_owner_hash` ON `medical_reports` (`user_id`,`file_hash`);--> statement-breakpoint
CREATE TABLE `report_extractions` (
	`id` text PRIMARY KEY NOT NULL,
	`report_id` text NOT NULL,
	`user_id` text NOT NULL,
	`run_version` integer NOT NULL,
	`item_index` integer NOT NULL,
	`biomarker` text,
	`original_marker_name` text,
	`raw_value` text,
	`numeric_value` real,
	`original_unit` text,
	`normalized_unit` text,
	`reference_range` text,
	`measurement_date` text,
	`specimen_type` text,
	`source_page` integer,
	`source_excerpt` text,
	`original_json` text NOT NULL,
	`corrections_json` text DEFAULT '{}' NOT NULL,
	`review_history` text DEFAULT '[]' NOT NULL,
	`review_status` text DEFAULT 'pending' NOT NULL,
	`validation_warnings` text DEFAULT '[]' NOT NULL,
	`revision` integer DEFAULT 0 NOT NULL,
	`confirmed_lab_result_id` text,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	FOREIGN KEY (`report_id`) REFERENCES `medical_reports`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `extractions_owner_report` ON `report_extractions` (`user_id`,`report_id`,`run_version`);--> statement-breakpoint
CREATE UNIQUE INDEX `extractions_run_item` ON `report_extractions` (`report_id`,`run_version`,`item_index`);--> statement-breakpoint
ALTER TABLE `lab_results` ADD `source_type` text DEFAULT 'manual' NOT NULL;--> statement-breakpoint
ALTER TABLE `lab_results` ADD `report_id` text REFERENCES medical_reports(id) ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE `lab_results` ADD `report_extraction_id` text REFERENCES report_extractions(id) ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE `lab_results` ADD `report_page` integer;--> statement-breakpoint
ALTER TABLE `lab_results` ADD `specimen_type` text;--> statement-breakpoint
ALTER TABLE `users` ADD `deletion_requested_at` text;