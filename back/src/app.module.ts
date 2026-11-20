import { AuthModule } from './auth/auth.module.js';
import { GeographyModule } from './domain/geography.module.js';
import { CatalogModule } from './domain/catalog.module.js';
import { RolesModule } from './domain/roles.module.js';
import { PreferencesModule } from './domain/preferences.module.js';
import { ProfilesModule } from './domain/profiles.module.js';
import { UsersModule } from './domain/users.module.js';
import { Module } from '@nestjs/common';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { DatabaseModule } from './database/database.module.js';

@Module({
  imports: [
    DatabaseModule,
    AuthModule,
    UsersModule,
    ProfilesModule,
    PreferencesModule,
    RolesModule,
    CatalogModule,
    GeographyModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
