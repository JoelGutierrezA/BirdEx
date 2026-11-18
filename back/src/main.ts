import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';
import { configureApp } from './app.config.js';
import { readServerConfig } from './server-config.js';
import { loadLocalEnvironment } from './config/local-environment.js';

async function bootstrap() {
  loadLocalEnvironment();
  const config = readServerConfig();
  const app = await NestFactory.create(AppModule);
  configureApp(app, config);
  app.enableShutdownHooks();
  await app.listen(config.port, '0.0.0.0');
}
await bootstrap().catch(() => {
  console.error(
    'BirdEx no pudo iniciar. Revisa la configuración del servidor y PostgreSQL.',
  );
  process.exitCode = 1;
});
