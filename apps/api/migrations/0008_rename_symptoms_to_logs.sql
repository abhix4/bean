ALTER TABLE `symptom_logs` RENAME TO `health_logs`;
--> statement-breakpoint
ALTER TABLE `health_logs` RENAME COLUMN `symptom` TO `description`;
--> statement-breakpoint
ALTER TABLE `health_logs` RENAME COLUMN `severity` TO `intensity`;
--> statement-breakpoint
ALTER TABLE `health_logs` RENAME COLUMN `body_location` TO `location`;
--> statement-breakpoint
DROP INDEX `symptom_logs_user_date`;
--> statement-breakpoint
DROP INDEX `symptom_logs_dedupe`;
--> statement-breakpoint
CREATE INDEX `health_logs_user_date` ON `health_logs` (`user_id`, `measured_at`);
--> statement-breakpoint
CREATE UNIQUE INDEX `health_logs_dedupe` ON `health_logs` (`user_id`, `idempotency_key`);
