import { TestBed } from '@angular/core/testing';
import { SIGHTING_REPOSITORY } from '../../services/sightings.service';
import { SightingPhoto } from './sighting-photo';

describe('Local photo presentation lifecycle', () => {
  const originalUrl = URL;
  let create: ReturnType<typeof vi.fn>, revoke: ReturnType<typeof vi.fn>;
  beforeEach(() => {
    create = vi.fn().mockReturnValueOnce('blob:first').mockReturnValue('blob:second');
    revoke = vi.fn();
    vi.stubGlobal(
      'URL',
      Object.assign(class extends originalUrl {}, {
        createObjectURL: create,
        revokeObjectURL: revoke,
      }),
    );
    TestBed.configureTestingModule({
      providers: [
        {
          provide: SIGHTING_REPOSITORY,
          useValue: {
            load: async () => ({ sightings: [], issue: null, cleanupPending: false }),
            getPhoto: async () => undefined,
          },
        },
      ],
    });
  });
  afterEach(() => {
    TestBed.resetTestingModule();
    vi.unstubAllGlobals();
  });
  it('revokes preview URLs when a photo changes and when the component is destroyed', async () => {
    const fixture = TestBed.createComponent(SightingPhoto);
    fixture.componentRef.setInput('blob', new Blob(['one']));
    await fixture.whenStable();
    expect(fixture.nativeElement.querySelector('img')?.getAttribute('src')).toBe('blob:first');
    fixture.componentRef.setInput('blob', new Blob(['two']));
    await fixture.whenStable();
    expect(revoke).toHaveBeenCalledWith('blob:first');
    fixture.destroy();
    expect(revoke).toHaveBeenCalledWith('blob:second');
  });
  it('shows a clear missing-photo state without breaking the record', async () => {
    const fixture = TestBed.createComponent(SightingPhoto);
    fixture.componentRef.setInput('photoId', 'missing');
    await fixture.whenStable();
    expect(fixture.nativeElement.textContent).toContain('Fotografía no disponible');
    expect(create).not.toHaveBeenCalled();
  });
});
