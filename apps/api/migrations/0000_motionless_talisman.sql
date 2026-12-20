CREATE TABLE `blood_pressure_logs` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`systolic` integer NOT NULL,
	`diastolic` integer NOT NULL,
	`measured_at` text NOT NULL,
	`created_at` text NOT NULL,
	`idempotency_key` text NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `blood_pressure_logs_user_date` ON `blood_pressure_logs` (`user_id`,`measured_at`);--> statement-breakpoint
CREATE UNIQUE INDEX `blood_pressure_logs_dedupe` ON `blood_pressure_logs` (`user_id`,`idempotency_key`);--> statement-breakpoint
CREATE TABLE `conversations` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`title` text NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `conversation_owner` ON `conversations` (`user_id`);--> statement-breakpoint
CREATE TABLE `fluid_logs` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`amount_ml` real NOT NULL,
	`fluid_type` text NOT NULL,
	`measured_at` text NOT NULL,
	`created_at` text NOT NULL,
	`idempotency_key` text NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `fluid_logs_user_date` ON `fluid_logs` (`user_id`,`measured_at`);--> statement-breakpoint
CREATE UNIQUE INDEX `fluid_logs_dedupe` ON `fluid_logs` (`user_id`,`idempotency_key`);--> statement-breakpoint
CREATE TABLE `health_profiles` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`date_of_birth` text,
	`medical_history` text DEFAULT '' NOT NULL,
	`preferred_language` text DEFAULT 'English' NOT NULL,
	`prescribed_fluid_target_ml` integer,
	`updated_at` text NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `health_profiles_user_id_unique` ON `health_profiles` (`user_id`);--> statement-breakpoint
CREATE TABLE `lab_results` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`marker` text NOT NULL,
	`value` real NOT NULL,
	`unit` text NOT NULL,
	`notes` text NOT NULL,
	`measured_at` text NOT NULL,
	`created_at` text NOT NULL,
	`idempotency_key` text NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `lab_results_user_date` ON `lab_results` (`user_id`,`measured_at`);--> statement-breakpoint
CREATE UNIQUE INDEX `lab_results_dedupe` ON `lab_results` (`user_id`,`idempotency_key`);--> statement-breakpoint
CREATE TABLE `messages` (
	`id` text PRIMARY KEY NOT NULL,
	`conversation_id` text NOT NULL,
	`role` text NOT NULL,
	`parts` text NOT NULL,
	`created_at` text NOT NULL,
	FOREIGN KEY (`conversation_id`) REFERENCES `conversations`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `messages_conversation` ON `messages` (`conversation_id`);--> statement-breakpoint
CREATE TABLE `urine_logs` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`volume_ml` real,
	`notes` text NOT NULL,
	`measured_at` text NOT NULL,
	`created_at` text NOT NULL,
	`idempotency_key` text NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `urine_logs_user_date` ON `urine_logs` (`user_id`,`measured_at`);--> statement-breakpoint
CREATE UNIQUE INDEX `urine_logs_dedupe` ON `urine_logs` (`user_id`,`idempotency_key`);--> statement-breakpoint
CREATE TABLE `users` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`timezone` text NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL
);
