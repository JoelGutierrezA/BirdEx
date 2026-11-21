import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { UserEntity } from './domain.entities.js';
import { AuthModule } from '../auth/auth.module.js';
import { AdminUsersController } from './admin-users.controller.js';
import { AdminUsersService } from './admin-users.service.js';
import { SupabaseAdminService } from './supabase-admin.service.js';
import { AdminRequestSigner } from '../auth/admin-request-signer.js';

// Repository organization only: no unauthenticated endpoints or write services.
@Module({
  imports: [AuthModule, TypeOrmModule.forFeature([UserEntity])],
  controllers: [AdminUsersController],
  providers: [AdminUsersService, SupabaseAdminService, AdminRequestSigner],
  exports: [TypeOrmModule],
})
export class UsersModule {}
