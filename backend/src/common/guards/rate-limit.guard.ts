import {
  CanActivate, ExecutionContext, HttpException, HttpStatus, Injectable,
} from '@nestjs/common';

interface Bucket {
  count: number;
  resetAt: number;
}

@Injectable()
export class RateLimitGuard implements CanActivate {
  private readonly buckets = new Map<string, Bucket>();

  canActivate(ctx: ExecutionContext): boolean {
    if (process.env.DISABLE_RATE_LIMIT === 'true') return true;

    const req = ctx.switchToHttp().getRequest();
    const res = ctx.switchToHttp().getResponse();
    const path: string = req.path || req.url || '';

    // Skip health check
    if (path === '/health') return true;

    const windowSec = Number(process.env.RATE_LIMIT_WINDOW_SEC || 60);
    const isAuthRoute = path.includes('/api/auth/login') || path.includes('/api/auth/verify');
    const maxReq = isAuthRoute
      ? Number(process.env.AUTH_RATE_LIMIT_MAX || 20)
      : Number(process.env.RATE_LIMIT_MAX || 300);

    const ip = req.ip || req.socket?.remoteAddress || 'unknown';
    const key = `${ip}:${isAuthRoute ? 'auth' : 'api'}`;
    const now = Date.now();

    let bucket = this.buckets.get(key);
    if (!bucket || bucket.resetAt <= now) {
      bucket = { count: 0, resetAt: now + windowSec * 1000 };
      this.buckets.set(key, bucket);
    }

    bucket.count += 1;

    if (res?.setHeader) {
      res.setHeader('X-RateLimit-Limit', String(maxReq));
      res.setHeader('X-RateLimit-Remaining', String(Math.max(0, maxReq - bucket.count)));
    }

    if (bucket.count > maxReq) {
      throw new HttpException('Too many requests, please try again later', HttpStatus.TOO_MANY_REQUESTS);
    }

    return true;
  }
}
