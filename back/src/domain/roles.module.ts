import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { RoleEntity } from './domain.entities.js';

// Repository organization only: no unauthenticated endpoints or write services.
@Module({
  imports: [TypeOrmModule.forFeature([RoleEntity])],
  exports: [TypeOrmModule],
})
export class RolesModule {}
