import { describe, it, expect } from 'vitest';
import {
  computeElementVolume,
  computeProjectAnalytics,
  getElementAnimationProgress,
} from '../src/utils/analytics';
import type { BlueprintElement, BlueprintProject } from '../src/types/blueprint';

describe('analytics — volume, bounding box, and animation timing', () => {
  it('computes volume for all primitive types', () => {
    const mk = (type: BlueprintElement['type'], extra: Partial<BlueprintElement> = {}): BlueprintElement => ({
      id: `el-${type}`,
      name: type,
      type,
      phase: 1,
      material: 'concrete',
      position: [0, 0, 0],
      size: [4, 3, 2],
      ...extra,
    });

    expect(computeElementVolume(mk('slab'))).toBe(24);
    expect(computeElementVolume(mk('column'))).toBe(24);
    expect(computeElementVolume(mk('cylinder'))).toBeCloseTo(Math.PI * 4 * 3, 4);
    expect(computeElementVolume(mk('dome'))).toBeGreaterThan(0);
    expect(computeElementVolume(mk('cone'))).toBeCloseTo((1 / 3) * Math.PI * 4 * 3, 4);
    expect(computeElementVolume(mk('arch'))).toBeCloseTo(24 * 0.35, 4);
    expect(computeElementVolume(mk('ramp'))).toBe(12);
    expect(computeElementVolume(mk('roof'))).toBe(12);
    expect(
      computeElementVolume(
        mk('wall', {
          size: [10, 3, 0.3],
          openings: [{ type: 'door', offset: 0, width: 2, height: 2, sillHeight: 0 }],
        })
      )
    ).toBeCloseTo(10 * 3 * 0.3 - 2 * 2 * 0.3, 4);
    expect(
      computeElementVolume(
        mk('cable', { position: [0, 0, 0], endPosition: [0, 10, 0], size: [0.1, 0, 0] })
      )
    ).toBeCloseTo(Math.PI * 0.01 * 10, 4);
    expect(computeElementVolume(mk('cable', { size: [0.2, 5, 0] }))).toBeGreaterThan(0);
  });

  it('handles empty project and multi-element projects including cables', () => {
    const empty: BlueprintProject = {
      id: 'empty',
      name: 'Empty',
      category: 'Custom',
      description: '',
      units: 'm',
      gridSize: 20,
      rooms: [],
      elements: [],
    };
    const emptyStats = computeProjectAnalytics(empty);
    expect(emptyStats.totalElements).toBe(0);
    expect(emptyStats.footprintArea).toBe(0);
    expect(emptyStats.totalVolume).toBe(0);

    const proj: BlueprintProject = {
      ...empty,
      elements: [
        {
          id: 's1',
          name: 'Slab',
          type: 'slab',
          phase: 1,
          material: 'concrete',
          position: [0, 0, 0],
          size: [10, 0.5, 6],
        },
        {
          id: 'c1',
          name: 'Cable',
          type: 'cable',
          phase: 5,
          material: 'steel',
          position: [-5, 10, 0],
          endPosition: [5, 2, 0],
          size: [0.1, 0, 0],
        },
      ],
    };
    const stats = computeProjectAnalytics(proj);
    expect(stats.totalElements).toBe(2);
    expect(stats.boundingBox.width).toBe(10);
    expect(stats.boundingBox.height).toBe(10);
    expect(stats.byPhase[1]).toBe(1);
    expect(stats.byPhase[5]).toBe(1);
  });

  it('computes smooth element phase progress', () => {
    expect(getElementAnimationProgress(1, 0)).toBe(0);
    expect(getElementAnimationProgress(1, 1)).toBe(1);
    expect(getElementAnimationProgress(6, 0.5)).toBe(0);
    const mid = getElementAnimationProgress(1, 1 / 12);
    expect(mid).toBeGreaterThan(0.5);
    expect(mid).toBeLessThan(1);
  });
});
