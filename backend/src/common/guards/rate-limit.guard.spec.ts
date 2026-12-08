import { ExecutionContext, HttpException } from '@nestjs/common';
import { RateLimitGuard } from './rate-limit.guard';

describe('RateLimitGuard', () => {
  const prevEnv = process.env;

  beforeEach(() => {
    process.env = { ...prevEnv, RATE_LIMIT_WINDOW_SEC: '60', AUTH_RATE_LIMIT_MAX: '2', RATE_LIMIT_MAX: '3' };
    delete process.env.DISABLE_RATE_LIMIT;
  });

  afterAll(() => {
    process.env = prevEnv;
  });

  const makeCtx = (path: string, ip = '10.0.0.5') => {
    const headers: Record<string, string> = {};
    return {
      headers,
      ctx: {
        switchToHttp: () => ({
          getRequest: () => ({ path, ip }),
          getResponse: () => ({ setHeader: (k: string, v: string) => { headers[k] = v; } }),
        }),
      } as unknown as ExecutionContext,
    };
  };

  it('enforces stricter limit on auth login and returns 429 when exceeded', () => {
    const guard = new RateLimitGuard();
    const { ctx } = makeCtx('/api/auth/login');
    expect(guard.canActivate(ctx)).toBe(true);
    expect(guard.canActivate(ctx)).toBe(true);
    expect(() => guard.canActivate(ctx)).toThrow(HttpException);
  });

  it('skips /health checks', () => {
    const guard = new RateLimitGuard();
    const { ctx } = makeCtx('/health');
    for (let i = 0; i < 10; i++) expect(guard.canActivate(ctx)).toBe(true);
  });
});
