-- Phase 5: Paid Advertising (Advertiser, AdCampaign, AdCreative, AdPlacement, ProofOfPlay)

CREATE TABLE IF NOT EXISTS `Advertiser` (
  `id`             VARCHAR(191) NOT NULL,
  `tenantId`       VARCHAR(191) NOT NULL,
  `name`           VARCHAR(191) NOT NULL,
  `contactName`    VARCHAR(191) NOT NULL DEFAULT '',
  `contactEmail`   VARCHAR(191) NOT NULL DEFAULT '',
  `contactPhone`   VARCHAR(191) NOT NULL DEFAULT '',
  `billingAddress` TEXT         NOT NULL,
  `createdAt`      DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt`      DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  INDEX `Advertiser_tenantId_idx` (`tenantId`),
  CONSTRAINT `Advertiser_tenantId_fkey`
    FOREIGN KEY (`tenantId`) REFERENCES `Tenant`(`id`) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `AdCampaign` (
  `id`           VARCHAR(191) NOT NULL,
  `tenantId`     VARCHAR(191) NOT NULL,
  `advertiserId` VARCHAR(191) NOT NULL,
  `name`         VARCHAR(191) NOT NULL,
  `budgetCents`  INTEGER      NOT NULL DEFAULT 0,
  `currency`     VARCHAR(191) NOT NULL DEFAULT 'IDR',
  `status`       VARCHAR(191) NOT NULL DEFAULT 'active',
  `createdAt`    DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt`    DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  INDEX `AdCampaign_tenantId_idx` (`tenantId`),
  INDEX `AdCampaign_advertiserId_idx` (`advertiserId`),
  CONSTRAINT `AdCampaign_tenantId_fkey`
    FOREIGN KEY (`tenantId`) REFERENCES `Tenant`(`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `AdCampaign_advertiserId_fkey`
    FOREIGN KEY (`advertiserId`) REFERENCES `Advertiser`(`id`) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `AdCreative` (
  `id`          VARCHAR(191) NOT NULL,
  `tenantId`    VARCHAR(191) NOT NULL,
  `campaignId`  VARCHAR(191) NOT NULL,
  `name`        VARCHAR(191) NOT NULL,
  `mediaId`     VARCHAR(191) NULL,
  `widgetKey`   VARCHAR(191) NOT NULL DEFAULT 'image',
  `configJson`  LONGTEXT     NOT NULL,
  `durationSec` INTEGER      NOT NULL DEFAULT 15,
  `createdAt`   DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt`   DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  INDEX `AdCreative_tenantId_idx` (`tenantId`),
  INDEX `AdCreative_campaignId_idx` (`campaignId`),
  CONSTRAINT `AdCreative_tenantId_fkey`
    FOREIGN KEY (`tenantId`) REFERENCES `Tenant`(`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `AdCreative_campaignId_fkey`
    FOREIGN KEY (`campaignId`) REFERENCES `AdCampaign`(`id`) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `AdPlacement` (
  `id`                VARCHAR(191) NOT NULL,
  `tenantId`          VARCHAR(191) NOT NULL,
  `campaignId`        VARCHAR(191) NOT NULL,
  `creativeId`        VARCHAR(191) NOT NULL,
  `targetType`        VARCHAR(191) NOT NULL DEFAULT 'ALL',
  `targetId`          VARCHAR(191) NULL,
  `layoutId`          VARCHAR(191) NULL,
  `zoneId`            VARCHAR(191) NULL,
  `startDate`         VARCHAR(191) NOT NULL,
  `endDate`           VARCHAR(191) NOT NULL,
  `daysOfWeekJson`    TEXT         NOT NULL,
  `timeSlotsJson`     TEXT         NOT NULL,
  `durationSec`       INTEGER      NOT NULL DEFAULT 15,
  `frequency`         INTEGER      NOT NULL DEFAULT 1,
  `rotationRule`      VARCHAR(191) NOT NULL DEFAULT 'EVERY_N_ITEMS',
  `priority`          INTEGER      NOT NULL DEFAULT 10,
  `pricePerPlayCents` INTEGER      NOT NULL DEFAULT 0,
  `flatPriceCents`    INTEGER      NOT NULL DEFAULT 0,
  `status`            VARCHAR(191) NOT NULL DEFAULT 'draft',
  `approvalStatus`    VARCHAR(191) NOT NULL DEFAULT 'DRAFT',
  `createdAt`         DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt`         DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  INDEX `AdPlacement_tenantId_status_approvalStatus_idx` (`tenantId`, `status`, `approvalStatus`),
  INDEX `AdPlacement_startDate_endDate_idx` (`startDate`, `endDate`),
  CONSTRAINT `AdPlacement_tenantId_fkey`
    FOREIGN KEY (`tenantId`) REFERENCES `Tenant`(`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `AdPlacement_campaignId_fkey`
    FOREIGN KEY (`campaignId`) REFERENCES `AdCampaign`(`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `AdPlacement_creativeId_fkey`
    FOREIGN KEY (`creativeId`) REFERENCES `AdCreative`(`id`) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `ProofOfPlay` (
  `id`             VARCHAR(191) NOT NULL,
  `eventId`        VARCHAR(191) NOT NULL,
  `tenantId`       VARCHAR(191) NOT NULL,
  `screenId`       VARCHAR(191) NOT NULL,
  `placementId`    VARCHAR(191) NULL,
  `creativeId`     VARCHAR(191) NULL,
  `playlistItemId` VARCHAR(191) NULL,
  `zoneId`         VARCHAR(191) NULL,
  `playedAt`       DATETIME(3)  NOT NULL,
  `durationSec`    INTEGER      NOT NULL DEFAULT 0,
  `billableCents`  INTEGER      NOT NULL DEFAULT 0,
  `createdAt`      DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  UNIQUE INDEX `ProofOfPlay_eventId_key` (`eventId`),
  INDEX `ProofOfPlay_tenantId_playedAt_idx` (`tenantId`, `playedAt`),
  INDEX `ProofOfPlay_placementId_playedAt_idx` (`placementId`, `playedAt`),
  INDEX `ProofOfPlay_screenId_playedAt_idx` (`screenId`, `playedAt`),
  CONSTRAINT `ProofOfPlay_tenantId_fkey`
    FOREIGN KEY (`tenantId`) REFERENCES `Tenant`(`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `ProofOfPlay_placementId_fkey`
    FOREIGN KEY (`placementId`) REFERENCES `AdPlacement`(`id`) ON DELETE SET NULL ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
