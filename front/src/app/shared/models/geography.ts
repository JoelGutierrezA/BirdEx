export interface Country {
  readonly id: string;
  readonly name: string;
}

export interface Region {
  readonly id: string;
  readonly countryId: string;
  readonly name: string;
  readonly shortName: string;
}

export interface Municipality {
  readonly id: string;
  readonly countryId: string;
  readonly regionId: string;
  readonly name: string;
}

export interface Place {
  readonly id: string;
  readonly countryId: string;
  readonly regionId: string;
  readonly municipalityId?: string;
  readonly name: string;
}

/** IDs separados de las etiquetas; permite incorporar comunas y lugares más adelante. */
export interface GeographicAssociation {
  readonly countryId: string;
  readonly regionId: string;
  readonly municipalityId?: string;
  readonly placeId?: string;
}
