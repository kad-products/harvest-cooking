CREATE TABLE `api_keys` (
	`id` text PRIMARY KEY,
	`user_id` text NOT NULL,
	`name` text NOT NULL,
	`permissions` text DEFAULT '[]' NOT NULL,
	`revoke_at` text NOT NULL,
	`api_key` text NOT NULL,
	`created_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')) NOT NULL,
	`created_by` text NOT NULL,
	`updated_at` text,
	`updated_by` text,
	`deleted_at` text,
	`deleted_by` text,
	CONSTRAINT `fk_api_keys_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE,
	CONSTRAINT `fk_api_keys_created_by_users_id_fk` FOREIGN KEY (`created_by`) REFERENCES `users`(`id`),
	CONSTRAINT `fk_api_keys_updated_by_users_id_fk` FOREIGN KEY (`updated_by`) REFERENCES `users`(`id`),
	CONSTRAINT `fk_api_keys_deleted_by_users_id_fk` FOREIGN KEY (`deleted_by`) REFERENCES `users`(`id`)
);
--> statement-breakpoint
CREATE TABLE `credentials` (
	`id` text PRIMARY KEY,
	`user_id` text NOT NULL,
	`credential_id` text NOT NULL,
	`public_key` blob NOT NULL,
	`counter` integer DEFAULT 0 NOT NULL,
	`name` text,
	`last_used_at` text,
	`created_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')) NOT NULL,
	`created_by` text NOT NULL,
	`updated_at` text,
	`updated_by` text,
	`deleted_at` text,
	`deleted_by` text,
	CONSTRAINT `fk_credentials_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE,
	CONSTRAINT `fk_credentials_created_by_users_id_fk` FOREIGN KEY (`created_by`) REFERENCES `users`(`id`),
	CONSTRAINT `fk_credentials_updated_by_users_id_fk` FOREIGN KEY (`updated_by`) REFERENCES `users`(`id`),
	CONSTRAINT `fk_credentials_deleted_by_users_id_fk` FOREIGN KEY (`deleted_by`) REFERENCES `users`(`id`)
);
--> statement-breakpoint
CREATE TABLE `growing_zones` (
	`id` text PRIMARY KEY,
	`code` text NOT NULL UNIQUE,
	`name` text NOT NULL,
	`created_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')) NOT NULL,
	`created_by` text NOT NULL,
	`updated_at` text,
	`updated_by` text,
	`deleted_at` text,
	`deleted_by` text,
	CONSTRAINT `fk_growing_zones_created_by_users_id_fk` FOREIGN KEY (`created_by`) REFERENCES `users`(`id`),
	CONSTRAINT `fk_growing_zones_updated_by_users_id_fk` FOREIGN KEY (`updated_by`) REFERENCES `users`(`id`),
	CONSTRAINT `fk_growing_zones_deleted_by_users_id_fk` FOREIGN KEY (`deleted_by`) REFERENCES `users`(`id`)
);
--> statement-breakpoint
CREATE TABLE `image_types` (
	`id` text PRIMARY KEY,
	`name` text NOT NULL UNIQUE,
	`created_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')) NOT NULL,
	`created_by` text NOT NULL,
	`updated_at` text,
	`updated_by` text,
	`deleted_at` text,
	`deleted_by` text,
	CONSTRAINT `fk_image_types_created_by_users_id_fk` FOREIGN KEY (`created_by`) REFERENCES `users`(`id`),
	CONSTRAINT `fk_image_types_updated_by_users_id_fk` FOREIGN KEY (`updated_by`) REFERENCES `users`(`id`),
	CONSTRAINT `fk_image_types_deleted_by_users_id_fk` FOREIGN KEY (`deleted_by`) REFERENCES `users`(`id`)
);
--> statement-breakpoint
CREATE TABLE `images` (
	`id` text PRIMARY KEY,
	`image_type_id` text NOT NULL,
	`name` text NOT NULL,
	`description` text,
	`original_filename` text NOT NULL,
	`mime_type` text NOT NULL,
	`file_size` integer NOT NULL,
	`width` integer,
	`height` integer,
	`created_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')) NOT NULL,
	`created_by` text NOT NULL,
	`updated_at` text,
	`updated_by` text,
	`deleted_at` text,
	`deleted_by` text,
	CONSTRAINT `fk_images_image_type_id_image_types_id_fk` FOREIGN KEY (`image_type_id`) REFERENCES `image_types`(`id`) ON DELETE CASCADE,
	CONSTRAINT `fk_images_created_by_users_id_fk` FOREIGN KEY (`created_by`) REFERENCES `users`(`id`),
	CONSTRAINT `fk_images_updated_by_users_id_fk` FOREIGN KEY (`updated_by`) REFERENCES `users`(`id`),
	CONSTRAINT `fk_images_deleted_by_users_id_fk` FOREIGN KEY (`deleted_by`) REFERENCES `users`(`id`)
);
--> statement-breakpoint
CREATE TABLE `ingredient_seasons` (
	`id` text PRIMARY KEY,
	`ingredient_id` text NOT NULL,
	`growing_zone_id` text NOT NULL,
	`start_month` integer NOT NULL,
	`end_month` integer NOT NULL,
	`notes` text,
	`last_verified_at` text,
	`created_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')) NOT NULL,
	`created_by` text NOT NULL,
	`updated_at` text,
	`updated_by` text,
	`deleted_at` text,
	`deleted_by` text,
	CONSTRAINT `fk_ingredient_seasons_ingredient_id_ingredients_id_fk` FOREIGN KEY (`ingredient_id`) REFERENCES `ingredients`(`id`) ON DELETE CASCADE,
	CONSTRAINT `fk_ingredient_seasons_growing_zone_id_growing_zones_id_fk` FOREIGN KEY (`growing_zone_id`) REFERENCES `growing_zones`(`id`) ON DELETE CASCADE,
	CONSTRAINT `fk_ingredient_seasons_created_by_users_id_fk` FOREIGN KEY (`created_by`) REFERENCES `users`(`id`),
	CONSTRAINT `fk_ingredient_seasons_updated_by_users_id_fk` FOREIGN KEY (`updated_by`) REFERENCES `users`(`id`),
	CONSTRAINT `fk_ingredient_seasons_deleted_by_users_id_fk` FOREIGN KEY (`deleted_by`) REFERENCES `users`(`id`)
);
--> statement-breakpoint
CREATE TABLE `ingredient_units` (
	`id` text PRIMARY KEY,
	`name` text NOT NULL,
	`abbreviation` text NOT NULL,
	`type` text NOT NULL,
	`created_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')) NOT NULL,
	`created_by` text NOT NULL,
	`updated_at` text,
	`updated_by` text,
	`deleted_at` text,
	`deleted_by` text,
	CONSTRAINT `fk_ingredient_units_created_by_users_id_fk` FOREIGN KEY (`created_by`) REFERENCES `users`(`id`),
	CONSTRAINT `fk_ingredient_units_updated_by_users_id_fk` FOREIGN KEY (`updated_by`) REFERENCES `users`(`id`),
	CONSTRAINT `fk_ingredient_units_deleted_by_users_id_fk` FOREIGN KEY (`deleted_by`) REFERENCES `users`(`id`)
);
--> statement-breakpoint
CREATE TABLE `ingredients` (
	`id` text PRIMARY KEY,
	`name` text NOT NULL UNIQUE,
	`description` text,
	`has_seasons` integer DEFAULT true NOT NULL,
	`last_verified_at` text,
	`created_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')) NOT NULL,
	`created_by` text NOT NULL,
	`updated_at` text,
	`updated_by` text,
	`deleted_at` text,
	`deleted_by` text,
	CONSTRAINT `fk_ingredients_created_by_users_id_fk` FOREIGN KEY (`created_by`) REFERENCES `users`(`id`),
	CONSTRAINT `fk_ingredients_updated_by_users_id_fk` FOREIGN KEY (`updated_by`) REFERENCES `users`(`id`),
	CONSTRAINT `fk_ingredients_deleted_by_users_id_fk` FOREIGN KEY (`deleted_by`) REFERENCES `users`(`id`)
);
--> statement-breakpoint
CREATE TABLE `recipe_cooking_methods` (
	`id` text PRIMARY KEY,
	`recipe_section_id` text NOT NULL,
	`name` text NOT NULL,
	`order` integer NOT NULL,
	`created_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')) NOT NULL,
	`created_by` text NOT NULL,
	`updated_at` text,
	`updated_by` text,
	`deleted_at` text,
	`deleted_by` text,
	CONSTRAINT `fk_recipe_cooking_methods_recipe_section_id_recipe_sections_id_fk` FOREIGN KEY (`recipe_section_id`) REFERENCES `recipe_sections`(`id`) ON DELETE CASCADE,
	CONSTRAINT `fk_recipe_cooking_methods_created_by_users_id_fk` FOREIGN KEY (`created_by`) REFERENCES `users`(`id`),
	CONSTRAINT `fk_recipe_cooking_methods_updated_by_users_id_fk` FOREIGN KEY (`updated_by`) REFERENCES `users`(`id`),
	CONSTRAINT `fk_recipe_cooking_methods_deleted_by_users_id_fk` FOREIGN KEY (`deleted_by`) REFERENCES `users`(`id`)
);
--> statement-breakpoint
CREATE TABLE `recipe_ingredients` (
	`id` text PRIMARY KEY,
	`recipe_section_id` text NOT NULL,
	`raw` text,
	`ingredient_id` text,
	`quantity` real,
	`unit_id` text,
	`preparation` text,
	`modifier` text,
	`order` integer NOT NULL,
	`created_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')) NOT NULL,
	`created_by` text NOT NULL,
	`updated_at` text,
	`updated_by` text,
	`deleted_at` text,
	`deleted_by` text,
	CONSTRAINT `fk_recipe_ingredients_recipe_section_id_recipe_sections_id_fk` FOREIGN KEY (`recipe_section_id`) REFERENCES `recipe_sections`(`id`) ON DELETE CASCADE,
	CONSTRAINT `fk_recipe_ingredients_ingredient_id_ingredients_id_fk` FOREIGN KEY (`ingredient_id`) REFERENCES `ingredients`(`id`),
	CONSTRAINT `fk_recipe_ingredients_unit_id_ingredient_units_id_fk` FOREIGN KEY (`unit_id`) REFERENCES `ingredient_units`(`id`),
	CONSTRAINT `fk_recipe_ingredients_created_by_users_id_fk` FOREIGN KEY (`created_by`) REFERENCES `users`(`id`),
	CONSTRAINT `fk_recipe_ingredients_updated_by_users_id_fk` FOREIGN KEY (`updated_by`) REFERENCES `users`(`id`),
	CONSTRAINT `fk_recipe_ingredients_deleted_by_users_id_fk` FOREIGN KEY (`deleted_by`) REFERENCES `users`(`id`)
);
--> statement-breakpoint
CREATE TABLE `recipe_instructions` (
	`id` text PRIMARY KEY,
	`recipe_cooking_method_id` text NOT NULL,
	`step_number` integer NOT NULL,
	`instruction` text NOT NULL,
	`created_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')) NOT NULL,
	`created_by` text NOT NULL,
	`updated_at` text,
	`updated_by` text,
	`deleted_at` text,
	`deleted_by` text,
	CONSTRAINT `fk_recipe_instructions_recipe_cooking_method_id_recipe_cooking_methods_id_fk` FOREIGN KEY (`recipe_cooking_method_id`) REFERENCES `recipe_cooking_methods`(`id`) ON DELETE CASCADE,
	CONSTRAINT `fk_recipe_instructions_created_by_users_id_fk` FOREIGN KEY (`created_by`) REFERENCES `users`(`id`),
	CONSTRAINT `fk_recipe_instructions_updated_by_users_id_fk` FOREIGN KEY (`updated_by`) REFERENCES `users`(`id`),
	CONSTRAINT `fk_recipe_instructions_deleted_by_users_id_fk` FOREIGN KEY (`deleted_by`) REFERENCES `users`(`id`)
);
--> statement-breakpoint
CREATE TABLE `recipe_scrape_attempts` (
	`id` text PRIMARY KEY,
	`recipe_scrape_id` text NOT NULL,
	`source` text DEFAULT 'api' NOT NULL,
	`workflow_instance_id` text,
	`status` text NOT NULL,
	`status_text` text,
	`app_version` text,
	`created_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')) NOT NULL,
	`created_by` text NOT NULL,
	CONSTRAINT `fk_recipe_scrape_attempts_recipe_scrape_id_recipe_scrapes_id_fk` FOREIGN KEY (`recipe_scrape_id`) REFERENCES `recipe_scrapes`(`id`) ON DELETE CASCADE,
	CONSTRAINT `fk_recipe_scrape_attempts_created_by_users_id_fk` FOREIGN KEY (`created_by`) REFERENCES `users`(`id`)
);
--> statement-breakpoint
CREATE TABLE `recipe_scrapes` (
	`id` text PRIMARY KEY,
	`user_id` text NOT NULL,
	`body_size` integer NOT NULL,
	`status` text DEFAULT 'SCRAPED' NOT NULL,
	`recipe_id` text,
	`status_text` text,
	`created_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')) NOT NULL,
	`created_by` text NOT NULL,
	`updated_at` text,
	`updated_by` text,
	`deleted_at` text,
	`deleted_by` text,
	CONSTRAINT `fk_recipe_scrapes_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE,
	CONSTRAINT `fk_recipe_scrapes_recipe_id_recipes_id_fk` FOREIGN KEY (`recipe_id`) REFERENCES `recipes`(`id`) ON DELETE SET NULL,
	CONSTRAINT `fk_recipe_scrapes_created_by_users_id_fk` FOREIGN KEY (`created_by`) REFERENCES `users`(`id`),
	CONSTRAINT `fk_recipe_scrapes_updated_by_users_id_fk` FOREIGN KEY (`updated_by`) REFERENCES `users`(`id`),
	CONSTRAINT `fk_recipe_scrapes_deleted_by_users_id_fk` FOREIGN KEY (`deleted_by`) REFERENCES `users`(`id`)
);
--> statement-breakpoint
CREATE TABLE `recipe_sections` (
	`id` text PRIMARY KEY,
	`recipe_id` text NOT NULL,
	`title` text,
	`order` integer NOT NULL,
	`created_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')) NOT NULL,
	`created_by` text NOT NULL,
	`updated_at` text,
	`updated_by` text,
	`deleted_at` text,
	`deleted_by` text,
	CONSTRAINT `fk_recipe_sections_recipe_id_recipes_id_fk` FOREIGN KEY (`recipe_id`) REFERENCES `recipes`(`id`) ON DELETE CASCADE,
	CONSTRAINT `fk_recipe_sections_created_by_users_id_fk` FOREIGN KEY (`created_by`) REFERENCES `users`(`id`),
	CONSTRAINT `fk_recipe_sections_updated_by_users_id_fk` FOREIGN KEY (`updated_by`) REFERENCES `users`(`id`),
	CONSTRAINT `fk_recipe_sections_deleted_by_users_id_fk` FOREIGN KEY (`deleted_by`) REFERENCES `users`(`id`)
);
--> statement-breakpoint
CREATE TABLE `recipe_uploads` (
	`id` text PRIMARY KEY,
	`user_id` text NOT NULL,
	`original_filename` text NOT NULL,
	`mime_type` text NOT NULL,
	`file_size` integer NOT NULL,
	`status` text DEFAULT 'UPLOADED' NOT NULL,
	`created_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')) NOT NULL,
	`created_by` text NOT NULL,
	`updated_at` text,
	`updated_by` text,
	`deleted_at` text,
	`deleted_by` text,
	CONSTRAINT `fk_recipe_uploads_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE,
	CONSTRAINT `fk_recipe_uploads_created_by_users_id_fk` FOREIGN KEY (`created_by`) REFERENCES `users`(`id`),
	CONSTRAINT `fk_recipe_uploads_updated_by_users_id_fk` FOREIGN KEY (`updated_by`) REFERENCES `users`(`id`),
	CONSTRAINT `fk_recipe_uploads_deleted_by_users_id_fk` FOREIGN KEY (`deleted_by`) REFERENCES `users`(`id`)
);
--> statement-breakpoint
CREATE TABLE `recipes` (
	`id` text PRIMARY KEY,
	`author_id` text NOT NULL,
	`title` text NOT NULL,
	`description` text,
	`source` text,
	`servings` integer,
	`prep_time` integer,
	`cook_time` integer,
	`cover_image_id` text,
	`created_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')) NOT NULL,
	`created_by` text NOT NULL,
	`updated_at` text,
	`updated_by` text,
	`deleted_at` text,
	`deleted_by` text,
	CONSTRAINT `fk_recipes_author_id_users_id_fk` FOREIGN KEY (`author_id`) REFERENCES `users`(`id`) ON DELETE CASCADE,
	CONSTRAINT `fk_recipes_cover_image_id_images_id_fk` FOREIGN KEY (`cover_image_id`) REFERENCES `images`(`id`),
	CONSTRAINT `fk_recipes_created_by_users_id_fk` FOREIGN KEY (`created_by`) REFERENCES `users`(`id`),
	CONSTRAINT `fk_recipes_updated_by_users_id_fk` FOREIGN KEY (`updated_by`) REFERENCES `users`(`id`),
	CONSTRAINT `fk_recipes_deleted_by_users_id_fk` FOREIGN KEY (`deleted_by`) REFERENCES `users`(`id`)
);
--> statement-breakpoint
CREATE TABLE `seasonal_ingredients` (
	`id` text PRIMARY KEY,
	`ingredient_id` text NOT NULL,
	`season_id` text NOT NULL,
	`notes` text,
	`created_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')) NOT NULL,
	`created_by` text NOT NULL,
	`updated_at` text,
	`updated_by` text,
	`deleted_at` text,
	`deleted_by` text,
	CONSTRAINT `fk_seasonal_ingredients_ingredient_id_ingredients_id_fk` FOREIGN KEY (`ingredient_id`) REFERENCES `ingredients`(`id`) ON DELETE CASCADE,
	CONSTRAINT `fk_seasonal_ingredients_season_id_seasons_id_fk` FOREIGN KEY (`season_id`) REFERENCES `seasons`(`id`) ON DELETE CASCADE,
	CONSTRAINT `fk_seasonal_ingredients_created_by_users_id_fk` FOREIGN KEY (`created_by`) REFERENCES `users`(`id`),
	CONSTRAINT `fk_seasonal_ingredients_updated_by_users_id_fk` FOREIGN KEY (`updated_by`) REFERENCES `users`(`id`),
	CONSTRAINT `fk_seasonal_ingredients_deleted_by_users_id_fk` FOREIGN KEY (`deleted_by`) REFERENCES `users`(`id`)
);
--> statement-breakpoint
CREATE TABLE `seasons` (
	`id` text PRIMARY KEY,
	`name` text NOT NULL,
	`description` text,
	`country` text NOT NULL,
	`region` text,
	`start_month` integer NOT NULL,
	`end_month` integer NOT NULL,
	`notes` text,
	`created_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')) NOT NULL,
	`created_by` text NOT NULL,
	`updated_at` text,
	`updated_by` text,
	`deleted_at` text,
	`deleted_by` text,
	CONSTRAINT `fk_seasons_created_by_users_id_fk` FOREIGN KEY (`created_by`) REFERENCES `users`(`id`),
	CONSTRAINT `fk_seasons_updated_by_users_id_fk` FOREIGN KEY (`updated_by`) REFERENCES `users`(`id`),
	CONSTRAINT `fk_seasons_deleted_by_users_id_fk` FOREIGN KEY (`deleted_by`) REFERENCES `users`(`id`)
);
--> statement-breakpoint
CREATE TABLE `users` (
	`id` text PRIMARY KEY,
	`username` text NOT NULL,
	`role` text DEFAULT 'BASIC' NOT NULL,
	`created_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')) NOT NULL,
	`created_by` text,
	`updated_at` text,
	`updated_by` text,
	`deleted_at` text,
	`deleted_by` text,
	CONSTRAINT `fk_users_created_by_users_id_fk` FOREIGN KEY (`created_by`) REFERENCES `users`(`id`),
	CONSTRAINT `fk_users_updated_by_users_id_fk` FOREIGN KEY (`updated_by`) REFERENCES `users`(`id`),
	CONSTRAINT `fk_users_deleted_by_users_id_fk` FOREIGN KEY (`deleted_by`) REFERENCES `users`(`id`)
);
--> statement-breakpoint
CREATE TABLE `verifications` (
	`id` text PRIMARY KEY,
	`ingredient_id` text,
	`ingredient_season_id` text,
	`created_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')) NOT NULL,
	`created_by` text NOT NULL,
	`updated_at` text,
	`updated_by` text,
	`deleted_at` text,
	`deleted_by` text,
	CONSTRAINT `fk_verifications_ingredient_id_ingredients_id_fk` FOREIGN KEY (`ingredient_id`) REFERENCES `ingredients`(`id`) ON DELETE CASCADE,
	CONSTRAINT `fk_verifications_ingredient_season_id_ingredient_seasons_id_fk` FOREIGN KEY (`ingredient_season_id`) REFERENCES `ingredient_seasons`(`id`) ON DELETE CASCADE,
	CONSTRAINT `fk_verifications_created_by_users_id_fk` FOREIGN KEY (`created_by`) REFERENCES `users`(`id`),
	CONSTRAINT `fk_verifications_updated_by_users_id_fk` FOREIGN KEY (`updated_by`) REFERENCES `users`(`id`),
	CONSTRAINT `fk_verifications_deleted_by_users_id_fk` FOREIGN KEY (`deleted_by`) REFERENCES `users`(`id`),
	CONSTRAINT "verifications_ingredient_or_season_required" CHECK("ingredient_id" IS NOT NULL OR "ingredient_season_id" IS NOT NULL)
);
--> statement-breakpoint
CREATE INDEX `api_keys_user_id_idx` ON `api_keys` (`user_id`);--> statement-breakpoint
CREATE INDEX `credentials_user_id_idx` ON `credentials` (`user_id`);--> statement-breakpoint
CREATE INDEX `credentials_credential_id_idx` ON `credentials` (`credential_id`);--> statement-breakpoint
CREATE INDEX `credentials_user_credential_idx` ON `credentials` (`user_id`,`credential_id`);--> statement-breakpoint
CREATE INDEX `images_image_type_id_idx` ON `images` (`image_type_id`);--> statement-breakpoint
CREATE INDEX `ingredient_seasons_ingredient_id_idx` ON `ingredient_seasons` (`ingredient_id`);--> statement-breakpoint
CREATE INDEX `ingredient_seasons_growing_zone_id_idx` ON `ingredient_seasons` (`growing_zone_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `ingredient_seasons_ingredient_id_growing_zone_id_unique` ON `ingredient_seasons` (`ingredient_id`,`growing_zone_id`) WHERE "deleted_at" IS NULL;--> statement-breakpoint
CREATE INDEX `recipe_cooking_methods_section_id_idx` ON `recipe_cooking_methods` (`recipe_section_id`);--> statement-breakpoint
CREATE INDEX `recipe_cooking_methods_section_id_name_idx` ON `recipe_cooking_methods` (`recipe_section_id`,`name`);--> statement-breakpoint
CREATE UNIQUE INDEX `recipe_cooking_methods_recipe_section_id_name_unique` ON `recipe_cooking_methods` (`recipe_section_id`,`name`) WHERE "deleted_at" IS NULL;--> statement-breakpoint
CREATE INDEX `recipe_cooking_methods_section_id_order_idx` ON `recipe_cooking_methods` (`recipe_section_id`,`order`);--> statement-breakpoint
CREATE UNIQUE INDEX `recipe_cooking_methods_recipe_section_id_order_unique` ON `recipe_cooking_methods` (`recipe_section_id`,`order`) WHERE "deleted_at" IS NULL;--> statement-breakpoint
CREATE INDEX `recipe_ingredients_section_id_idx` ON `recipe_ingredients` (`recipe_section_id`);--> statement-breakpoint
CREATE INDEX `recipe_ingredients_ingredient_id_idx` ON `recipe_ingredients` (`ingredient_id`);--> statement-breakpoint
CREATE INDEX `recipe_ingredients_section_id_order_idx` ON `recipe_ingredients` (`recipe_section_id`,`order`);--> statement-breakpoint
CREATE INDEX `recipe_instructions_cooking_method_id_idx` ON `recipe_instructions` (`recipe_cooking_method_id`);--> statement-breakpoint
CREATE INDEX `recipe_instructions_cooking_method_id_step_idx` ON `recipe_instructions` (`recipe_cooking_method_id`,`step_number`);--> statement-breakpoint
CREATE UNIQUE INDEX `recipe_instructions_recipe_cooking_method_id_step_number_unique` ON `recipe_instructions` (`recipe_cooking_method_id`,`step_number`) WHERE "deleted_at" IS NULL;--> statement-breakpoint
CREATE INDEX `recipe_scrape_attempts_scrape_id_idx` ON `recipe_scrape_attempts` (`recipe_scrape_id`);--> statement-breakpoint
CREATE INDEX `recipe_scrape_attempts_status_idx` ON `recipe_scrape_attempts` (`status`);--> statement-breakpoint
CREATE INDEX `recipe_scrapes_user_id_idx` ON `recipe_scrapes` (`user_id`);--> statement-breakpoint
CREATE INDEX `recipe_sections_recipe_id_idx` ON `recipe_sections` (`recipe_id`);--> statement-breakpoint
CREATE INDEX `recipe_sections_recipe_id_order_idx` ON `recipe_sections` (`recipe_id`,`order`);--> statement-breakpoint
CREATE UNIQUE INDEX `recipe_sections_recipe_id_order_unique` ON `recipe_sections` (`recipe_id`,`order`) WHERE "deleted_at" IS NULL;--> statement-breakpoint
CREATE INDEX `recipe_uploads_user_id_idx` ON `recipe_uploads` (`user_id`);--> statement-breakpoint
CREATE INDEX `recipes_author_id_idx` ON `recipes` (`author_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `recipes_source_unique` ON `recipes` (`source`) WHERE "source" IS NOT NULL;--> statement-breakpoint
CREATE INDEX `seasonal_ingredients_ingredient_id_idx` ON `seasonal_ingredients` (`ingredient_id`);--> statement-breakpoint
CREATE INDEX `seasonal_ingredients_season_id_idx` ON `seasonal_ingredients` (`season_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `seasonal_ingredients_ingredient_season_unique` ON `seasonal_ingredients` (`ingredient_id`,`season_id`);--> statement-breakpoint
CREATE INDEX `seasons_country_idx` ON `seasons` (`country`);--> statement-breakpoint
CREATE INDEX `seasons_region_idx` ON `seasons` (`region`);--> statement-breakpoint
CREATE INDEX `seasons_country_region_idx` ON `seasons` (`country`,`region`);--> statement-breakpoint
CREATE UNIQUE INDEX `users_username_idx` ON `users` (`username`);--> statement-breakpoint
CREATE INDEX `verifications_ingredient_id_idx` ON `verifications` (`ingredient_id`);--> statement-breakpoint
CREATE INDEX `verifications_ingredient_season_id_idx` ON `verifications` (`ingredient_season_id`);