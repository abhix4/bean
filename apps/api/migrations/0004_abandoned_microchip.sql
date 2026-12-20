ALTER TABLE `users` ADD `report_extract_window` text;--> statement-breakpoint
ALTER TABLE `users` ADD `report_extract_count` integer DEFAULT 0 NOT NULL;