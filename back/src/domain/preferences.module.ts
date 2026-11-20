import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { UserPreferenceEntity } from './domain.entities.js';

// Repository organization only: no unauthenticated endpoints or write services.
@Module({
  imports: [TypeOrmModule.forFeature([UserPreferenceEntity])],
  exports: [TypeOrmModule],
})
export class PreferencesModule {}
