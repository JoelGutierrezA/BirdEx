import { BadRequestException } from '@nestjs/common';
import { objectBody } from '../auth/identity.service.js';
export const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export function text(
  value: unknown,
  name: string,
  max: number,
  empty = false,
): string {
  const hasControls =
    typeof value === 'string' &&
    value
      .split('')
      .some(
        (char) =>
          char.charCodeAt(0) < 32 &&
          !(name === 'Descripción' && [9, 10, 13].includes(char.charCodeAt(0))),
      );
  if (
    typeof value !== 'string' ||
    value.length > max ||
    (!empty && !value.trim()) ||
    hasControls
  )
    throw new BadRequestException(
      `${name}: valor inválido (máximo ${max} caracteres).`,
    );
  return value.trim();
}
export function speciesKey(value: unknown): string {
  const id = text(value, 'Especie', 100);
  if (!SLUG.test(id))
    throw new BadRequestException('Identificador de especie inválido.');
  return id;
}
export type SpeciesStatus = 'active' | 'hidden' | 'archived';
export function speciesStatus(value: unknown): SpeciesStatus {
  if (!['active', 'hidden', 'archived'].includes(String(value)))
    throw new BadRequestException('Estado inválido.');
  return value as SpeciesStatus;
}
export function catalogQuery(value: unknown, admin = false) {
  const q = objectBody(value, [
    'q',
    'family',
    'habitat',
    'region',
    'country',
    'page',
    'limit',
    ...(admin ? ['status'] : []),
  ]);
  const number = (value: unknown, fallback: number, max: number) => {
    if (value === undefined) return fallback;
    if (
      typeof value !== 'string' ||
      !/^[1-9][0-9]{0,5}$/.test(value) ||
      Number(value) > max
    )
      throw new BadRequestException('Paginación inválida.');
    return Number(value);
  };
  const result = {
    q: '',
    family: '',
    habitat: '',
    region: '',
    country: '',
    status: '',
    page: number(q['page'], 1, 10000),
    limit: number(q['limit'], 24, 100),
  };
  for (const key of ['q', 'family', 'habitat', 'region', 'country'] as const)
    if (q[key] !== undefined)
      result[key] = text(q[key], key, key === 'q' ? 160 : 100, true);
  if (result.habitat && !SLUG.test(result.habitat))
    throw new BadRequestException('Hábitat inválido.');
  if (result.region && !/^[A-Z]{2}-[A-Z0-9-]{1,50}$/.test(result.region))
    throw new BadRequestException('Región inválida.');
  if (result.country && !/^[A-Z]{2}$/.test(result.country))
    throw new BadRequestException('País inválido.');
  if (q['status'] !== undefined && q['status'] !== '')
    result.status = speciesStatus(q['status']);
  result.q = result.q
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
  return result;
}
export function catalogDraft(value: unknown) {
  const body = objectBody(value, [
    'id',
    'commonName',
    'scientificName',
    'family',
    'description',
    'habitatIds',
    'regionIds',
    'photoReferenceId',
    'distributionSource',
    'distributionApproved',
    'expectedUpdatedAt',
  ]);
  const ids = (
    key: string,
    max: number,
    required: boolean,
    pattern: RegExp,
  ) => {
    const values = body[key];
    if (
      !Array.isArray(values) ||
      values.length > max ||
      (required && !values.length) ||
      values.some(
        (v) => typeof v !== 'string' || v.length > 64 || !pattern.test(v),
      ) ||
      new Set(values).size !== values.length
    )
      throw new BadRequestException(`${key}: referencias inválidas.`);
    return values as string[];
  };
  const approved = body['distributionApproved'] ?? false;
  if (typeof approved !== 'boolean')
    throw new BadRequestException('Aprobación editorial inválida.');
  const source = text(
    body['distributionSource'] ?? '',
    'Fuente de distribución',
    1000,
    !approved,
  );
  const expected = body['expectedUpdatedAt'];
  if (
    expected !== undefined &&
    (typeof expected !== 'string' ||
      !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,6})?Z$/.test(expected) ||
      !Number.isFinite(Date.parse(expected)))
  )
    throw new BadRequestException('Versión de edición inválida.');
  const photo = text(body['photoReferenceId'] ?? '', 'Fotografía', 100, true);
  if (photo && !SLUG.test(photo))
    throw new BadRequestException('Referencia visual inválida.');
  return {
    id: speciesKey(body['id']),
    commonName: text(body['commonName'], 'Nombre común', 120),
    scientificName: text(body['scientificName'], 'Nombre científico', 160),
    family: text(body['family'], 'Familia', 100),
    description: text(body['description'], 'Descripción', 4000),
    habitatIds: ids('habitatIds', 32, true, SLUG),
    regionIds: ids('regionIds', 64, false, /^[A-Z]{2}-[A-Z0-9-]+$/),
    photoReferenceId: photo,
    distributionSource:
      source || 'Asociaciones pendientes de revisión editorial.',
    distributionApproved: approved,
    ...(expected === undefined ? {} : { expectedUpdatedAt: expected }),
  };
}
