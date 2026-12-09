CREATE TABLE `auth_tokens` (
	`token_hash` text PRIMARY KEY,
	`user_id` text NOT NULL,
	`created_at` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `auth_tokens_user_idx` ON `auth_tokens` (`user_id`);