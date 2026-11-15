import { DOCUMENT } from '@angular/common';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { GeolocationService } from './geolocation.service';

describe('GeolocationService', () => {
  const coordinate = { coords: { longitude: -70.66, latitude: -33.45 } } as GeolocationPosition;
  let getCurrentPosition: ReturnType<typeof vi.fn<Geolocation['getCurrentPosition']>>;
  let browser: { geolocation?: { getCurrentPosition: typeof getCurrentPosition } };
  beforeEach(() => {
    getCurrentPosition = vi.fn<Geolocation['getCurrentPosition']>();
    browser = { geolocation: { getCurrentPosition } };
    TestBed.configureTestingModule({
      providers: [{ provide: DOCUMENT, useValue: { defaultView: { navigator: browser } } }],
    });
  });

  it('does not request permission before subscription and returns the authorized coordinates', async () => {
    getCurrentPosition.mockImplementation((success) => success(coordinate));
    const request = TestBed.inject(GeolocationService).locate();
    expect(getCurrentPosition).not.toHaveBeenCalled();
    expect(await firstValueFrom(request)).toEqual([-70.66, -33.45]);
    expect(getCurrentPosition).toHaveBeenCalledWith(expect.any(Function), expect.any(Function), {
      enableHighAccuracy: false,
      timeout: 10000,
      maximumAge: 60000,
    });
  });

  it.each([
    [1, 'denied'],
    [2, 'unavailable'],
    [3, 'timeout'],
  ] as const)('classifies browser error %s as %s', async (code, reason) => {
    getCurrentPosition.mockImplementation((_, failure) =>
      failure!({ code } as GeolocationPositionError),
    );
    await expect(firstValueFrom(TestBed.inject(GeolocationService).locate())).rejects.toMatchObject(
      { reason },
    );
  });

  it('handles browsers without geolocation', async () => {
    browser.geolocation = undefined;
    await expect(firstValueFrom(TestBed.inject(GeolocationService).locate())).rejects.toMatchObject(
      { reason: 'unsupported' },
    );
  });

  it('ignores a late position after cancellation', () => {
    let callback: PositionCallback | undefined;
    getCurrentPosition.mockImplementation((success) => {
      callback = success;
    });
    const next = vi.fn();
    const subscription = TestBed.inject(GeolocationService).locate().subscribe(next);
    subscription.unsubscribe();
    callback!(coordinate);
    expect(next).not.toHaveBeenCalled();
  });
});
