import { Injectable, Injector, inject } from '@angular/core';
import { toObservable } from '@angular/core/rxjs-interop';
import { combineLatest, map, Observable, catchError, of } from 'rxjs';
import { CatalogService } from '../../../../shared/catalog/services/catalog.service';
import { DEMO_OBSERVER_NAME } from '../../../../shared/session/demo-session.service';
import { PreferencesService } from '../../settings/services/preferences.service';
import { SightingsService } from '../../sightings/services/sightings.service';
import { communityRepresentation } from '../../sightings/models/sighting-privacy';
import { MockCommunitySource } from '../data/observers.mock';
import {
  CommunityProfile,
  CommunityFeed,
  CommunityFeedSighting,
  CommunitySource,
  CommunitySighting,
  ObserverSource,
  ObserverSummary,
  SharedBird,
  SharedSpecies,
} from '../models/community';

/** Proyección segura compartida por mock y vista previa. Sin escrituras ni publicación. */
export function projectProfile(
  observer: ObserverSource,
  birds: readonly SharedBird[],
): CommunityProfile {
  if (observer.profileVisibility !== 'public') return { state: 'private', id: observer.id };
  const known = new Set(birds.map((bird) => bird.id));
  const sightings: CommunitySighting[] = observer.sightings
    .flatMap((record) => {
      const safe = communityRepresentation(record, observer.profileVisibility, known);
      const bird = birds.find((bird) => bird.id === safe?.birdId);
      if (!safe || !bird) return [];
      const publicBird: SharedBird = {
        id: bird.id,
        commonName: bird.commonName,
        scientificName: bird.scientificName,
        photo: bird.photo,
      };
      return [
        {
          id: safe.id,
          bird: publicBird,
          observedOn: safe.observedOn,
          location: safe.location,
          sharedComment: record.sharedComment ?? null,
          referencePhoto: record.useCatalogPhoto ? bird.photo : null,
        },
      ];
    })
    .sort((a, b) => b.observedOn.localeCompare(a.observedOn) || a.id.localeCompare(b.id));
  const species = new Map<string, SharedSpecies>();
  for (const sighting of sightings) {
    const previous = species.get(sighting.bird.id);
    species.set(sighting.bird.id, {
      bird: sighting.bird,
      sightingCount: (previous?.sightingCount ?? 0) + 1,
    });
  }
  return {
    state: 'public',
    id: observer.id,
    name: observer.name,
    initials: observer.initials,
    bio: observer.bio,
    region: observer.region,
    sightings,
    album: [...species.values()].sort((a, b) =>
      a.bird.commonName.localeCompare(b.bird.commonName, 'es'),
    ),
    stats: { species: species.size, sightings: sightings.length },
  };
}
@Injectable({ providedIn: 'root' })
export class CommunityService {
  private readonly source =
    inject(CommunitySource, { optional: true }) ?? inject(MockCommunitySource);
  private readonly catalog = inject(CatalogService);
  private readonly injector = inject(Injector);
  private localPreview?: Observable<CommunityProfile>;

  observers(): Observable<readonly ObserverSummary[]> {
    return this.source.observers().pipe(
      map((observers) =>
        observers.map((observer) =>
          observer.profileVisibility === 'public'
            ? {
                id: observer.id,
                state: 'public' as const,
                name: observer.name,
                initials: observer.initials,
              }
            : { id: observer.id, state: 'private' as const },
        ),
      ),
      catchError(() => of([])),
    );
  }
  /** Solo mocks autorizados; el historial personal nunca forma parte de esta consulta. */
  latestSightings(): Observable<CommunityFeed> {
    return combineLatest([this.source.observers(), this.catalog.search()]).pipe(
      map(([observers, birds]) => {
        const sightings: CommunityFeedSighting[] = observers.flatMap((observer) => {
          const profile = projectProfile(observer, birds);
          if (profile.state !== 'public') return [];
          return profile.sightings.map((sighting) => ({
            ...sighting,
            observer: { id: profile.id, name: profile.name, initials: profile.initials },
          }));
        });
        sightings.sort(
          (a, b) =>
            b.observedOn.localeCompare(a.observedOn) ||
            a.observer.id.localeCompare(b.observer.id) ||
            a.id.localeCompare(b.id),
        );
        return { state: 'ready' as const, sightings: sightings.slice(0, 5) };
      }),
      catchError(() => of({ state: 'unavailable' as const })),
    );
  }

  profile(id: string): Observable<CommunityProfile> {
    return combineLatest([this.source.observers(), this.catalog.search()]).pipe(
      map(([observers, birds]) => {
        const observer = observers.find((observer) => observer.id === id);
        return observer ? projectProfile(observer, birds) : { state: 'missing' as const };
      }),
      catchError(() => of({ state: 'unavailable' as const })),
    );
  }
  /** Esta consulta local está separada de los observadores mock y nunca los modifica.
   * Copia explícita: no incorpora comentarios ni fotos personales a una vista pública.
   */
  preview(): Observable<CommunityProfile> {
    return (this.localPreview ??= this.createPreview());
  }

  private createPreview(): Observable<CommunityProfile> {
    const personal = this.injector.get(SightingsService);
    const preferences = this.injector.get(PreferencesService);
    const options = { injector: this.injector };
    return combineLatest([
      toObservable(personal.records, options),
      toObservable(preferences.profileVisibility, options),
      toObservable(personal.loading, options),
      toObservable(personal.issue, options),
      this.catalog.search(),
    ]).pipe(
      map(([records, visibility, loading, issue, birds]) => {
        if (visibility !== 'public') return { state: 'private' as const, id: 'local-preview' };
        if (loading) return { state: 'loading' as const };
        if (issue) return { state: 'unavailable' as const };
        return projectProfile(
          {
            id: 'local-preview',
            name: DEMO_OBSERVER_NAME,
            initials: 'EX',
            bio: 'Vista previa local de tus especies compartidas.',
            region: '',
            profileVisibility: visibility,
            sightings: records.map((record) => ({
              id: record.id,
              birdId: record.birdId,
              observedOn: record.observedOn,
              revision: record.revision,
              visibility: record.visibility,
              location: record.location,
              publicLocationMode: record.publicLocationMode,
              comments: '',
              photoId: null,
            })),
          },
          birds,
        );
      }),
      catchError(() => of({ state: 'unavailable' as const })),
    );
  }
  sightings(id: string) {
    return this.profile(id).pipe(
      map((profile) => (profile.state === 'public' ? profile.sightings : [])),
    );
  }
  sharedSpecies(id: string) {
    return this.profile(id).pipe(
      map((profile) => (profile.state === 'public' ? profile.album : [])),
    );
  }
  statistics(id: string) {
    return this.profile(id).pipe(
      map((profile) => (profile.state === 'public' ? profile.stats : null)),
    );
  }
}
