import { DOCUMENT } from '@angular/common';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { Coordinates } from '../models/exploration';

export type GeolocationFailure = 'unsupported' | 'denied' | 'unavailable' | 'timeout';

export class LocationError extends Error {
  constructor(readonly reason: GeolocationFailure) {
    super(reason);
  }
}

@Injectable({ providedIn: 'root' })
export class GeolocationService {
  private readonly document = inject(DOCUMENT);

  /** Solo se suscribe al pulsar «Mi ubicación»; no observa ni transmite coordenadas. */
  locate(): Observable<Coordinates> {
    return new Observable((subscriber) => {
      const geolocation = this.document.defaultView?.navigator.geolocation;
      if (!geolocation) {
        subscriber.error(new LocationError('unsupported'));
        return;
      }
      geolocation.getCurrentPosition(
        ({ coords }) => {
          if (!Number.isFinite(coords.longitude) || !Number.isFinite(coords.latitude)) {
            subscriber.error(new LocationError('unavailable'));
            return;
          }
          subscriber.next([coords.longitude, coords.latitude]);
          subscriber.complete();
        },
        (error) =>
          subscriber.error(
            new LocationError(
              error.code === 1 ? 'denied' : error.code === 3 ? 'timeout' : 'unavailable',
            ),
          ),
        { enableHighAccuracy: false, timeout: 10000, maximumAge: 60000 },
      );
    });
  }
}
