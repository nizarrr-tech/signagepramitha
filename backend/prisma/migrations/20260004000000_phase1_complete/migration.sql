-- Phase 1 completion: add Role timestamps and UserScreenAccess relation (prepared for Phase 2 screens/groups)

ALTER TABLE `Role`
  ADD COLUMN `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  ADD COLUMN `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3);

CREATE TABLE IF NOT EXISTS `UserScreenAccess` (
  `id`        VARCHAR(191) NOT NULL,
  `userId`    VARCHAR(191) NOT NULL,
  `scopeType` VARCHAR(191) NOT NULL DEFAULT 'SCREEN',
  `targetId`  VARCHAR(191) NOT NULL,
  `createdAt` DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  UNIQUE INDEX `UserScreenAccess_userId_scopeType_targetId_key` (`userId`, `scopeType`, `targetId`),
  INDEX `UserScreenAccess_userId_idx` (`userId`),
  CONSTRAINT `UserScreenAccess_userId_fkey`
    FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
