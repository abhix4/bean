ALTER TABLE `health_profiles` ADD `age` integer;--> statement-breakpoint
ALTER TABLE `health_profiles` ADD `gender` text;--> statement-breakpoint
ALTER TABLE `health_profiles` ADD `ckd_stage` text;--> statement-breakpoint
ALTER TABLE `health_profiles` ADD `country` text;--> statement-breakpoint
ALTER TABLE `health_profiles` ADD `daily_lab_markers` text;--> statement-breakpoint
ALTER TABLE `health_profiles` ADD `onboarding_completed_at` text;
--> statement-breakpoint
UPDATE `health_profiles` SET `onboarding_completed_at` = `updated_at`;