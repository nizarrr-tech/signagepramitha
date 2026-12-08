import { AsyncLocalStorage } from 'async_hooks';
import { Injectable, NestInterceptor, ExecutionContext, CallHandler } from '@nestjs/common';
import { Observable } from 'rxjs';

export interface TenantContextStore {
  tenantId: string | null;
  userId?:  string;
}

export const tenantStorage = new AsyncLocalStorage<TenantContextStore>();

export function getCurrentTenantContext(): TenantContextStore | undefined {
  return tenantStorage.getStore();
}

export function getCurrentTenantId(): string | null | undefined {
  return tenantStorage.getStore()?.tenantId;
}

export function runWithTenant<T>(ctx: TenantContextStore, fn: () => T): T {
  return tenantStorage.run(ctx, fn);
}

@Injectable()
export class TenantContextInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    const req = context.switchToHttp().getRequest();
    const tenantId = req.scopedTenantId !== undefined ? req.scopedTenantId : (req.user?.tenantId ?? null);
    const userId = req.user?.sub;
    return new Observable(subscriber => {
      tenantStorage.run({ tenantId, userId }, () => {
        const sub = next.handle().subscribe({
          next: val => subscriber.next(val),
          error: err => subscriber.error(err),
          complete: () => subscriber.complete(),
        });
        return () => sub.unsubscribe();
      });
    });
  }
}
