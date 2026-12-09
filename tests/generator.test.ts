import { describe, it, expect, vi, afterEach } from 'vitest';
import {
  generateBlueprintWithGemini,
  generateOfflineBlueprint,
} from '../src/data/generator';

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('generateOfflineBlueprint — all building type generators', () => {
  const cases: Array<{ name: string; prompt: string; expectRooms?: boolean }> = [
    { name: 'Residential House with pool & 4 bedrooms', prompt: '2-story modern house 4 bedrooms with pool', expectRooms: true },
    { name: 'Flat-roof residential', prompt: '2-story flat roof house', expectRooms: true },
    { name: 'Commercial Office', prompt: '3-story modern glass office', expectRooms: true },
    { name: 'Hospital with helipad', prompt: '4-floor hospital with helipad', expectRooms: true },
    { name: 'School / University', prompt: '2-story school building', expectRooms: true },
    { name: 'Hotel / Resort', prompt: '3-story luxury hotel', expectRooms: true },
    { name: 'Shopping Mall', prompt: '2-story shopping mall', expectRooms: true },
    { name: 'Parking Garage', prompt: '3-level concrete parking garage', expectRooms: true },
    { name: 'Cable-Stayed Bridge', prompt: 'Cable-stayed highway bridge', expectRooms: false },
    { name: 'Arch Bridge', prompt: '40m steel arch bridge', expectRooms: false },
    { name: 'Medieval Castle', prompt: 'Medieval stone castle with 4 towers', expectRooms: true },
    { name: 'Sports Stadium', prompt: 'Circular sports arena stadium', expectRooms: true },
    { name: 'Aircraft Hangar & Airport', prompt: 'Aircraft hangar and airport terminal', expectRooms: true },
    { name: 'Geodesic Glass Greenhouse Dome', prompt: 'Geodesic glass greenhouse dome', expectRooms: true },
    { name: 'Observatory Dome Pavilion', prompt: 'Observatory dome pavilion', expectRooms: true },
    { name: 'Coastal Lighthouse Tower', prompt: 'Coastal lighthouse tower', expectRooms: false },
  ];

  for (const tc of cases) {
    it(`generates a valid, non-empty structure for: ${tc.name}`, () => {
      const project = generateOfflineBlueprint({
        prompt: tc.prompt,
        width: 16,
        depth: 12,
        height: 10,
        floors: 2,
        material: 'concrete',
        plotWidth: 22,
        plotLength: 18,
        units: 'm',
      });

      expect(project.id).toBeTruthy();
      expect(project.name).toBeTruthy();
      expect(project.elements.length).toBeGreaterThan(0);

      for (const el of project.elements) {
        expect(el.id).toBeTruthy();
        expect(el.phase).toBeGreaterThanOrEqual(1);
        expect(el.phase).toBeLessThanOrEqual(6);
        expect(el.position).toHaveLength(3);
        expect(el.size).toHaveLength(3);
        expect(el.position.every(Number.isFinite)).toBe(true);
        expect(el.size.every(Number.isFinite)).toBe(true);
      }

      if (tc.expectRooms) {
        expect(project.rooms.length).toBeGreaterThan(0);
      }
    });
  }
});

describe('generateBlueprintWithGemini — via /api/blueprint proxy & error handling', () => {
  it('parses a valid proxy response', async () => {
    const validPayload = {
      id: 'ai-villa',
      name: 'AI Villa',
      category: 'Residential',
      description: 'Generated villa',
      units: 'm',
      gridSize: 28,
      floorCount: 1,
      rooms: [],
      elements: [
        {
          id: 'slab-1',
          name: 'Foundation',
          type: 'slab',
          phase: 1,
          material: 'concrete',
          position: [0, 0, 0],
          size: [10, 0.5, 8],
        },
      ],
    };

    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({ project: validPayload }),
      })
    );

    const project = await generateBlueprintWithGemini('Modern villa', {
      maxRetries: 0,
      sleep: async () => {},
    });
    expect(project.name).toBe('AI Villa');
    expect(project.elements).toHaveLength(1);
    expect(project.rooms).toEqual([]);
  });

  it('throws friendly error on non-OK HTTP response (401 / 429)', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: false,
        status: 401,
        json: async () => ({ error: 'Gemini authentication failed.', code: 'AUTH_ERROR' }),
      })
    );

    await expect(
      generateBlueprintWithGemini('House', { maxRetries: 0, sleep: async () => {} })
    ).rejects.toThrow(/authentication failed/i);
  });

  it('throws friendly network error when fetch rejects', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('Network offline')));

    await expect(
      generateBlueprintWithGemini('Bridge', { maxRetries: 0, sleep: async () => {} })
    ).rejects.toThrow(/Could not reach the AI proxy server/i);
  });

  it('throws when proxy returns a blueprint with empty elements', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({ project: { name: 'Empty', elements: [] } }),
      })
    );

    await expect(
      generateBlueprintWithGemini('Empty', { maxRetries: 0, sleep: async () => {} })
    ).rejects.toThrow(/contained no elements/);
  });
});
