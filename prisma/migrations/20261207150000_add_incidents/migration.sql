-- CreateTable
CREATE TABLE `incidents` (
    `id` VARCHAR(191) NOT NULL,
    `title` VARCHAR(191) NOT NULL,
    `description` TEXT NOT NULL,
    `precision` ENUM('YEAR', 'YEAR_MONTH', 'DATE') NOT NULL,
    `year` INTEGER NOT NULL,
    `month` INTEGER NULL,
    `day` INTEGER NULL,
    `occursOn` VARCHAR(191) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `incidents_occursOn_idx`(`occursOn`),
    INDEX `incidents_precision_idx`(`precision`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
