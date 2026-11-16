import { TestBed } from '@angular/core/testing';
import { BIRDS } from '../../../../../shared/catalog/data/birds.mock';
import { MOCK_OBSERVERS } from '../../data/observers.mock';
import { projectProfile } from '../../services/community.service';
import { PublicSightingMap } from './public-sighting-map';

const mock = vi.hoisted(() => ({ maps: [] as any[], markers: [] as any[] }));
vi.mock('maplibre-gl', () => ({
  getVersion: () => 'test',
  setWorkerUrl: vi.fn(),
  Map: class {
    handlers: Record<string, Function> = {};
    flyTo = vi.fn();
    remove = vi.fn();
    resize = vi.fn();
    addControl = vi.fn();
    getSource = vi.fn();
    addSource = vi.fn();
    addLayer = vi.fn();
    getCanvas = () => document.createElement('canvas');
    on(event: string, callbackOrLayer: any, callback?: any) {
      if (typeof callbackOrLayer === 'function') this.handlers[event] = callbackOrLayer;
    }
    constructor(public options: any) {
      mock.maps.push(this);
    }
  },
  Marker: class {
    setLngLat = vi.fn(() => this);
    addTo = vi.fn(() => this);
    remove = vi.fn();
    getElement = () => document.createElement('span');
    constructor() {
      mock.markers.push(this);
    }
  },
  NavigationControl: class {},
  ScaleControl: class {},
}));
const profile = projectProfile(MOCK_OBSERVERS[0], BIRDS);
if (profile.state !== 'public') throw new Error('Expected public fixture');
const record = {
  ...profile.sightings[1],
  observer: { id: profile.id, name: profile.name, initials: profile.initials },
};
describe('Public map resources, pins and failure states', () => {
  beforeEach(() => {
    mock.maps.length = 0;
    mock.markers.length = 0;
    vi.stubGlobal('WebGL2RenderingContext', class {});
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
      getExtension: () => ({ loseContext: vi.fn() }),
    } as never);
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });
  it('centers and replaces pins using public coordinates, removes previous resources on hidden selection, and disposes on destroy', async () => {
    const fixture = TestBed.createComponent(PublicSightingMap);
    fixture.componentRef.setInput('record', record);
    await fixture.whenStable();
    await vi.waitFor(() => expect(mock.maps).toHaveLength(1));
    await fixture.whenStable();
    expect(mock.maps[0].options.center).toEqual([-70.65, -33.45]);
    expect(mock.markers[0].setLngLat).toHaveBeenCalledWith([-70.65, -33.45]);
    const first = mock.markers[0];
    fixture.componentRef.setInput('record', {
      ...record,
      id: 'another',
      location: { ...record.location!, latitude: -34.45, longitude: -71.65 },
    });
    await fixture.whenStable();
    expect(mock.maps).toHaveLength(1);
    expect(first.remove).toHaveBeenCalled();
    expect(mock.maps[0].flyTo).toHaveBeenLastCalledWith(
      expect.objectContaining({ center: [-71.65, -34.45] }),
    );
    fixture.componentRef.setInput('record', { ...record, location: null });
    await fixture.whenStable();
    expect(fixture.nativeElement.querySelector('app-map-canvas')).toBeNull();
    expect(mock.maps[0].remove).toHaveBeenCalled();
    expect(fixture.nativeElement.textContent).toContain('Ubicación protegida');
    fixture.componentRef.setInput('record', record);
    await fixture.whenStable();
    await vi.waitFor(() => expect(mock.maps).toHaveLength(2));
    fixture.destroy();
    expect(mock.maps[1].remove).toHaveBeenCalled();
  });
  it('shows a clear WebGL fallback while preserving the public location explanation', async () => {
    vi.stubGlobal('WebGL2RenderingContext', undefined);
    const fixture = TestBed.createComponent(PublicSightingMap);
    fixture.componentRef.setInput('record', record);
    await fixture.whenStable();
    expect(fixture.nativeElement.textContent).toContain('WebGL 2');
    expect(fixture.nativeElement.textContent).toContain('Ubicación pública aproximada');
    expect(mock.maps).toHaveLength(0);
  });
  it('reports basemap errors, supports retry and cleans up both map instances', async () => {
    const fixture = TestBed.createComponent(PublicSightingMap);
    fixture.componentRef.setInput('record', record);
    await fixture.whenStable();
    await vi.waitFor(() => expect(mock.maps).toHaveLength(1));
    mock.maps[0].handlers.error();
    await fixture.whenStable();
    expect(fixture.nativeElement.textContent).toContain('No pudimos cargar el fondo del mapa');
    (fixture.nativeElement.querySelector('button') as HTMLButtonElement).click();
    await fixture.whenStable();
    await vi.waitFor(() => expect(mock.maps).toHaveLength(2));
    expect(mock.maps[0].remove).toHaveBeenCalled();
    fixture.destroy();
    expect(mock.maps[1].remove).toHaveBeenCalled();
  });
});
