CREATE TABLE `device_push_tokens` (
	`token` text PRIMARY KEY,
	`user_id` text NOT NULL,
	`environment` text NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `device_push_tokens_user_idx` ON `device_push_tokens` (`user_id`);