-- Phase 2: Screens, ScreenGroups, DevicePairing, DeviceToken, Layout, LayoutVersion

CREATE TABLE IF NOT EXISTS `Layout` (
  `id`             VARCHAR(191) NOT NULL,
  `tenantId`       VARCHAR(191) NULL,
  `name`           VARCHAR(191) NOT NULL,
  `description`    VARCHAR(191) NOT NULL DEFAULT '',
  `canvasWidth`    INTEGER      NOT NULL DEFAULT 1920,
  `canvasHeight`   INTEGER      NOT NULL DEFAULT 1080,
  `orientation`    VARCHAR(191) NOT NULL DEFAULT 'LANDSCAPE',
  `currentVersion` INTEGER      NOT NULL DEFAULT 1,
  `status`         VARCHAR(191) NOT NULL DEFAULT 'PUBLISHED',
  `isTemplate`     TINYINT(1)   NOT NULL DEFAULT 0,
  `zonesJson`      LONGTEXT     NOT NULL,
  `createdAt`      DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt`      DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  INDEX `Layout_tenantId_idx` (`tenantId`),
  INDEX `Layout_isTemplate_idx` (`isTemplate`),
  CONSTRAINT `Layout_tenantId_fkey`
    FOREIGN KEY (`tenantId`) REFERENCES `Tenant`(`id`) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `LayoutVersion` (
  `id`           VARCHAR(191) NOT NULL,
  `layoutId`     VARCHAR(191) NOT NULL,
  `version`      INTEGER      NOT NULL,
  `zonesJson`    LONGTEXT     NOT NULL,
  `canvasWidth`  INTEGER      NOT NULL DEFAULT 1920,
  `canvasHeight` INTEGER      NOT NULL DEFAULT 1080,
  `orientation`  VARCHAR(191) NOT NULL DEFAULT 'LANDSCAPE',
  `createdById`  VARCHAR(191) NULL,
  `note`         VARCHAR(191) NULL,
  `createdAt`    DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  UNIQUE INDEX `LayoutVersion_layoutId_version_key` (`layoutId`, `version`),
  INDEX `LayoutVersion_layoutId_idx` (`layoutId`),
  CONSTRAINT `LayoutVersion_layoutId_fkey`
    FOREIGN KEY (`layoutId`) REFERENCES `Layout`(`id`) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `ScreenGroup` (
  `id`               VARCHAR(191) NOT NULL,
  `tenantId`         VARCHAR(191) NOT NULL,
  `name`             VARCHAR(191) NOT NULL,
  `description`      VARCHAR(191) NOT NULL DEFAULT '',
  `assignedLayoutId` VARCHAR(191) NULL,
  `isVideoWall`      TINYINT(1)   NOT NULL DEFAULT 0,
  `wallRows`         INTEGER      NOT NULL DEFAULT 1,
  `wallCols`         INTEGER      NOT NULL DEFAULT 1,
  `createdAt`        DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt`        DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  UNIQUE INDEX `ScreenGroup_tenantId_name_key` (`tenantId`, `name`),
  INDEX `ScreenGroup_tenantId_idx` (`tenantId`),
  CONSTRAINT `ScreenGroup_tenantId_fkey`
    FOREIGN KEY (`tenantId`) REFERENCES `Tenant`(`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `ScreenGroup_assignedLayoutId_fkey`
    FOREIGN KEY (`assignedLayoutId`) REFERENCES `Layout`(`id`) ON DELETE SET NULL ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `Screen` (
  `id`               VARCHAR(191) NOT NULL,
  `tenantId`         VARCHAR(191) NOT NULL,
  `groupId`          VARCHAR(191) NULL,
  `assignedLayoutId` VARCHAR(191) NULL,
  `name`             VARCHAR(191) NOT NULL,
  `location`         VARCHAR(191) NOT NULL DEFAULT '',
  `tags`             TEXT         NOT NULL,
  `width`            INTEGER      NOT NULL DEFAULT 1920,
  `height`           INTEGER      NOT NULL DEFAULT 1080,
  `orientation`      VARCHAR(191) NOT NULL DEFAULT 'LANDSCAPE',
  `timezone`         VARCHAR(191) NOT NULL DEFAULT 'Asia/Jakarta',
  `status`           VARCHAR(191) NOT NULL DEFAULT 'UNPAIRED',
  `lastSeenAt`       DATETIME(3)  NULL,
  `appVersion`       VARCHAR(191) NULL,
  `ipAddress`        VARCHAR(45)  NULL,
  `wallRow`          INTEGER      NULL,
  `wallCol`          INTEGER      NULL,
  `bezelPx`          INTEGER      NOT NULL DEFAULT 0,
  `createdAt`        DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt`        DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  INDEX `Screen_tenantId_idx` (`tenantId`),
  INDEX `Screen_groupId_idx` (`groupId`),
  INDEX `Screen_status_idx` (`status`),
  CONSTRAINT `Screen_tenantId_fkey`
    FOREIGN KEY (`tenantId`) REFERENCES `Tenant`(`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `Screen_groupId_fkey`
    FOREIGN KEY (`groupId`) REFERENCES `ScreenGroup`(`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `Screen_assignedLayoutId_fkey`
    FOREIGN KEY (`assignedLayoutId`) REFERENCES `Layout`(`id`) ON DELETE SET NULL ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `DevicePairing` (
  `id`               VARCHAR(191) NOT NULL,
  `code`             VARCHAR(191) NOT NULL,
  `screenId`         VARCHAR(191) NULL,
  `tenantId`         VARCHAR(191) NULL,
  `deviceTokenPlain` TEXT         NULL,
  `status`           VARCHAR(191) NOT NULL DEFAULT 'PENDING',
  `metaJson`         TEXT         NULL,
  `expiresAt`        DATETIME(3)  NOT NULL,
  `claimedAt`        DATETIME(3)  NULL,
  `createdAt`        DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  UNIQUE INDEX `DevicePairing_code_key` (`code`),
  INDEX `DevicePairing_status_idx` (`status`),
  INDEX `DevicePairing_expiresAt_idx` (`expiresAt`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `DeviceToken` (
  `id`         VARCHAR(191) NOT NULL,
  `screenId`   VARCHAR(191) NOT NULL,
  `tenantId`   VARCHAR(191) NOT NULL,
  `tokenHash`  VARCHAR(255) NOT NULL,
  `label`      VARCHAR(191) NOT NULL DEFAULT 'Primary',
  `revokedAt`  DATETIME(3)  NULL,
  `lastUsedAt` DATETIME(3)  NULL,
  `createdAt`  DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  UNIQUE INDEX `DeviceToken_tokenHash_key` (`tokenHash`),
  INDEX `DeviceToken_screenId_idx` (`screenId`),
  INDEX `DeviceToken_tenantId_idx` (`tenantId`),
  CONSTRAINT `DeviceToken_screenId_fkey`
    FOREIGN KEY (`screenId`) REFERENCES `Screen`(`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `DeviceToken_tenantId_fkey`
    FOREIGN KEY (`tenantId`) REFERENCES `Tenant`(`id`) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
