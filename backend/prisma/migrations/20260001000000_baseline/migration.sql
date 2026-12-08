-- Baseline migration — represents the existing database schema as of Phase 1 start.
-- This file was created manually to establish a migration history baseline.
-- The database already contains these tables (created via prisma db push).
-- This migration will be marked as applied via: prisma migrate resolve --applied 20260001000000_baseline

CREATE TABLE IF NOT EXISTS `Client` (
    `id` VARCHAR(191) NOT NULL,
    `description` VARCHAR(191) NOT NULL DEFAULT '',
    `activeTemplateId` VARCHAR(191) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `MediaResource` (
    `id` VARCHAR(191) NOT NULL,
    `filename` VARCHAR(191) NOT NULL,
    `url` TEXT NOT NULL,
    `publicId` VARCHAR(191) NULL,
    `type` VARCHAR(191) NOT NULL,
    `duration` INTEGER NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `SignageContent` (
    `id` VARCHAR(191) NOT NULL,
    `clientId` VARCHAR(191) NOT NULL,
    `videoUrls` TEXT NOT NULL,
    `slideUrls` TEXT NOT NULL,
    `runningText` TEXT NOT NULL,
    `scheduleTable` TEXT NOT NULL,
    `backgroundUrl` TEXT NOT NULL,
    `layoutConfig` TEXT NOT NULL,
    `clinicName` VARCHAR(191) NOT NULL DEFAULT 'Klinik Pramitha',
    `themeColor` VARCHAR(191) NOT NULL DEFAULT '#dc2626',
    `updatedAt` DATETIME(3) NOT NULL,
    UNIQUE INDEX `SignageContent_clientId_key`(`clientId`),
    PRIMARY KEY (`id`),
    CONSTRAINT `SignageContent_clientId_fkey` FOREIGN KEY (`clientId`) REFERENCES `Client`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `QueueSlot` (
    `id` VARCHAR(191) NOT NULL,
    `clientId` VARCHAR(191) NOT NULL,
    `slotNumber` INTEGER NOT NULL,
    `loketName` VARCHAR(191) NOT NULL DEFAULT '',
    `currentNumber` VARCHAR(191) NOT NULL DEFAULT '',
    `updatedAt` DATETIME(3) NOT NULL,
    UNIQUE INDEX `QueueSlot_clientId_slotNumber_key`(`clientId`, `slotNumber`),
    PRIMARY KEY (`id`),
    CONSTRAINT `QueueSlot_clientId_fkey` FOREIGN KEY (`clientId`) REFERENCES `Client`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `CmsPassword` (
    `id` VARCHAR(191) NOT NULL,
    `password` VARCHAR(191) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
