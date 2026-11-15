import { containsCoordinate } from './region-geometry';
import type { Polygon, MultiPolygon } from 'geojson';

describe('Local region geometry', () => {
  const square: Polygon = {
    type: 'Polygon',
    coordinates: [
      [
        [0, 0],
        [10, 0],
        [10, 10],
        [0, 10],
        [0, 0],
      ],
    ],
  };
  it('distinguishes interior, exterior and boundary coordinates', () => {
    expect(containsCoordinate(square, [5, 5])).toBe(true);
    expect(containsCoordinate(square, [12, 5])).toBe(false);
    expect(containsCoordinate(square, [0, 5])).toBe(true);
    expect(containsCoordinate(square, [Number.NaN, 5])).toBe(false);
  });
  it('excludes holes and accepts the separate parts of a multipolygon', () => {
    const hole = [
      [2, 2],
      [4, 2],
      [4, 4],
      [2, 4],
      [2, 2],
    ];
    expect(
      containsCoordinate({ ...square, coordinates: [...square.coordinates, hole] }, [3, 3]),
    ).toBe(false);
    const multi: MultiPolygon = {
      type: 'MultiPolygon',
      coordinates: [
        square.coordinates,
        [
          [
            [20, 20],
            [25, 20],
            [25, 25],
            [20, 25],
            [20, 20],
          ],
        ],
      ],
    };
    expect(containsCoordinate(multi, [23, 23])).toBe(true);
    expect(containsCoordinate(multi, [15, 15])).toBe(false);
  });
});
