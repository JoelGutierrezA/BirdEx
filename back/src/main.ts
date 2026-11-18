import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';
import { configureApp } from './app.config.js';
import { readServerConfig } from './server-config.js';

async function bootstrap() {
  const config = readServerConfig();
  const app = await NestFactory.create(AppModule);
  configureApp(app, config);
  await app.listen(config.port, '0.0.0.0');
}
await bootstrap().catch(() => {
  console.error(
    'BirdEx no pudo iniciar. Revisa NODE_ENV, PORT, CORS_ORIGINS y la disponibilidad del puerto.',
  );
  process.exitCode = 1;
});
