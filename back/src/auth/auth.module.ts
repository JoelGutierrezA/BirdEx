import { Module } from '@nestjs/common';
import { DatabaseModule } from '../database/database.module.js';
import { AuthController } from './auth.controller.js';
import { IdentityService } from './identity.service.js';
import { JwtVerifier } from './jwt-verifier.js';
import { AuthGuard, AdministratorGuard } from './auth.guard.js';
@Module({
  imports: [DatabaseModule],
  controllers: [AuthController],
  providers: [IdentityService, JwtVerifier, AuthGuard, AdministratorGuard],
  exports: [IdentityService, AuthGuard, AdministratorGuard, JwtVerifier],
})
export class AuthModule {}
