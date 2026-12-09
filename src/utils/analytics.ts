import type { BlueprintElement, BlueprintProject, ConstructionPhase, MaterialType } from '../types/blueprint';

export interface ProjectAnalytics {
  totalElements: number;
  boundingBox: {
    width: number;
    height: number;
    depth: number;
    minX: number;
    maxX: number;
    minY: number;
    maxY: number;
    minZ: number;
    maxZ: number;
  };
  footprintArea: number;
  totalVolume: number;
  byMaterial: Record<MaterialType, { count: number; volume: number }>;
  byPhase: Record<ConstructionPhase, number>;
}

export function computeElementVolume(el: BlueprintElement): number {
  const [w, h, d] = el.size;
  switch (el.type) {
    case 'cylinder':
    case 'column': {
      const r = Math.max(w, d) / 2;
      return el.type === 'cylinder' ? Math.PI * r * r * h : w * h * d;
    }
    case 'dome': {
      const r = Math.max(w, d) / 2;
      // Thin shell approx 15% of hemisphere volume
      return (2 / 3) * Math.PI * r * r * Math.max(h, r) * 0.18;
    }
    case 'cone': {
      const r = Math.max(w, d) / 2;
      return (1 / 3) * Math.PI * r * r * h;
    }
    case 'arch': {
      return w * h * d * 0.35;
    }
    case 'ramp':
    case 'roof': {
      return w * h * d * 0.5;
    }
    case 'cable': {
      if (el.endPosition) {
        const dx = el.endPosition[0] - el.position[0];
        const dy = el.endPosition[1] - el.position[1];
        const dz = el.endPosition[2] - el.position[2];
        const len = Math.hypot(dx, dy, dz);
        const r = Math.max(w, 0.05);
        return Math.PI * r * r * len;
      }
      return Math.PI * (w / 2) * (w / 2) * h;
    }
    default: {
      let vol = w * h * d;
      if (el.type === 'wall' && el.openings) {
        for (const op of el.openings) {
          vol = Math.max(0.1, vol - op.width * op.height * Math.min(w, d));
        }
      }
      return vol;
    }
  }
}

export function computeProjectAnalytics(project: BlueprintProject): ProjectAnalytics {
  const byMaterial: Record<MaterialType, { count: number; volume: number }> = {
    concrete: { count: 0, volume: 0 },
    steel: { count: 0, volume: 0 },
    glass: { count: 0, volume: 0 },
    brick: { count: 0, volume: 0 },
    timber: { count: 0, volume: 0 },
    asphalt: { count: 0, volume: 0 },
    stone: { count: 0, volume: 0 },
    copper: { count: 0, volume: 0 },
  };

  const byPhase: Record<ConstructionPhase, number> = {
    1: 0,
    2: 0,
    3: 0,
    4: 0,
    5: 0,
    6: 0,
  };

  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  let totalVolume = 0;

  for (const el of project.elements) {
    const vol = computeElementVolume(el);
    totalVolume += vol;
    byMaterial[el.material].count += 1;
    byMaterial[el.material].volume += vol;
    byPhase[el.phase] += 1;

    if (el.type === 'cable' && el.endPosition) {
      minX = Math.min(minX, el.position[0], el.endPosition[0]);
      maxX = Math.max(maxX, el.position[0], el.endPosition[0]);
      minY = Math.min(minY, el.position[1], el.endPosition[1]);
      maxY = Math.max(maxY, el.position[1], el.endPosition[1]);
      minZ = Math.min(minZ, el.position[2], el.endPosition[2]);
      maxZ = Math.max(maxZ, el.position[2], el.endPosition[2]);
    } else {
      const [x, y, z] = el.position;
      const [w, h, d] = el.size;
      minX = Math.min(minX, x - w / 2);
      maxX = Math.max(maxX, x + w / 2);
      minY = Math.min(minY, y);
      maxY = Math.max(maxY, y + h);
      minZ = Math.min(minZ, z - d / 2);
      maxZ = Math.max(maxZ, z + d / 2);
    }
  }

  if (project.elements.length === 0) {
    minX = 0;
    maxX = 0;
    minY = 0;
    maxY = 0;
    minZ = 0;
    maxZ = 0;
  }

  const width = Math.max(0, maxX - minX);
  const height = Math.max(0, maxY - minY);
  const depth = Math.max(0, maxZ - minZ);

  return {
    totalElements: project.elements.length,
    boundingBox: { width, height, depth, minX, maxX, minY, maxY, minZ, maxZ },
    footprintArea: width * depth,
    totalVolume,
    byMaterial,
    byPhase,
  };
}

/**
 * Returns local progress [0..1] for an element given global timeline progress [0..1].
 * Phases 1..6 occupy sequential windows across [0..1].
 */
export function getElementAnimationProgress(
  phase: ConstructionPhase,
  globalProgress: number
): number {
  const phaseIndex = phase - 1; // 0..5
  const start = phaseIndex / 6;
  const end = (phaseIndex + 1) / 6;
  if (globalProgress <= start) return 0;
  if (globalProgress >= end) return 1;
  const t = (globalProgress - start) / (end - start);
  // Smooth cubic ease-out
  return 1 - Math.pow(1 - t, 3);
}
