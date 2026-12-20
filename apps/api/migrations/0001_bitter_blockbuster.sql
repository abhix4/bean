CREATE TABLE `agent_requests` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`conversation_id` text NOT NULL,
	`user_message_id` text NOT NULL,
	`assistant_message_id` text NOT NULL,
	`text` text NOT NULL,
	`status` text NOT NULL,
	`lease_id` text NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`conversation_id`) REFERENCES `conversations`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `agent_requests_owner` ON `agent_requests` (`user_id`,`conversation_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `agent_requests_active` ON `agent_requests` (`conversation_id`) WHERE "agent_requests"."status" = 'running';--> statement-breakpoint
ALTER TABLE `messages` ADD `status` text DEFAULT 'completed' NOT NULL;--> statement-breakpoint
ALTER TABLE `messages` ADD `request_id` text;