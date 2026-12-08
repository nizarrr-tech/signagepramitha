import { Module } from '@nestjs/common';
import { APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { ServeStaticModule } from '@nestjs/serve-static';
import { join } from 'path';

import { AuthModule }     from './auth/auth.module';
import { RbacModule }     from './rbac/rbac.module';
import { UsersModule }    from './users/users.module';
import { TenantsModule }  from './tenants/tenants.module';
import { AuditModule }    from './audit/audit.module';
import { SettingsModule } from './settings/settings.module';
import { HealthModule }   from './health/health.module';
import { StorageModule }  from './storage/storage.module';
import { GatewayModule }  from './gateway/gateway.module';
import { MediaModule }    from './media/media.module';
import { SignageModule }  from './signage/signage.module';
import { QueueModule }    from './queue/queue.module';
import { LayoutsModule }  from './layouts/layouts.module';
import { ScreensModule }  from './screens/screens.module';
import { WidgetsModule }  from './widgets/widgets.module';
import { PlaylistsModule } from './playlists/playlists.module';
import { EmergencyModule } from './emergency/emergency.module';
import { AdsModule }       from './ads/ads.module';
import { MonitoringModule }   from './monitoring/monitoring.module';
import { QueueWidgetsModule } from './queue-widgets/queue-widgets.module';

import { JwtAuthGuard }             from './common/guards/jwt-auth.guard';
import { PermissionGuard }          from './common/guards/permission.guard';
import { TenantScopeGuard }         from './common/guards/tenant-scope.guard';
import { RateLimitGuard }           from './common/guards/rate-limit.guard';
import { TenantContextInterceptor } from './common/tenant-context';

@Module({
  imports: [
    ServeStaticModule.forRoot({
      rootPath:           join(__dirname, '..', 'public'),
      serveRoot:          '/',
      serveStaticOptions: { index: 'index.html' },
    }),
    ServeStaticModule.forRoot({
      rootPath:           join(__dirname, '..', 'uploads'),
      serveRoot:          '/resources',
      serveStaticOptions: { index: false, fallthrough: false },
    }),
    StorageModule,
    GatewayModule,
    AuditModule,
    RbacModule,
    SettingsModule,
    AuthModule,
    UsersModule,
    TenantsModule,
    HealthModule,
    MediaModule,
    SignageModule,
    QueueModule,
    LayoutsModule,
    ScreensModule,
    WidgetsModule,
    PlaylistsModule,
    EmergencyModule,
    AdsModule,
    MonitoringModule,
    QueueWidgetsModule,
  ],
  providers: [
    { provide: APP_GUARD, useClass: RateLimitGuard },
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: PermissionGuard },
    { provide: APP_GUARD, useClass: TenantScopeGuard },
    { provide: APP_INTERCEPTOR, useClass: TenantContextInterceptor },
  ],
})
export class AppModule {}
