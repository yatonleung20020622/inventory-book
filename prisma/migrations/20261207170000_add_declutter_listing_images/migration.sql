-- CreateTable
CREATE TABLE `declutter_listing_images` (
    `id` VARCHAR(191) NOT NULL,
    `listingId` VARCHAR(191) NOT NULL,
    `object_key` VARCHAR(191) NOT NULL,
    `file_name` VARCHAR(191) NOT NULL,
    `content_type` VARCHAR(191) NOT NULL,
    `size_bytes` INTEGER NOT NULL,
    `sort_order` INTEGER NOT NULL DEFAULT 0,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `declutter_listing_images_listingId_idx`(`listingId`),
    INDEX `declutter_listing_images_sort_order_idx`(`sort_order`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `declutter_listing_images` ADD CONSTRAINT `declutter_listing_images_listingId_fkey` FOREIGN KEY (`listingId`) REFERENCES `declutter_listings`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
