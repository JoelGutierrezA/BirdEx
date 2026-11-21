import { BadRequestException } from '@nestjs/common';
import { objectBody } from '../auth/identity.service.js';
import { UUID } from '../auth/jwt-verifier.js';

export type UserRole = 'usuario' | 'administrador';
export const USER_STATUSES = [
  'active',
  'pending_legal',
  'suspended',
  'deleting',
  'deleted',
];
export function userId(id: string) {
  if (!UUID.test(id)) throw new BadRequestException('Identificador inválido.');
  return id;
}
export class UserInputDto {
  static parse(value: unknown, creating = false) {
    const body = objectBody(
      value,
      creating
        ? ['username', 'publicName', 'role', 'email', 'status']
        : ['username', 'publicName', 'role'],
    );
    if (
      typeof body['username'] !== 'string' ||
      !/^[A-Za-z0-9_]{3,40}$/.test(body['username']) ||
      typeof body['publicName'] !== 'string' ||
      !body['publicName'].trim() ||
      body['publicName'].length > 100 ||
      typeof body['role'] !== 'string' ||
      !['usuario', 'administrador'].includes(body['role'])
    )
      throw new BadRequestException(
        'Nombre de usuario (3–40 caracteres), nombre público (1–100) y rol válidos son obligatorios.',
      );
    const result = {
      username: body['username'],
      publicName: body['publicName'].trim(),
      role: body['role'] as UserRole,
    };
    if (!creating) return result;
    if (
      typeof body['email'] !== 'string' ||
      body['email'].length > 254 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(body['email']) ||
      typeof body['status'] !== 'string' ||
      !['active', 'suspended'].includes(body['status'])
    )
      throw new BadRequestException('Correo y estado inicial inválidos.');
    return {
      ...result,
      email: body['email'].trim(),
      status: body['status'] as 'active' | 'suspended',
    };
  }
}
export class UserListDto {
  static parse(value: unknown) {
    const body = objectBody(value, ['q', 'status', 'role', 'page', 'limit']);
    const integer = (value: unknown, fallback: number) =>
      value === undefined
        ? fallback
        : typeof value === 'number'
          ? value
          : typeof value === 'string' && /^\d+$/.test(value)
            ? Number(value)
            : NaN;
    const page = integer(body['page'], 1),
      limit = integer(body['limit'], 10);
    if (
      !Number.isInteger(page) ||
      page < 1 ||
      page > 100000 ||
      !Number.isInteger(limit) ||
      limit < 1 ||
      limit > 50 ||
      (body['q'] !== undefined &&
        (typeof body['q'] !== 'string' || body['q'].length > 100)) ||
      (body['role'] !== undefined &&
        (typeof body['role'] !== 'string' ||
          !['', 'usuario', 'administrador'].includes(body['role']))) ||
      (body['status'] !== undefined &&
        (typeof body['status'] !== 'string' ||
          !['', ...USER_STATUSES].includes(body['status'])))
    )
      throw new BadRequestException('Filtros o paginación inválidos.');
    return {
      page,
      limit,
      q: body['q'] ?? '',
      role: body['role'] ?? '',
      status: body['status'] ?? '',
    };
  }
}
export function statusInput(value: unknown) {
  const body = objectBody(value, ['status']);
  if (
    typeof body['status'] !== 'string' ||
    !['active', 'suspended'].includes(body['status'])
  )
    throw new BadRequestException('Estado inválido.');
  return body['status'] as 'active' | 'suspended';
}
