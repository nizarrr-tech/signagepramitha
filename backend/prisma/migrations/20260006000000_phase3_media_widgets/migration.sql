-- Phase 3: Extend MediaResource and add WidgetCache

ALTER TABLE `MediaResource`
  ADD COLUMN `originalName` VARCHAR(191) NOT NULL DEFAULT '',
  ADD COLUMN `thumbnailUrl` TEXT NULL,
  ADD COLUMN `mimeType` VARCHAR(191) NOT NULL DEFAULT '',
  ADD COLUMN `sizeBytes` INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN `width` INTEGER NULL,
  ADD COLUMN `height` INTEGER NULL,
  ADD COLUMN `folder` VARCHAR(191) NOT NULL DEFAULT 'root',
  ADD COLUMN `tags` TEXT NOT NULL,
  ADD COLUMN `metadataJson` TEXT NULL,
  ADD COLUMN `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  ADD INDEX `MediaResource_tenantId_folder_idx` (`tenantId`, `folder`),
  ADD INDEX `MediaResource_tenantId_type_idx` (`tenantId`, `type`);

UPDATE `MediaResource` SET `tags` = '[]' WHERE `tags` = '' OR `tags` IS NULL;

CREATE TABLE IF NOT EXISTS `WidgetCache` (
  `id`          VARCHAR(191) NOT NULL,
  `tenantId`    VARCHAR(191) NULL,
  `widgetKey`   VARCHAR(191) NOT NULL,
  `cacheKey`    VARCHAR(191) NOT NULL,
  `payloadJson` LONGTEXT     NOT NULL,
  `expiresAt`   DATETIME(3)  NOT NULL,
  `updatedAt`   DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  UNIQUE INDEX `WidgetCache_tenantId_widgetKey_cacheKey_key` (`tenantId`, `widgetKey`, `cacheKey`),
  INDEX `WidgetCache_expiresAt_idx` (`expiresAt`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
