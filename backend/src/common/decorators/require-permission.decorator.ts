import { SetMetadata } from '@nestjs/common';
export const PERMISSION_KEY = 'permission';
/** Require a specific permission key on this route handler */
export const RequirePermission = (key: string) => SetMetadata(PERMISSION_KEY, key);
