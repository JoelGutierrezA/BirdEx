import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Req,
  UseGuards,
  Header,
} from '@nestjs/common';
import { IdentityService } from './identity.service.js';
import {
  AuthGuard,
  AdministratorGuard,
  type IdentityRequest,
} from './auth.guard.js';

@Controller('auth')
export class AuthController {
  constructor(private readonly identities: IdentityService) {}
  @Get('registration-policy') @Header('Cache-Control', 'no-store') policy() {
    return this.identities.policy();
  }
  @Get('legal/:kind') @Header('Cache-Control', 'no-store') legal(
    @Param('kind') kind: string,
  ) {
    return this.identities.legal(kind);
  }
  @Post('bootstrap')
  @UseGuards(AuthGuard)
  @Header('Cache-Control', 'no-store')
  bootstrap(@Req() req: IdentityRequest, @Body() body: unknown) {
    return this.identities.bootstrap(req.identity, body);
  }
  @Get('me') @UseGuards(AuthGuard) @Header('Cache-Control', 'no-store') me(
    @Req() req: IdentityRequest,
  ) {
    return this.identities.me(req.identity);
  }
  @Patch('profile')
  @UseGuards(AuthGuard)
  @Header('Cache-Control', 'no-store')
  profile(@Req() req: IdentityRequest, @Body() body: unknown) {
    return this.identities.profile(req.identity, body);
  }
  @Patch('preferences')
  @UseGuards(AuthGuard)
  @Header('Cache-Control', 'no-store')
  preferences(@Req() req: IdentityRequest, @Body() body: unknown) {
    return this.identities.preferences(req.identity, body);
  }
  @Get('admin-access')
  @UseGuards(AuthGuard, AdministratorGuard)
  @Header('Cache-Control', 'no-store')
  admin() {
    return { authorized: true };
  }
  @Post('logout')
  @UseGuards(AuthGuard)
  @Header('Cache-Control', 'no-store')
  logout(@Req() req: IdentityRequest) {
    return this.identities.logout(req.identity);
  }
}
