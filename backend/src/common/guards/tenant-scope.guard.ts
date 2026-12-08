import {
  CanActivate, ExecutionContext, ForbiddenException, Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator';
import { JwtPayload } from '../decorators/current-user.decorator';

@Injectable()
export class TenantScopeGuard implements CanActivate {
  constructor(private reflector: Reflector) {}

  canActivate(ctx: ExecutionContext): boolean {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      ctx.getHandler(),
      ctx.getClass(),
    ]);
    if (isPublic) return true;

    const req = ctx.switchToHttp().getRequest();
    const user = req.user as JwtPayload | undefined;
    if (!user) return false;

    const requestedTenant =
      req.params?.tenantId ||
      req.params?.clientId ||
      (typeof req.headers?.['x-tenant-id'] === 'string' ? req.headers['x-tenant-id'] : undefined) ||
      (typeof req.query?.tenantId === 'string' ? req.query.tenantId : undefined);

    if (user.tenantId !== null && user.tenantId !== undefined) {
      if (requestedTenant && requestedTenant !== user.tenantId) {
        throw new ForbiddenException('Access across tenant boundary is forbidden');
      }
      req.scopedTenantId = user.tenantId;
      return true;
    }

    // Super Admin (tenantId === null): can target a specific tenant via param/header/query, or operate globally
    req.scopedTenantId = requestedTenant || null;
    return true;
  }
}
