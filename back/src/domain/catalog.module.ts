import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthModule } from '../auth/auth.module.js';
import { CatalogService } from '../catalog/catalog.service.js';
import {
  CatalogController,
  AdminCatalogController,
} from '../catalog/catalog.controller.js';
import { AdminRequestSigner } from '../auth/admin-request-signer.js';
import {
  SpeciesEntity,
  SpeciesTaxonRefEntity,
  HabitatEntity,
  SpeciesHabitatEntity,
  ConservationAssessmentEntity,
  SpeciesPrivacyPolicyEntity,
} from './domain.entities.js';

// Public editorial reads; real administrative writes use verified, signed capabilities.
@Module({
  imports: [
    AuthModule,
    TypeOrmModule.forFeature([
      SpeciesEntity,
      SpeciesTaxonRefEntity,
      HabitatEntity,
      SpeciesHabitatEntity,
      ConservationAssessmentEntity,
      SpeciesPrivacyPolicyEntity,
    ]),
  ],
  controllers: [CatalogController, AdminCatalogController],
  providers: [CatalogService, AdminRequestSigner],
  exports: [TypeOrmModule],
})
export class CatalogModule {}
