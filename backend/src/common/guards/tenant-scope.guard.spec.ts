import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { TenantScopeGuard } from './tenant-scope.guard';

describe('TenantScopeGuard', () => {
  let guard: TenantScopeGuard;
  let reflector: Reflector;

  const createCtx = (
    user: any,
    opts: { params?: any; query?: any; headers?: any; isPublic?: boolean } = {},
  ) => {
    const req: any = {
      user,
      params: opts.params || {},
      query: opts.query || {},
      headers: opts.headers || {},
    };
    jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(Boolean(opts.isPublic));
    const ctx = {
      getHandler: () => ({}),
      getClass: () => ({}),
      switchToHttp: () => ({ getRequest: () => req }),
    } as unknown as ExecutionContext;
    return { ctx, req };
  };

  beforeEach(() => {
    reflector = new Reflector();
    guard = new TenantScopeGuard(reflector);
  });

  it('allows @Public() routes without user', () => {
    const { ctx } = createCtx(undefined, { isPublic: true });
    expect(guard.canActivate(ctx)).toBe(true);
  });

  it('rejects unauthenticated requests on protected routes', () => {
    const { ctx } = createCtx(undefined);
    expect(guard.canActivate(ctx)).toBe(false);
  });

  it('injects user.tenantId into req.scopedTenantId for tenant-scoped user', () => {
    const { ctx, req } = createCtx({ sub: 'u1', tenantId: 'TENANT_A' });
    expect(guard.canActivate(ctx)).toBe(true);
    expect(req.scopedTenantId).toBe('TENANT_A');
  });

  it('allows matching :clientId param for tenant-scoped user', () => {
    const { ctx, req } = createCtx(
      { sub: 'u1', tenantId: 'TENANT_A' },
      { params: { clientId: 'TENANT_A' } },
    );
    expect(guard.canActivate(ctx)).toBe(true);
    expect(req.scopedTenantId).toBe('TENANT_A');
  });

  it('throws ForbiddenException when tenant-scoped user accesses another tenant', () => {
    const { ctx } = createCtx(
      { sub: 'u1', tenantId: 'TENANT_A' },
      { params: { clientId: 'TENANT_B' } },
    );
    expect(() => guard.canActivate(ctx)).toThrow(ForbiddenException);
  });

  it('throws ForbiddenException when tenant-scoped user passes another x-tenant-id header', () => {
    const { ctx } = createCtx(
      { sub: 'u1', tenantId: 'TENANT_A' },
      { headers: { 'x-tenant-id': 'TENANT_B' } },
    );
    expect(() => guard.canActivate(ctx)).toThrow(ForbiddenException);
  });

  it('allows Super Admin (tenantId = null) to target any tenant via param or header', () => {
    const { ctx, req } = createCtx(
      { sub: 'sa1', tenantId: null },
      { headers: { 'x-tenant-id': 'TENANT_B' } },
    );
    expect(guard.canActivate(ctx)).toBe(true);
    expect(req.scopedTenantId).toBe('TENANT_B');
  });

  it('sets req.scopedTenantId = null for Super Admin with no target tenant', () => {
    const { ctx, req } = createCtx({ sub: 'sa1', tenantId: null });
    expect(guard.canActivate(ctx)).toBe(true);
    expect(req.scopedTenantId).toBeNull();
  });
});
