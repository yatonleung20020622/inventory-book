-- CreateTable
CREATE TABLE `travel_plan_images` (
    `id` VARCHAR(191) NOT NULL,
    `planId` VARCHAR(191) NOT NULL,
    `object_key` VARCHAR(191) NOT NULL,
    `file_name` VARCHAR(191) NOT NULL,
    `content_type` VARCHAR(191) NOT NULL,
    `size_bytes` INTEGER NOT NULL,
    `sort_order` INTEGER NOT NULL DEFAULT 0,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `travel_plan_images_planId_idx`(`planId`),
    INDEX `travel_plan_images_sort_order_idx`(`sort_order`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `travel_plan_images` ADD CONSTRAINT `travel_plan_images_planId_fkey` FOREIGN KEY (`planId`) REFERENCES `travel_plans`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
