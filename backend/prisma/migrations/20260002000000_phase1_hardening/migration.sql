-- Phase 1 Hardening migration
-- 1. CmsPassword.password column size increased to hold bcrypt hash (60 chars)
-- 2. No data loss — existing plain-text passwords will be rotated on first boot

ALTER TABLE `CmsPassword`
  MODIFY `password` VARCHAR(255) NOT NULL;
