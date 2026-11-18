import type { INestApplication } from '@nestjs/common';
import { readServerConfig, type ServerConfig } from './server-config.js';

export function configureApp(
  app: INestApplication,
  config: ServerConfig = readServerConfig(),
): void {
  app.setGlobalPrefix('api');
  app.enableCors({
    origin: config.corsOrigins,
  });
}
