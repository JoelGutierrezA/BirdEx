import { NestFactory } from '@nestjs/core';
import type { INestApplication } from '@nestjs/common';
import { AppModule } from './app.module.js';
import { configureApp } from './app.config.js';
import { readServerConfig } from './server-config.js';
import { loadLocalEnvironment } from './config/local-environment.js';
import {
  startupDiagnostic,
  type StartupStage,
} from './config/startup-errors.js';

export async function bootstrap(): Promise<boolean> {
  let stage: StartupStage = 'environment';
  let app: INestApplication | undefined;
  try {
    loadLocalEnvironment();
    stage = 'server-config';
    const config = readServerConfig();
    stage = 'nest-initialization';
    // Propagate DI/connection failures to our safe logger. Native Nest errors may include driver details.
    app = await NestFactory.create(AppModule, {
      abortOnError: false,
      logger: ['log', 'warn'],
    });
    stage = 'http-configuration';
    configureApp(app, config);
    app.enableShutdownHooks();
    stage = 'listen';
    await app.listen(config.port, '0.0.0.0');
    app.useLogger(['log', 'warn', 'error']);
    return true;
  } catch (error) {
    console.error(JSON.stringify(startupDiagnostic(error, stage)));
    if (app)
      try {
        await app.close();
      } catch {
        /* never print native cleanup errors */
      }
    return false;
  }
}
