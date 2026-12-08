-- Phase 1: Add Tenant, User, RBAC, AuditLog, Settings tables
-- Keep clientId on SignageContent/QueueSlot as aliased column during transition

-- 1. Create Tenant (from Client — same id for player URL backward compat)
CREATE TABLE IF NOT EXISTS `Tenant` (
  `id`        VARCHAR(191) NOT NULL,
  `name`      VARCHAR(191) NOT NULL DEFAULT '',
  `slug`      VARCHAR(191) NOT NULL,
  `isActive`  TINYINT(1)   NOT NULL DEFAULT 1,
  `createdAt` DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  UNIQUE KEY `Tenant_slug_key` (`slug`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- Copy existing Client data into Tenant
INSERT IGNORE INTO `Tenant` (`id`, `name`, `slug`, `isActive`, `createdAt`, `updatedAt`)
SELECT `id`,
       CASE WHEN `description` = '' THEN `id` ELSE `description` END,
       LOWER(`id`),
       1,
       `createdAt`,
       `updatedAt`
FROM `Client`;

-- 2. User table
CREATE TABLE IF NOT EXISTS `User` (
  `id`           VARCHAR(191) NOT NULL,
  `email`        VARCHAR(191) NOT NULL,
  `passwordHash` VARCHAR(255) NOT NULL,
  `displayName`  VARCHAR(191) NOT NULL DEFAULT '',
  `tenantId`     VARCHAR(191) NULL,
  `isActive`     TINYINT(1)   NOT NULL DEFAULT 1,
  `createdAt`    DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt`    DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  UNIQUE KEY `User_email_key` (`email`),
  KEY `User_tenantId_idx` (`tenantId`),
  CONSTRAINT `User_tenantId_fkey`
    FOREIGN KEY (`tenantId`) REFERENCES `Tenant`(`id`)
    ON DELETE SET NULL ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- 3. RefreshToken table
CREATE TABLE IF NOT EXISTS `RefreshToken` (
  `id`        VARCHAR(191) NOT NULL,
  `tokenHash` VARCHAR(255) NOT NULL,
  `userId`    VARCHAR(191) NOT NULL,
  `expiresAt` DATETIME(3)  NOT NULL,
  `revokedAt` DATETIME(3)  NULL,
  `createdAt` DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  UNIQUE KEY `RefreshToken_tokenHash_key` (`tokenHash`),
  KEY `RefreshToken_userId_idx` (`userId`),
  CONSTRAINT `RefreshToken_userId_fkey`
    FOREIGN KEY (`userId`) REFERENCES `User`(`id`)
    ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- 4. Role table
CREATE TABLE IF NOT EXISTS `Role` (
  `id`          VARCHAR(191) NOT NULL,
  `tenantId`    VARCHAR(191) NULL,
  `name`        VARCHAR(191) NOT NULL,
  `description` VARCHAR(191) NOT NULL DEFAULT '',
  `isSystem`    TINYINT(1)   NOT NULL DEFAULT 0,
  PRIMARY KEY (`id`),
  UNIQUE KEY `Role_tenantId_name_key` (`tenantId`, `name`),
  KEY `Role_tenantId_idx` (`tenantId`),
  CONSTRAINT `Role_tenantId_fkey`
    FOREIGN KEY (`tenantId`) REFERENCES `Tenant`(`id`)
    ON DELETE SET NULL ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- 5. Permission table
CREATE TABLE IF NOT EXISTS `Permission` (
  `id`          VARCHAR(191) NOT NULL,
  `key`         VARCHAR(191) NOT NULL,
  `description` VARCHAR(191) NOT NULL DEFAULT '',
  `module`      VARCHAR(191) NOT NULL DEFAULT '',
  PRIMARY KEY (`id`),
  UNIQUE KEY `Permission_key_key` (`key`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- 6. RolePermission table
CREATE TABLE IF NOT EXISTS `RolePermission` (
  `roleId`       VARCHAR(191) NOT NULL,
  `permissionId` VARCHAR(191) NOT NULL,
  PRIMARY KEY (`roleId`, `permissionId`),
  CONSTRAINT `RolePermission_roleId_fkey`
    FOREIGN KEY (`roleId`) REFERENCES `Role`(`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `RolePermission_permissionId_fkey`
    FOREIGN KEY (`permissionId`) REFERENCES `Permission`(`id`) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- 7. UserRole table
CREATE TABLE IF NOT EXISTS `UserRole` (
  `userId` VARCHAR(191) NOT NULL,
  `roleId` VARCHAR(191) NOT NULL,
  PRIMARY KEY (`userId`, `roleId`),
  CONSTRAINT `UserRole_userId_fkey`
    FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `UserRole_roleId_fkey`
    FOREIGN KEY (`roleId`) REFERENCES `Role`(`id`) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- 8. AuditLog table
CREATE TABLE IF NOT EXISTS `AuditLog` (
  `id`         VARCHAR(191) NOT NULL,
  `tenantId`   VARCHAR(191) NULL,
  `userId`     VARCHAR(191) NULL,
  `action`     VARCHAR(191) NOT NULL,
  `entityType` VARCHAR(191) NULL,
  `entityId`   VARCHAR(191) NULL,
  `ipAddress`  VARCHAR(45)  NULL,
  `userAgent`  TEXT         NULL,
  `before`     LONGTEXT     NULL,
  `after`      LONGTEXT     NULL,
  `createdAt`  DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  KEY `AuditLog_tenantId_idx` (`tenantId`),
  KEY `AuditLog_userId_idx` (`userId`),
  KEY `AuditLog_action_idx` (`action`),
  KEY `AuditLog_createdAt_idx` (`createdAt`),
  CONSTRAINT `AuditLog_tenantId_fkey`
    FOREIGN KEY (`tenantId`) REFERENCES `Tenant`(`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `AuditLog_userId_fkey`
    FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE SET NULL ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- 9. Setting table
CREATE TABLE IF NOT EXISTS `Setting` (
  `id`          VARCHAR(191) NOT NULL,
  `tenantId`    VARCHAR(191) NULL,
  `key`         VARCHAR(191) NOT NULL,
  `value`       LONGTEXT     NOT NULL,
  `type`        VARCHAR(191) NOT NULL DEFAULT 'STRING',
  `description` VARCHAR(191) NULL,
  `isPublic`    TINYINT(1)   NOT NULL DEFAULT 0,
  `createdAt`   DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt`   DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  UNIQUE KEY `Setting_tenantId_key_key` (`tenantId`, `key`),
  KEY `Setting_tenantId_idx` (`tenantId`),
  KEY `Setting_isPublic_idx` (`isPublic`),
  CONSTRAINT `Setting_tenantId_fkey`
    FOREIGN KEY (`tenantId`) REFERENCES `Tenant`(`id`) ON DELETE SET NULL ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- 10. Add tenantId column to SignageContent (keep clientId for transition)
ALTER TABLE `SignageContent`
  ADD COLUMN `tenantId` VARCHAR(191) NULL,
  ADD COLUMN `status`   VARCHAR(191) NOT NULL DEFAULT 'PUBLISHED';

UPDATE `SignageContent` SET `tenantId` = `clientId` WHERE `tenantId` IS NULL;

-- 11. Add tenantId index + FK to SignageContent (after backfill)
ALTER TABLE `SignageContent`
  ADD UNIQUE INDEX `SignageContent_tenantId_key` (`tenantId`),
  ADD CONSTRAINT `SignageContent_tenantId_fkey`
    FOREIGN KEY (`tenantId`) REFERENCES `Tenant`(`id`)
    ON DELETE RESTRICT ON UPDATE CASCADE;

-- 12. Add tenantId to QueueSlot
ALTER TABLE `QueueSlot`
  ADD COLUMN `tenantId` VARCHAR(191) NULL,
  ADD INDEX `QueueSlot_tenantId_idx` (`tenantId`);

UPDATE `QueueSlot` SET `tenantId` = `clientId` WHERE `tenantId` IS NULL;

-- Add unique constraint for Prisma @@unique([tenantId, slotNumber])
ALTER TABLE `QueueSlot`
  ADD UNIQUE INDEX `QueueSlot_tenantId_slotNumber_key` (`tenantId`, `slotNumber`),
  ADD CONSTRAINT `QueueSlot_tenantId_fkey`
    FOREIGN KEY (`tenantId`) REFERENCES `Tenant`(`id`)
    ON DELETE RESTRICT ON UPDATE CASCADE;

-- 13. Add tenantId to MediaResource
ALTER TABLE `MediaResource`
  ADD COLUMN `tenantId` VARCHAR(191) NULL,
  ADD INDEX `MediaResource_tenantId_idx` (`tenantId`),
  ADD CONSTRAINT `MediaResource_tenantId_fkey`
    FOREIGN KEY (`tenantId`) REFERENCES `Tenant`(`id`)
    ON DELETE SET NULL ON UPDATE CASCADE;
