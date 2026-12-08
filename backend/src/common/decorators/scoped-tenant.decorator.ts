import { createParamDecorator, ExecutionContext, BadRequestException } from '@nestjs/common';

export const ScopedTenant = createParamDecorator(
  (required: boolean = false, ctx: ExecutionContext): string | null => {
    const req = ctx.switchToHttp().getRequest();
    const tenantId = req.scopedTenantId !== undefined ? req.scopedTenantId : (req.user?.tenantId ?? null);
    if (required && !tenantId) {
      throw new BadRequestException('Tenant context is required (provide x-tenant-id or tenant user)');
    }
    return tenantId;
  },
);
