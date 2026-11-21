import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  Param,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  AdministratorGuard,
  AuthGuard,
  type IdentityRequest,
} from '../auth/auth.guard.js';
import { AdminUsersService } from './admin-users.service.js';

@Controller('admin/users')
@UseGuards(AuthGuard, AdministratorGuard)
export class AdminUsersController {
  constructor(private readonly users: AdminUsersService) {}
  @Get() @Header('Cache-Control', 'no-store') list(
    @Req() req: IdentityRequest,
    @Query() query: unknown,
  ) {
    return this.users.list(req.identity, query);
  }
  @Get(':id') @Header('Cache-Control', 'no-store') get(
    @Req() req: IdentityRequest,
    @Param('id') id: string,
  ) {
    return this.users.get(req.identity, id);
  }
  @Post() create(@Req() req: IdentityRequest, @Body() body: unknown) {
    return this.users.create(req.identity, body);
  }
  @Patch(':id') edit(
    @Req() req: IdentityRequest,
    @Param('id') id: string,
    @Body() body: unknown,
  ) {
    return this.users.edit(req.identity, id, body);
  }
  @Patch(':id/status') status(
    @Req() req: IdentityRequest,
    @Param('id') id: string,
    @Body() body: unknown,
  ) {
    return this.users.status(req.identity, id, body);
  }
  @Delete(':id') remove(@Req() req: IdentityRequest, @Param('id') id: string) {
    return this.users.remove(req.identity, id);
  }
}
