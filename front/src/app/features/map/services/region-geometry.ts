import type { MultiPolygon, Polygon, Position } from 'geojson';
import { Coordinates } from '../models/exploration';

function inRing(point: Coordinates, ring: Position[]): boolean {
  const [x, y] = point;
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    // Incluir puntos exactamente sobre un segmento del contorno.
    const cross = (x - xi) * (yj - yi) - (y - yi) * (xj - xi);
    if (
      Math.abs(cross) < 1e-10 &&
      x >= Math.min(xi, xj) &&
      x <= Math.max(xi, xj) &&
      y >= Math.min(yi, yj) &&
      y <= Math.max(yi, yj)
    )
      return true;
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

function inPolygon(point: Coordinates, rings: Position[][]): boolean {
  return (
    rings.length > 0 &&
    inRing(point, rings[0]) &&
    !rings.slice(1).some((hole) => inRing(point, hole))
  );
}

/** Consulta local; la geometría simplificada es orientativa cerca de los límites. */
export function containsCoordinate(geometry: Polygon | MultiPolygon, point: Coordinates): boolean {
  if (!Number.isFinite(point[0]) || !Number.isFinite(point[1])) return false;
  return geometry.type === 'Polygon'
    ? inPolygon(point, geometry.coordinates)
    : geometry.coordinates.some((polygon) => inPolygon(point, polygon));
}
