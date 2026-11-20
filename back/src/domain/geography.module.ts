import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import {
  CountryEntity,
  AdminAreaEntity,
  PlaceEntity,
  SpeciesDistributionEntity,
} from './domain.entities.js';

// Repository organization only: no unauthenticated endpoints or write services.
@Module({
  imports: [
    TypeOrmModule.forFeature([
      CountryEntity,
      AdminAreaEntity,
      PlaceEntity,
      SpeciesDistributionEntity,
    ]),
  ],
  exports: [TypeOrmModule],
})
export class GeographyModule {}
