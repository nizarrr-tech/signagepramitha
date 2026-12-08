import { PermissionGuard } from './permission.guard';
import { Reflector } from '@nestjs/core';
import { ExecutionContext, ForbiddenException } from '@nestjs/common';

function mockCtx(user: any, handlerMeta?: string): void {
  // unused — kept as documentation
}

describe('PermissionGuard', () => {
  let guard: PermissionGuard;
  let reflector: Reflector;

  beforeEach(() => {
    reflector = { getAllAndOverride: jest.fn() } as any;
    guard = new PermissionGuard(reflector);
  });

  const makeCtx = (user: any): ExecutionContext =>
    ({
      getHandler:   jest.fn(),
      getClass:     jest.fn(),
      switchToHttp: () => ({ getRequest: () => ({ user }) }),
    }) as any;

  it('passes when no @RequirePermission is set', () => {
    jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(undefined);
    expect(guard.canActivate(makeCtx({}))).toBe(true);
  });

  it('fails when user is missing', () => {
    jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue('queue.call');
    expect(guard.canActivate(makeCtx(undefined))).toBe(false);
  });

  it('passes for super admin wildcard *', () => {
    jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue('queue.call');
    expect(guard.canActivate(makeCtx({ permissions: ['*'] }))).toBe(true);
  });

  it('passes for module wildcard queue.*', () => {
    jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue('queue.call');
    expect(guard.canActivate(makeCtx({ permissions: ['queue.*'] }))).toBe(true);
  });

  it('passes for exact permission match', () => {
    jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue('queue.call');
    expect(guard.canActivate(makeCtx({ permissions: ['queue.call'] }))).toBe(true);
  });

  it('throws ForbiddenException when permission missing', () => {
    jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue('content.publish');
    expect(() => guard.canActivate(makeCtx({ permissions: ['queue.call'] })))
      .toThrow(ForbiddenException);
  });

  it('wildcard module does not cross modules', () => {
    jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue('content.publish');
    expect(() => guard.canActivate(makeCtx({ permissions: ['queue.*'] })))
      .toThrow(ForbiddenException);
  });
});
