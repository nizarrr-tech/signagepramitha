import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { ValidationPipe, Logger } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import * as cookieParser from 'cookie-parser';
import { securityHeadersMiddleware } from './common/security/security-headers';
import { OptionalRedisIoAdapter } from './gateway/redis-io.adapter';

const logger = new Logger('Bootstrap');

/** Build CORS origin list from env vars — no hardcoded domains. */
function buildCorsOrigins(): (string | RegExp)[] {
  const origins: (string | RegExp)[] = [];

  const exact = (process.env.CORS_ORIGINS || '').split(',').map(s => s.trim()).filter(Boolean);
  origins.push(...exact);

  const patterns = (process.env.CORS_ORIGIN_PATTERNS || '').split(',').map(s => s.trim()).filter(Boolean);
  for (const p of patterns) {
    try { origins.push(new RegExp(p)); } catch { logger.warn(`Invalid CORS pattern ignored: ${p}`); }
  }

  // Safe fallback defaults (always allow localhost in dev)
  if (process.env.NODE_ENV !== 'production') {
    origins.push('http://localhost:3000', 'http://localhost:3002');
  }

  return origins;
}

async function bootstrap() {
  // ── Env validation ──────────────────────────────────────────────────────────
  const required = ['DATABASE_URL', 'JWT_ACCESS_SECRET', 'JWT_REFRESH_SECRET'];
  if (process.env.NODE_ENV === 'production') {
    required.push('ADMIN_SECRET');
  }
  const missing = required.filter(k => !process.env[k]);
  if (missing.length > 0) {
    logger.error(`FATAL: Missing required env vars: ${missing.join(', ')}`);
    process.exit(1);
  }

  const app = await NestFactory.create(AppModule, { bufferLogs: true });

  // ── Trust Railway proxy ─────────────────────────────────────────────────────
  const httpAdapter = app.getHttpAdapter().getInstance();
  httpAdapter.set('trust proxy', 1);

  // ── CORS ────────────────────────────────────────────────────────────────────
  const corsOrigins = buildCorsOrigins();
  logger.log(`CORS origins: ${corsOrigins.map(o => o.toString()).join(' | ') || '(none — open)'}`);

  app.enableCors({
    origin: (origin, callback) => {
      // Allow requests with no origin (curl, health checks, mobile apps)
      if (!origin) return callback(null, true);
      for (const allowed of corsOrigins) {
        if (typeof allowed === 'string' && allowed === origin) return callback(null, true);
        if (allowed instanceof RegExp && allowed.test(origin)) return callback(null, true);
      }
      logger.warn(`CORS rejected origin: ${origin}`);
      return callback(new Error(`CORS: origin ${origin} not allowed`), false);
    },
    methods: 'GET,HEAD,PUT,PATCH,POST,DELETE,OPTIONS',
    allowedHeaders: 'Content-Type,Accept,Authorization,x-admin-secret,x-tenant-id',
    credentials: true,
    preflightContinue: false,
    optionsSuccessStatus: 204,
  });

  app.use(securityHeadersMiddleware);
  app.use(cookieParser());

  // ── Validation ──────────────────────────────────────────────────────────────
  app.useGlobalPipes(new ValidationPipe({
    whitelist: true,
    transform: true,
    forbidNonWhitelisted: false,
  }));

  // ── Swagger (non-prod only) ─────────────────────────────────────────────────
  if (process.env.NODE_ENV !== 'production' || process.env.ENABLE_SWAGGER === 'true') {
    const config = new DocumentBuilder()
      .setTitle('Digital Signage & Queue API')
      .setVersion('1.0')
      .addBearerAuth()
      .build();
    SwaggerModule.setup('api/docs', app, SwaggerModule.createDocument(app, config));
    logger.log('Swagger docs at /api/docs');
  }

  // ── WebSocket adapter (optional Redis) ─────────────────────────────────────
  const redisAdapter = new OptionalRedisIoAdapter(app);
  await redisAdapter.connectIfConfigured();
  app.useWebSocketAdapter(redisAdapter);

  // ── Listen ──────────────────────────────────────────────────────────────────
  const port = Number(process.env.PORT) || 3001;
  await app.listen(port, '0.0.0.0');
  logger.log(`Backend running — port=${port} env=${process.env.NODE_ENV || 'development'}`);
}

// ── Global error handlers ───────────────────────────────────────────────────
process.on('unhandledRejection', (reason) => {
  logger.error(`Unhandled rejection: ${reason}`);
});
process.on('uncaughtException', (err) => {
  logger.error(`Uncaught exception: ${err.message}`);
  process.exit(1);
});

bootstrap().catch(err => {
  logger.error(`Fatal startup error: ${err.message}`);
  process.exit(1);
});
