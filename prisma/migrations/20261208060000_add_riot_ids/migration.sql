-- CreateTable
CREATE TABLE `riot_api_config` (
    `id` VARCHAR(191) NOT NULL DEFAULT 'default',
    `api_key` TEXT NOT NULL,
    `updatedAt` DATETIME(3) NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `riot_ids` (
    `id` VARCHAR(191) NOT NULL,
    `game_name` VARCHAR(191) NOT NULL,
    `tag_line` VARCHAR(191) NOT NULL,
    `routing_region` VARCHAR(191) NOT NULL DEFAULT 'asia',
    `platform_region` VARCHAR(191) NOT NULL DEFAULT 'sg2',
    `note` TEXT NOT NULL,
    `puuid` VARCHAR(191) NOT NULL DEFAULT '',
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `riot_ids_game_name_tag_line_routing_region_key`(`game_name`, `tag_line`, `routing_region`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
