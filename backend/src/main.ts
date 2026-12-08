import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { ValidationPipe, Logger } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import * as cookieParser from 'cookie-parser';
import { parseCorsOrigins } from './common/cors';
import { securityHeadersMiddleware } from './common/security/security-headers';
import { OptionalRedisIoAdapter } from './gateway/redis-io.adapter';

const logger = new Logger('Bootstrap');

async function bootstrap() {
  if (process.env.NODE_ENV === 'production') {
    const required = ['ADMIN_SECRET', 'DATABASE_URL', 'JWT_ACCESS_SECRET', 'JWT_REFRESH_SECRET'];
    const missing = required.filter(k => !process.env[k]);
    if (missing.length > 0) {
      throw new Error(`Missing required env vars in production: ${missing.join(', ')}`);
    }
  }

  const app = await NestFactory.create(AppModule);

  const corsOrigins = parseCorsOrigins(process.env.CORS_ORIGINS);
  logger.log(`CORS origins: ${corsOrigins.map(o => o.toString()).join(', ')}`);

  app.use(securityHeadersMiddleware);
  app.use(cookieParser());
  app.enableCors({
    origin: corsOrigins,
    methods: 'GET,HEAD,PUT,PATCH,POST,DELETE,OPTIONS',
    allowedHeaders: 'Content-Type, Accept, Authorization, x-admin-secret, x-tenant-id',
    credentials: true,
  });

  app.useGlobalPipes(new ValidationPipe({
    whitelist: true,
    transform: true,
    forbidNonWhitelisted: false,
  }));

  if (process.env.NODE_ENV !== 'production' || process.env.ENABLE_SWAGGER === 'true') {
    const config = new DocumentBuilder()
      .setTitle('Digital Signage & Queue API')
      .setDescription('Multi-tenant Digital Signage CMS & Queue Platform API')
      .setVersion('1.0')
      .addBearerAuth()
      .build();
    const document = SwaggerModule.createDocument(app, config);
    SwaggerModule.setup('api/docs', app, document);
    logger.log('Swagger docs available at /api/docs');
  }

  const redisAdapter = new OptionalRedisIoAdapter(app);
  await redisAdapter.connectIfConfigured();
  app.useWebSocketAdapter(redisAdapter);

  const port = process.env.PORT || 3001;
  await app.listen(port, '0.0.0.0');
  logger.log(`Digital Signage Backend running on port ${port}`);
}

bootstrap().catch(err => {
  logger.error(`Fatal startup error: ${err.message}`);
  process.exit(1);
});
