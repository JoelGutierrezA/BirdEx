import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
  ForbiddenException,
} from '@nestjs/common';
import { JwtVerifier, type AuthIdentity } from './jwt-verifier.js';
import { IdentityService } from './identity.service.js';

export interface IdentityRequest {
  headers: { authorization?: string };
  identity: AuthIdentity;
}
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(private readonly verifier: JwtVerifier) {}
  async canActivate(context: ExecutionContext) {
    const request = context.switchToHttp().getRequest<IdentityRequest>();
    const match = /^Bearer ([A-Za-z0-9_.-]{20,8192})$/.exec(
      request.headers.authorization ?? '',
    );
    if (!match)
      throw new UnauthorizedException('Se requiere una sesión válida.');
    request.identity = await this.verifier.verify(match[1]);
    return true;
  }
}
@Injectable()
export class AdministratorGuard implements CanActivate {
  constructor(private readonly identities: IdentityService) {}
  async canActivate(context: ExecutionContext) {
    const identity = await this.identities.me(
      context.switchToHttp().getRequest<IdentityRequest>().identity,
    );
    if (identity.role !== 'administrador')
      throw new ForbiddenException(
        'Se requiere autorización de administrador.',
      );
    return true;
  }
}
