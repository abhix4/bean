CREATE TABLE `knowledge_cloud_budget` (
	`id` text PRIMARY KEY NOT NULL,
	`state_json` text NOT NULL,
	`revision` integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE `knowledge_sync_receipts` (
	`id` text PRIMARY KEY NOT NULL,
	`session_id` text NOT NULL,
	`kind` text NOT NULL,
	`ordinal` integer NOT NULL,
	`payload_hash` text NOT NULL,
	`state` text NOT NULL,
	`data` text NOT NULL,
	`updated_at` text NOT NULL,
	FOREIGN KEY (`session_id`) REFERENCES `knowledge_sync_sessions`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `knowledge_sync_operation` ON `knowledge_sync_receipts` (`session_id`,`kind`,`ordinal`);--> statement-breakpoint
CREATE TABLE `knowledge_sync_sessions` (
	`id` text PRIMARY KEY NOT NULL,
	`version_id` text NOT NULL,
	`manifest_hash` text NOT NULL,
	`expected_chunks` integer NOT NULL,
	`expected_children` integer NOT NULL,
	`expected_parts` integer NOT NULL,
	`expected_artifacts` integer NOT NULL,
	`model` text NOT NULL,
	`state` text NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	FOREIGN KEY (`version_id`) REFERENCES `knowledge_document_versions`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `knowledge_sync_version` ON `knowledge_sync_sessions` (`version_id`);