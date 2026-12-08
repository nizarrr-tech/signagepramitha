-- Phase 4: Playlists, PlaylistItem, EmergencyOverride, Layout.publishedZonesJson

ALTER TABLE `Layout`
  ADD COLUMN `publishedZonesJson` LONGTEXT NULL;

UPDATE `Layout` SET `publishedZonesJson` = `zonesJson` WHERE `status` = 'PUBLISHED' AND `publishedZonesJson` IS NULL;

CREATE TABLE IF NOT EXISTS `Playlist` (
  `id`                    VARCHAR(191) NOT NULL,
  `tenantId`              VARCHAR(191) NOT NULL,
  `name`                  VARCHAR(191) NOT NULL,
  `description`           VARCHAR(191) NOT NULL DEFAULT '',
  `loop`                  TINYINT(1)   NOT NULL DEFAULT 1,
  `defaultTransition`     VARCHAR(191) NOT NULL DEFAULT 'fade',
  `fallbackWidgetKey`     VARCHAR(191) NULL,
  `fallbackConfigJson`    TEXT         NULL,
  `scheduleJson`          TEXT         NULL,
  `status`                VARCHAR(191) NOT NULL DEFAULT 'DRAFT',
  `publishedSnapshotJson` LONGTEXT     NULL,
  `createdAt`             DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt`             DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  INDEX `Playlist_tenantId_idx` (`tenantId`),
  INDEX `Playlist_status_idx` (`status`),
  CONSTRAINT `Playlist_tenantId_fkey`
    FOREIGN KEY (`tenantId`) REFERENCES `Tenant`(`id`) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `PlaylistItem` (
  `id`           VARCHAR(191) NOT NULL,
  `playlistId`   VARCHAR(191) NOT NULL,
  `orderIndex`   INTEGER      NOT NULL DEFAULT 0,
  `widgetKey`    VARCHAR(191) NOT NULL,
  `configJson`   LONGTEXT     NOT NULL,
  `durationSec`  INTEGER      NOT NULL DEFAULT 10,
  `transition`   VARCHAR(191) NOT NULL DEFAULT 'fade',
  `scheduleJson` TEXT         NULL,
  `isEnabled`    TINYINT(1)   NOT NULL DEFAULT 1,
  `createdAt`    DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt`    DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  INDEX `PlaylistItem_playlistId_orderIndex_idx` (`playlistId`, `orderIndex`),
  CONSTRAINT `PlaylistItem_playlistId_fkey`
    FOREIGN KEY (`playlistId`) REFERENCES `Playlist`(`id`) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `EmergencyOverride` (
  `id`          VARCHAR(191) NOT NULL,
  `tenantId`    VARCHAR(191) NOT NULL,
  `title`       VARCHAR(191) NOT NULL,
  `targetType`  VARCHAR(191) NOT NULL DEFAULT 'ALL',
  `targetId`    VARCHAR(191) NULL,
  `widgetKey`   VARCHAR(191) NOT NULL DEFAULT 'text',
  `configJson`  LONGTEXT     NOT NULL,
  `priority`    INTEGER      NOT NULL DEFAULT 100,
  `startsAt`    DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `expiresAt`   DATETIME(3)  NOT NULL,
  `isActive`    TINYINT(1)   NOT NULL DEFAULT 1,
  `createdById` VARCHAR(191) NULL,
  `createdAt`   DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  INDEX `EmergencyOverride_tenantId_isActive_expiresAt_idx` (`tenantId`, `isActive`, `expiresAt`),
  CONSTRAINT `EmergencyOverride_tenantId_fkey`
    FOREIGN KEY (`tenantId`) REFERENCES `Tenant`(`id`) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
