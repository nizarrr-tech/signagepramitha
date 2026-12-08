import { validateLayoutZones } from './layout-validator';

describe('validateLayoutZones', () => {
  it('accepts valid percentage zones', () => {
    const res = validateLayoutZones([
      { id: 'z1', name: 'Main', x: 0, y: 0, width: 70, height: 100, zIndex: 1, fitMode: 'cover', opacity: 1 },
      { id: 'z2', name: 'Side', x: 70, y: 0, width: 30, height: 100, zIndex: 2, fitMode: 'contain', opacity: 0.9 },
    ]);
    expect(res.valid).toBe(true);
    expect(res.errors).toEqual([]);
  });

  it('rejects zones exceeding 100%', () => {
    const res = validateLayoutZones([
      { id: 'z1', name: 'Overflow', x: 60, y: 0, width: 50, height: 50, zIndex: 1 },
    ]);
    expect(res.valid).toBe(false);
    expect(res.errors.some(e => e.includes('exceeds 100%'))).toBe(true);
  });

  it('rejects negative coordinates and zero dimensions', () => {
    const res = validateLayoutZones([
      { id: 'z1', name: 'Bad', x: -5, y: 0, width: 0, height: 10, zIndex: 1 },
    ]);
    expect(res.valid).toBe(false);
    expect(res.errors.length).toBeGreaterThanOrEqual(2);
  });

  it('rejects duplicate zone ids and invalid fitMode', () => {
    const res = validateLayoutZones([
      { id: 'dup', name: 'A', x: 0, y: 0, width: 50, height: 50, zIndex: 1, fitMode: 'stretch' },
      { id: 'dup', name: 'B', x: 50, y: 0, width: 50, height: 50, zIndex: 2 },
    ]);
    expect(res.valid).toBe(false);
    expect(res.errors.some(e => e.includes('duplicated'))).toBe(true);
    expect(res.errors.some(e => e.includes('fitMode'))).toBe(true);
  });
});
