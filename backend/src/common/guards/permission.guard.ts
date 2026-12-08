import { CanActivate, ExecutionContext, Injectable, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PERMISSION_KEY } from '../decorators/require-permission.decorator';
import { JwtPayload } from '../decorators/current-user.decorator';

@Injectable()
export class PermissionGuard implements CanActivate {
  constructor(private reflector: Reflector) {}

  canActivate(ctx: ExecutionContext): boolean {
    const required = this.reflector.getAllAndOverride<string>(PERMISSION_KEY, [
      ctx.getHandler(),
      ctx.getClass(),
    ]);
    if (!required) return true;

    const user = ctx.switchToHttp().getRequest().user as JwtPayload | undefined;
    if (!user) return false;

    // Super admin wildcard
    if (user.permissions.includes('*')) return true;

    // Module wildcard: "queue.*" covers "queue.call"
    const [mod] = required.split('.');
    if (user.permissions.includes(`${mod}.*`)) return true;

    if (user.permissions.includes(required)) return true;

    throw new ForbiddenException(`Permission required: ${required}`);
  }
}
