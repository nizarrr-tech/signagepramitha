export interface LayoutZone {
  id: string;
  name: string;
  x: number;
  y: number;
  width: number;
  height: number;
  zIndex: number;
  background?: string;
  border?: string;
  radius?: number;
  opacity?: number;
  fitMode?: 'cover' | 'contain' | 'fill';
  widgetType?: string;
  playlistId?: string | null;
  config?: Record<string, any>;
}

const VALID_FIT_MODES = ['cover', 'contain', 'fill'];

export function validateLayoutZones(zones: any[]): { valid: boolean; errors: string[] } {
  const errors: string[] = [];
  if (!Array.isArray(zones)) {
    return { valid: false, errors: ['zones must be an array'] };
  }

  const seenIds = new Set<string>();
  zones.forEach((z, idx) => {
    const prefix = `Zone[${idx}]`;
    if (!z || typeof z !== 'object') {
      errors.push(`${prefix} must be an object`);
      return;
    }
    if (!z.id || typeof z.id !== 'string') {
      errors.push(`${prefix}.id is required`);
    } else if (seenIds.has(z.id)) {
      errors.push(`${prefix}.id '${z.id}' is duplicated`);
    } else {
      seenIds.add(z.id);
    }

    if (typeof z.x !== 'number' || z.x < 0 || z.x > 100) {
      errors.push(`${prefix}.x must be a percentage between 0 and 100`);
    }
    if (typeof z.y !== 'number' || z.y < 0 || z.y > 100) {
      errors.push(`${prefix}.y must be a percentage between 0 and 100`);
    }
    if (typeof z.width !== 'number' || z.width <= 0 || z.width > 100) {
      errors.push(`${prefix}.width must be > 0 and <= 100`);
    }
    if (typeof z.height !== 'number' || z.height <= 0 || z.height > 100) {
      errors.push(`${prefix}.height must be > 0 and <= 100`);
    }
    if (typeof z.x === 'number' && typeof z.width === 'number' && z.x + z.width > 100.05) {
      errors.push(`${prefix} x + width exceeds 100%`);
    }
    if (typeof z.y === 'number' && typeof z.height === 'number' && z.y + z.height > 100.05) {
      errors.push(`${prefix} y + height exceeds 100%`);
    }
    if (z.opacity !== undefined && (typeof z.opacity !== 'number' || z.opacity < 0 || z.opacity > 1)) {
      errors.push(`${prefix}.opacity must be between 0 and 1`);
    }
    if (z.fitMode !== undefined && !VALID_FIT_MODES.includes(z.fitMode)) {
      errors.push(`${prefix}.fitMode must be one of ${VALID_FIT_MODES.join(', ')}`);
    }
  });

  return { valid: errors.length === 0, errors };
}
