-- Phase 7: Screen.lastAlertedAt and AlertEvent

ALTER TABLE `Screen`
  ADD COLUMN `lastAlertedAt` DATETIME(3) NULL;

CREATE TABLE IF NOT EXISTS `AlertEvent` (
  `id`               VARCHAR(191) NOT NULL,
  `tenantId`         VARCHAR(191) NOT NULL,
  `screenId`         VARCHAR(191) NOT NULL,
  `type`             VARCHAR(191) NOT NULL DEFAULT 'SCREEN_OFFLINE',
  `severity`         VARCHAR(191) NOT NULL DEFAULT 'CRITICAL',
  `message`          TEXT         NOT NULL,
  `channelsSent`     TEXT         NOT NULL,
  `acknowledgedAt`   DATETIME(3)  NULL,
  `acknowledgedById` VARCHAR(191) NULL,
  `createdAt`        DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  INDEX `AlertEvent_tenantId_createdAt_idx` (`tenantId`, `createdAt`),
  INDEX `AlertEvent_screenId_createdAt_idx` (`screenId`, `createdAt`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
