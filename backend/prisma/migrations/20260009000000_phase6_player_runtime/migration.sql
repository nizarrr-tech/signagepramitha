-- Phase 6: Screen currentPlayingJson and PlayerErrorLog

ALTER TABLE `Screen`
  ADD COLUMN `currentPlayingJson` TEXT NULL;

CREATE TABLE IF NOT EXISTS `PlayerErrorLog` (
  `id`        VARCHAR(191) NOT NULL,
  `tenantId`  VARCHAR(191) NOT NULL,
  `screenId`  VARCHAR(191) NOT NULL,
  `message`   TEXT         NOT NULL,
  `stack`     TEXT         NULL,
  `context`   TEXT         NULL,
  `createdAt` DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  INDEX `PlayerErrorLog_tenantId_createdAt_idx` (`tenantId`, `createdAt`),
  INDEX `PlayerErrorLog_screenId_createdAt_idx` (`screenId`, `createdAt`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
