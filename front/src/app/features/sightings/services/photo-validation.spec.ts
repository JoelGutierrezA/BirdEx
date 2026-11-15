import { MAX_PHOTO_BYTES } from '../models/sighting';
import { validatePhoto } from './photo-validation';

describe('Sighting photo file policy', () => {
  beforeEach(async () => {
    const { Blob: NativeBlob } = await vi.importActual<{ Blob: typeof Blob }>('node:buffer');
    vi.stubGlobal('Blob', NativeBlob);
  });
  afterEach(() => vi.unstubAllGlobals());
  it('accepts compatible MIME types with matching binary signatures', async () => {
    for (const [type, bytes] of [
      ['image/png', [137, 80, 78, 71, 13, 10, 26, 10]],
      ['image/jpeg', [255, 216, 255, 1]],
      ['image/webp', [82, 73, 70, 70, 0, 0, 0, 0, 87, 69, 66, 80]],
    ] as const)
      expect((await validatePhoto(new Blob([new Uint8Array(bytes)], { type }))).type).toBe(type);
  });
  it('rejects unsupported, empty, mismatched and oversized files', async () => {
    await expect(validatePhoto(new Blob(['photo'], { type: 'image/heic' }))).rejects.toThrow(
      'HEIC',
    );
    await expect(validatePhoto(new Blob([], { type: 'image/png' }))).rejects.toThrow('Selecciona');
    await expect(
      validatePhoto(new Blob(['<svg>not a PNG</svg>'], { type: 'image/png' })),
    ).rejects.toThrow('contenido');
    await expect(
      validatePhoto(new Blob([new Uint8Array(MAX_PHOTO_BYTES + 1)], { type: 'image/png' })),
    ).rejects.toThrow('8 MB');
  });
});
