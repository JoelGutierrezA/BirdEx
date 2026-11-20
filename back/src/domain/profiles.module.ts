import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ProfileEntity } from './domain.entities.js';

// Repository organization only: no unauthenticated endpoints or write services.
@Module({
  imports: [TypeOrmModule.forFeature([ProfileEntity])],
  exports: [TypeOrmModule],
})
export class ProfilesModule {}
