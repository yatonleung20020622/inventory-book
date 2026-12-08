-- Drop sales modules
ALTER TABLE `SaleListingComment` DROP FOREIGN KEY `SaleListingComment_listingId_fkey`;
ALTER TABLE `SaleListingComment` DROP FOREIGN KEY `SaleListingComment_userId_fkey`;
DROP TABLE `SaleListingComment`;

ALTER TABLE `SaleListing` DROP FOREIGN KEY `SaleListing_itemId_fkey`;
ALTER TABLE `SaleListing` DROP FOREIGN KEY `SaleListing_userId_fkey`;
DROP TABLE `SaleListing`;

-- Dedupe category names before global unique (keep first id per name; rename others)
UPDATE `Category` c
JOIN (
  SELECT `name`, MIN(`id`) AS `keep_id`
  FROM `Category`
  GROUP BY `name`
  HAVING COUNT(*) > 1
) d ON c.`name` = d.`name` AND c.`id` <> d.`keep_id`
SET c.`name` = CONCAT(c.`name`, ' (', LEFT(c.`id`, 8), ')');

-- Drop ownership userId from inventory tables
ALTER TABLE `Item` DROP FOREIGN KEY `Item_userId_fkey`;
DROP INDEX `Item_userId_idx` ON `Item`;
ALTER TABLE `Item` DROP COLUMN `userId`;

ALTER TABLE `item_dispositions` DROP FOREIGN KEY `item_dispositions_userId_fkey`;
DROP INDEX `item_dispositions_userId_idx` ON `item_dispositions`;
ALTER TABLE `item_dispositions` DROP COLUMN `userId`;

ALTER TABLE `ItemLocationChange` DROP FOREIGN KEY `ItemLocationChange_userId_fkey`;
DROP INDEX `ItemLocationChange_userId_idx` ON `ItemLocationChange`;
ALTER TABLE `ItemLocationChange` DROP COLUMN `userId`;

ALTER TABLE `Category` DROP FOREIGN KEY `Category_userId_fkey`;
DROP INDEX `Category_userId_name_key` ON `Category`;
DROP INDEX `Category_userId_idx` ON `Category`;
ALTER TABLE `Category` DROP COLUMN `userId`;
CREATE UNIQUE INDEX `Category_name_key` ON `Category`(`name`);

ALTER TABLE `ItemRelation` DROP FOREIGN KEY `ItemRelation_userId_fkey`;
DROP INDEX `ItemRelation_userId_idx` ON `ItemRelation`;
ALTER TABLE `ItemRelation` DROP COLUMN `userId`;

ALTER TABLE `locations` DROP FOREIGN KEY `locations_userId_fkey`;
DROP INDEX `locations_userId_idx` ON `locations`;
ALTER TABLE `locations` DROP COLUMN `userId`;
