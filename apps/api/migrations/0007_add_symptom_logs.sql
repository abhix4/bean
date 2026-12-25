CREATE TABLE `symptom_logs` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`symptom` text NOT NULL,
	`severity` integer,
	`body_location` text,
	`duration` text,
	`notes` text DEFAULT '' NOT NULL,
	`measured_at` text NOT NULL,
	`created_at` text NOT NULL,
	`idempotency_key` text NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `symptom_logs_user_date` ON `symptom_logs` (`user_id`,`measured_at`);--> statement-breakpoint
CREATE UNIQUE INDEX `symptom_logs_dedupe` ON `symptom_logs` (`user_id`,`idempotency_key`);