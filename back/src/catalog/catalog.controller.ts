import {
  Body,
  Controller,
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
  AuthGuard,
  AdministratorGuard,
  type IdentityRequest,
} from '../auth/auth.guard.js';
import { CatalogService } from './catalog.service.js';
@Controller('catalog')
export class CatalogController {
  constructor(private readonly catalog: CatalogService) {}
  @Get('species') @Header('Cache-Control', 'no-store') list(
    @Query() query: unknown,
  ) {
    return this.catalog.list(query);
  }
  @Get('options') @Header('Cache-Control', 'no-store') options() {
    return this.catalog.options();
  }
  @Get('species/:id') @Header('Cache-Control', 'no-store') detail(
    @Param('id') id: string,
  ) {
    return this.catalog.detail(id);
  }
}
@Controller('admin/species')
@UseGuards(AuthGuard, AdministratorGuard)
export class AdminCatalogController {
  constructor(private readonly catalog: CatalogService) {}
  @Get() @Header('Cache-Control', 'no-store') list(@Query() query: unknown) {
    return this.catalog.list(query, true);
  }
  @Get(':id') @Header('Cache-Control', 'no-store') detail(
    @Param('id') id: string,
  ) {
    return this.catalog.detail(id, true);
  }
  @Post() @Header('Cache-Control', 'no-store') create(
    @Req() req: IdentityRequest,
    @Body() body: unknown,
  ) {
    return this.catalog.create(req.identity, body);
  }
  @Patch(':id') @Header('Cache-Control', 'no-store') edit(
    @Req() req: IdentityRequest,
    @Param('id') id: string,
    @Body() body: unknown,
  ) {
    return this.catalog.edit(req.identity, id, body);
  }
  @Patch(':id/status') @Header('Cache-Control', 'no-store') status(
    @Req() req: IdentityRequest,
    @Param('id') id: string,
    @Body() body: unknown,
  ) {
    return this.catalog.status(req.identity, id, body);
  }
}
