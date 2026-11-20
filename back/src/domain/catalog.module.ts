import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import {
  SpeciesEntity,
  SpeciesTaxonRefEntity,
  HabitatEntity,
  SpeciesHabitatEntity,
  ConservationAssessmentEntity,
  SpeciesPrivacyPolicyEntity,
} from './domain.entities.js';

// Repository organization only: no unauthenticated endpoints or write services.
@Module({
  imports: [
    TypeOrmModule.forFeature([
      SpeciesEntity,
      SpeciesTaxonRefEntity,
      HabitatEntity,
      SpeciesHabitatEntity,
      ConservationAssessmentEntity,
      SpeciesPrivacyPolicyEntity,
    ]),
  ],
  exports: [TypeOrmModule],
})
export class CatalogModule {}
