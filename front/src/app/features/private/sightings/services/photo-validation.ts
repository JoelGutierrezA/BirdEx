import { MAX_PHOTO_BYTES, PHOTO_TYPES, SightingError } from '../models/sighting';

export async function validatePhoto(blob: Blob): Promise<Blob> {
  if (!PHOTO_TYPES.includes(blob.type as (typeof PHOTO_TYPES)[number]) || blob.size === 0)
    throw new SightingError(
      'photo',
      'Selecciona una fotografía JPG, PNG o WebP. Otros formatos, como HEIC, deben convertirse antes.',
    );
  if (blob.size > MAX_PHOTO_BYTES)
    throw new SightingError(
      'photo',
      'La fotografía supera el máximo de 8 MB. Elige una imagen más pequeña.',
    );
  const bytes = new Uint8Array(await blob.slice(0, 12).arrayBuffer());
  const png = [137, 80, 78, 71, 13, 10, 26, 10].every((value, index) => bytes[index] === value);
  const jpeg = bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255;
  const webp =
    String.fromCharCode(...bytes.slice(0, 4)) === 'RIFF' &&
    String.fromCharCode(...bytes.slice(8, 12)) === 'WEBP';
  if (!(
    (blob.type === 'image/png' && png) ||
    (blob.type === 'image/jpeg' && jpeg) ||
    (blob.type === 'image/webp' && webp)
  ))
    throw new SightingError(
      'photo',
      'El contenido de la fotografía no coincide con un formato compatible. Prueba con otra imagen.',
    );
  return new Blob([blob], { type: blob.type });
}

export async function decodePhoto(blob: Blob): Promise<void> {
  const url = URL.createObjectURL(blob);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    if (!image.naturalWidth || !image.naturalHeight) throw new Error('empty');
  } catch {
    throw new SightingError(
      'photo',
      'No pudimos leer la fotografía. El archivo puede estar dañado; elige otra imagen.',
    );
  } finally {
    URL.revokeObjectURL(url);
  }
}
