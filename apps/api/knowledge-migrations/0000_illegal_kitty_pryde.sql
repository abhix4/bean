CREATE TABLE `knowledge_chunk_topics` (
	`chunk_id` text NOT NULL,
	`topic_id` text NOT NULL,
	PRIMARY KEY(`chunk_id`, `topic_id`),
	FOREIGN KEY (`chunk_id`) REFERENCES `knowledge_chunks`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`topic_id`) REFERENCES `knowledge_topics`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `knowledge_topics_chunk` ON `knowledge_chunk_topics` (`topic_id`);--> statement-breakpoint
CREATE TABLE `knowledge_chunks` (
	`id` text PRIMARY KEY NOT NULL,
	`document_version_id` text NOT NULL,
	`parent_chunk_id` text,
	`kind` text NOT NULL,
	`content` text NOT NULL,
	`retrieval_text` text NOT NULL,
	`heading_path` text NOT NULL,
	`page_start` integer NOT NULL,
	`page_end` integer NOT NULL,
	`printed_page_label` text,
	`block_ids` text NOT NULL,
	`content_hash` text NOT NULL,
	`token_count` integer NOT NULL,
	`status` text DEFAULT 'draft' NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	FOREIGN KEY (`document_version_id`) REFERENCES `knowledge_document_versions`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`parent_chunk_id`) REFERENCES `knowledge_chunks`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `knowledge_chunks_version` ON `knowledge_chunks` (`document_version_id`,`kind`);--> statement-breakpoint
CREATE INDEX `knowledge_chunks_parent` ON `knowledge_chunks` (`parent_chunk_id`);--> statement-breakpoint
CREATE TABLE `knowledge_dev_vectors` (
	`id` text PRIMARY KEY NOT NULL,
	`values_json` text NOT NULL,
	FOREIGN KEY (`id`) REFERENCES `knowledge_chunks`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `knowledge_document_versions` (
	`id` text PRIMARY KEY NOT NULL,
	`document_id` text NOT NULL,
	`version` text NOT NULL,
	`checksum` text NOT NULL,
	`original_key` text NOT NULL,
	`metadata_json` text NOT NULL,
	`state` text DEFAULT 'uploaded' NOT NULL,
	`embedding_model` text,
	`chunk_count` integer DEFAULT 0 NOT NULL,
	`extraction_hash` text,
	`manifest_key` text,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	FOREIGN KEY (`document_id`) REFERENCES `knowledge_documents`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `knowledge_document_version` ON `knowledge_document_versions` (`document_id`,`version`);--> statement-breakpoint
CREATE INDEX `knowledge_version_state` ON `knowledge_document_versions` (`state`);--> statement-breakpoint
CREATE INDEX `knowledge_version_checksum` ON `knowledge_document_versions` (`checksum`);--> statement-breakpoint
CREATE TABLE `knowledge_documents` (
	`id` text PRIMARY KEY NOT NULL,
	`source_id` text NOT NULL,
	`title` text NOT NULL,
	`created_at` text NOT NULL,
	FOREIGN KEY (`source_id`) REFERENCES `knowledge_sources`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `knowledge_document_source` ON `knowledge_documents` (`source_id`);--> statement-breakpoint
CREATE TABLE `knowledge_evaluation_cases` (
	`id` text PRIMARY KEY NOT NULL,
	`question` text NOT NULL,
	`expected_chunk_ids` text NOT NULL,
	`review_class` text NOT NULL,
	`created_at` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `knowledge_evaluation_results` (
	`id` text PRIMARY KEY NOT NULL,
	`case_id` text NOT NULL,
	`run_id` text NOT NULL,
	`metrics_json` text NOT NULL,
	`latency_ms` real NOT NULL,
	`created_at` text NOT NULL,
	FOREIGN KEY (`case_id`) REFERENCES `knowledge_evaluation_cases`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `knowledge_ingestion_events` (
	`id` text PRIMARY KEY NOT NULL,
	`job_id` text NOT NULL,
	`stage` text NOT NULL,
	`code` text,
	`created_at` text NOT NULL,
	FOREIGN KEY (`job_id`) REFERENCES `knowledge_ingestion_jobs`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `knowledge_events_job` ON `knowledge_ingestion_events` (`job_id`);--> statement-breakpoint
CREATE TABLE `knowledge_ingestion_jobs` (
	`id` text PRIMARY KEY NOT NULL,
	`document_version_id` text NOT NULL,
	`state` text NOT NULL,
	`attempt` integer DEFAULT 1 NOT NULL,
	`error_code` text,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	FOREIGN KEY (`document_version_id`) REFERENCES `knowledge_document_versions`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `knowledge_jobs_version` ON `knowledge_ingestion_jobs` (`document_version_id`);--> statement-breakpoint
CREATE TABLE `knowledge_retrieval_logs` (
	`id` text PRIMARY KEY NOT NULL,
	`embedding_model` text NOT NULL,
	`result_count` integer NOT NULL,
	`duration_ms` integer NOT NULL,
	`created_at` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `knowledge_reviews` (
	`id` text PRIMARY KEY NOT NULL,
	`document_version_id` text NOT NULL,
	`reviewer_id` text NOT NULL,
	`decision` text NOT NULL,
	`notes` text NOT NULL,
	`extraction_hash` text NOT NULL,
	`created_at` text NOT NULL,
	FOREIGN KEY (`document_version_id`) REFERENCES `knowledge_document_versions`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `knowledge_sources` (
	`id` text PRIMARY KEY NOT NULL,
	`publisher` text NOT NULL,
	`source_type` text NOT NULL,
	`source_url` text NOT NULL,
	`license` text NOT NULL,
	`license_url` text NOT NULL,
	`rights_confirmed_by` text NOT NULL,
	`created_at` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `knowledge_sources_source_url_unique` ON `knowledge_sources` (`source_url`);--> statement-breakpoint
CREATE TABLE `knowledge_topics` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`parent_id` text,
	FOREIGN KEY (`parent_id`) REFERENCES `knowledge_topics`(`id`) ON UPDATE no action ON DELETE no action
);
