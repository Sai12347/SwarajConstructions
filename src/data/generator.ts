import {
  BlueprintElement,
  BlueprintProject,
  MaterialType,
  RoomDefinition,
  RoomType,
} from '../types/blueprint';

export interface ParametricOptions {
  prompt: string;
  width: number;
  depth: number;
  height: number;
  floors: number;
  material: MaterialType;
  /** Optional exact user field / plot width & length in meters */
  plotWidth?: number;
  plotLength?: number;
  units?: 'm' | 'ft';
}

/** Extracts an integer from prompt like "4 floors", "3-story", "5 bedrooms" */
function extractNumber(text: string, regex: RegExp): number | null {
  const m = text.match(regex);
  if (!m) return null;
  const n = parseInt(m[1], 10);
  return Number.isFinite(n) ? n : null;
}

/** Auto-generates realistic floor rooms tailored to the building archetype */
function generateRoomsForFloor(
  floor: number,
  w: number,
  d: number,
  elevation: number,
  height: number,
  archetype: 'residential' | 'office' | 'hospital' | 'school' | 'hotel' | 'mall' | 'castle',
  requestedBedrooms?: number
): RoomDefinition[] {
  const innerW = Math.max(4, w - 1.0);
  const innerD = Math.max(4, d - 1.0);
  const halfW = innerW / 2;
  const halfD = innerD / 2;
  const pad = 0.25;

  const mk = (
    suffix: string,
    name: string,
    type: RoomType,
    x: number,
    z: number,
    rw: number,
    rd: number
  ): RoomDefinition => ({
    id: `gen-room-f${floor}-${suffix}`,
    name,
    type,
    floor,
    x: Number(x.toFixed(2)),
    z: Number(z.toFixed(2)),
    width: Math.max(1.8, Number(rw.toFixed(2))),
    depth: Math.max(1.8, Number(rd.toFixed(2))),
    elevation: Number(elevation.toFixed(2)),
    height: Number(Math.max(2.2, height - 0.1).toFixed(2)),
  });

  if (archetype === 'hospital') {
    if (floor === 1) {
      return [
        mk('er', 'Emergency & Triage', 'lobby', -halfW / 2, halfD / 2, halfW - pad, halfD - pad),
        mk('rec', 'Main Reception', 'office', halfW / 2, halfD / 2, halfW - pad, halfD - pad),
        mk('lab', 'Diagnostics & Lab', 'custom', -halfW / 2, -halfD / 2, halfW - pad, halfD - pad),
        mk('pharm', 'Pharmacy & Store', 'storage', halfW / 2, -halfD / 2, halfW - pad, halfD - pad),
      ];
    }
    return [
      mk('ward1', `Patient Ward ${floor}A`, 'bedroom', -halfW / 2, halfD / 2, halfW - pad, halfD - pad),
      mk('ward2', `Patient Ward ${floor}B`, 'bedroom', halfW / 2, halfD / 2, halfW - pad, halfD - pad),
      mk('icu', `ICU / Care Unit ${floor}`, 'custom', -halfW / 2, -halfD / 2, halfW - pad, halfD - pad),
      mk('nurse', 'Nurse Station', 'office', halfW / 2, -halfD / 2, halfW - pad, halfD - pad),
    ];
  }

  if (archetype === 'school') {
    if (floor === 1) {
      return [
        mk('lobby', 'Main Atrium Lobby', 'lobby', 0, halfD / 2, innerW - pad * 2, halfD - pad),
        mk('c1', 'Classroom 101', 'office', -halfW / 2, -halfD / 2, halfW - pad, halfD - pad),
        mk('c2', 'Science Lab 102', 'custom', halfW / 2, -halfD / 2, halfW - pad, halfD - pad),
      ];
    }
    return [
      mk('c1', `Classroom ${floor}01`, 'office', -halfW / 2, halfD / 2, halfW - pad, halfD - pad),
      mk('c2', `Classroom ${floor}02`, 'office', halfW / 2, halfD / 2, halfW - pad, halfD - pad),
      mk('lib', `Study / Library ${floor}`, 'living', -halfW / 2, -halfD / 2, halfW - pad, halfD - pad),
      mk('fac', 'Faculty Office', 'office', halfW / 2, -halfD / 2, halfW - pad, halfD - pad),
    ];
  }

  if (archetype === 'office') {
    if (floor === 1) {
      return [
        mk('lobby', 'Executive Reception', 'lobby', -halfW / 2, halfD / 2, halfW - pad, halfD - pad),
        mk('cafe', 'Pantry & Lounge', 'kitchen', halfW / 2, halfD / 2, halfW - pad, halfD - pad),
        mk('conf', 'Boardroom', 'office', -halfW / 2, -halfD / 2, halfW - pad, halfD - pad),
        mk('server', 'IT & Utility Core', 'storage', halfW / 2, -halfD / 2, halfW - pad, halfD - pad),
      ];
    }
    return [
      mk('open', `Open Workspace L${floor}`, 'office', -halfW * 0.25, halfD / 2, innerW * 0.65, halfD - pad),
      mk('meet', `Meeting Room L${floor}`, 'lobby', halfW * 0.68, halfD / 2, innerW * 0.28, halfD - pad),
      mk('exec', `Executive Suite L${floor}`, 'office', -halfW / 2, -halfD / 2, halfW - pad, halfD - pad),
      mk('bath', `Restrooms L${floor}`, 'bathroom', halfW / 2, -halfD / 2, halfW - pad, halfD - pad),
    ];
  }

  if (archetype === 'hotel') {
    if (floor === 1) {
      return [
        mk('lobby', 'Grand Hotel Lobby', 'lobby', -halfW / 2, halfD / 2, halfW - pad, halfD - pad),
        mk('dine', 'Restaurant & Bar', 'kitchen', halfW / 2, halfD / 2, halfW - pad, halfD - pad),
        mk('lounge', 'Guest Lounge', 'living', -halfW / 2, -halfD / 2, halfW - pad, halfD - pad),
        mk('admin', 'Back Office', 'office', halfW / 2, -halfD / 2, halfW - pad, halfD - pad),
      ];
    }
    return [
      mk('s1', `Suite ${floor}01`, 'bedroom', -halfW / 2, halfD / 2, halfW - pad, halfD - pad),
      mk('s2', `Suite ${floor}02`, 'bedroom', halfW / 2, halfD / 2, halfW - pad, halfD - pad),
      mk('s3', `Suite ${floor}03`, 'bedroom', -halfW / 2, -halfD / 2, halfW - pad, halfD - pad),
      mk('s4', `Deluxe Suite ${floor}04`, 'bedroom', halfW / 2, -halfD / 2, halfW - pad, halfD - pad),
    ];
  }

  if (archetype === 'mall') {
    return [
      mk('atrium', `Central Atrium L${floor}`, 'lobby', 0, 0, innerW * 0.34, innerD - pad * 2),
      mk('shop1', `Retail Wing West L${floor}`, 'custom', -innerW * 0.34, 0, innerW * 0.3, innerD - pad * 2),
      mk('shop2', `Retail Wing East L${floor}`, 'custom', innerW * 0.34, 0, innerW * 0.3, innerD - pad * 2),
    ];
  }

  if (archetype === 'castle') {
    return [
      mk('hall', floor === 1 ? 'Great Banquet Hall' : `Royal Chamber L${floor}`, 'living', 0, 0, innerW * 0.6, innerD * 0.6),
      mk('armory', floor === 1 ? 'Armory & Vault' : 'Watch Gallery', 'storage', -halfW * 0.72, 0, innerW * 0.22, innerD * 0.5),
    ];
  }

  // Residential (House / Villa / Apartment)
  if (floor === 1) {
    return [
      mk('living', 'Living Room', 'living', -halfW / 2, halfD / 2, halfW - pad, halfD - pad),
      mk('kitchen', 'Kitchen & Dining', 'kitchen', halfW / 2, halfD / 2, halfW - pad, halfD - pad),
      mk('guest', 'Guest Bedroom', 'bedroom', -halfW / 2, -halfD / 2, halfW - pad, halfD - pad),
      mk('bath', 'Common Bath & Utility', 'bathroom', halfW / 2, -halfD / 2, halfW - pad, halfD - pad),
    ];
  }

  const beds = requestedBedrooms && requestedBedrooms >= 3 ? 3 : 2;
  if (beds >= 3) {
    return [
      mk('m-bed', `Master Bedroom L${floor}`, 'bedroom', -halfW / 2, halfD / 2, halfW - pad, halfD - pad),
      mk('bed2', `Bedroom ${floor}B`, 'bedroom', halfW / 2, halfD / 2, halfW - pad, halfD - pad),
      mk('bed3', `Bedroom ${floor}C`, 'bedroom', -halfW / 2, -halfD / 2, halfW - pad, halfD - pad),
      mk('bath', `Bath & Hall L${floor}`, 'bathroom', halfW / 2, -halfD / 2, halfW - pad, halfD - pad),
    ];
  }

  return [
    mk('m-bed', `Master Bedroom L${floor}`, 'bedroom', -halfW / 2, halfD / 2, halfW - pad, halfD - pad),
    mk('bed2', `Bedroom ${floor}B`, 'bedroom', halfW / 2, halfD / 2, halfW - pad, halfD - pad),
    mk('study', `Study / Lounge L${floor}`, 'office', -halfW / 2, -halfD / 2, halfW - pad, halfD - pad),
    mk('bath', `Bathroom L${floor}`, 'bathroom', halfW / 2, -halfD / 2, halfW - pad, halfD - pad),
  ];
}

/**
 * Built-in universal offline blueprint generator that parses natural-language prompts
 * for almost any construction type (houses, offices, hospitals, schools, hotels, castles,
 * stadiums, bridges, domes, hangars, dams, towers, wind turbines, parking garages).
 */
export function generateOfflineBlueprint(opts: ParametricOptions): BlueprintProject {
  const text = opts.prompt.toLowerCase();

  // Extract user-specified numbers from prompt when present
  const parsedFloors =
    extractNumber(text, /(\d+)\s*(?:-|\s)?(?:story|storey|stories|floor|floors|level|levels)/) ??
    opts.floors;
  const parsedBeds = extractNumber(text, /(\d+)\s*(?:-|\s)?(?:bed|bedroom|bedrooms|bhk)/) ?? undefined;
  const dimMatch = text.match(/(\d+)\s*m?\s*[x×]\s*(\d+)\s*m?/);
  const rawW = dimMatch ? parseInt(dimMatch[1], 10) : opts.width;
  const rawD = dimMatch ? parseInt(dimMatch[2], 10) : opts.depth;
  // Constrain building footprint to fit cleanly inside the user's field/plot (with setback)
  const maxAllowedW = opts.plotWidth ? Math.max(4, opts.plotWidth - 2.4) : 60;
  const maxAllowedD = opts.plotLength ? Math.max(4, opts.plotLength - 2.4) : 44;
  const w = Math.max(4, Math.min(maxAllowedW, rawW));
  const d = Math.max(4, Math.min(maxAllowedD, rawD));
  const finalPlotW = opts.plotWidth ?? Number((w + 4).toFixed(1));
  const finalPlotL = opts.plotLength ?? Number((d + 4).toFixed(1));
  const finalUnits = opts.units ?? 'm';
  const floors = Math.max(1, Math.min(8, parsedFloors));
  const floorH = Math.max(2.8, Math.min(4.5, opts.height / Math.max(1, floors)));
  const mat = opts.material;

  // 1. Bridge / Viaduct / Overpass
  if (text.includes('bridge') || text.includes('viaduct') || text.includes('overpass')) {
    const span = Math.max(28, w * 2);
    const deckW = Math.max(7, d * 0.65);
    const towerH = Math.max(14, opts.height * 1.5);
    const isArch = text.includes('arch');
    const elements: BlueprintElement[] = [
      {
        id: 'gen-b-f1',
        name: 'West Caisson Foundation',
        type: 'slab',
        phase: 1,
        floor: 0,
        material: 'concrete',
        position: [-span * 0.28, 0, 0],
        size: [3.8, 1.2, deckW + 2],
      },
      {
        id: 'gen-b-f2',
        name: 'East Caisson Foundation',
        type: 'slab',
        phase: 1,
        floor: 0,
        material: 'concrete',
        position: [span * 0.28, 0, 0],
        size: [3.8, 1.2, deckW + 2],
      },
      ...([-span * 0.28, span * 0.28] as number[]).flatMap((tx, ti) =>
        ([-deckW / 2, deckW / 2] as number[]).map((tz, zi): BlueprintElement => ({
          id: `gen-b-pylon-${ti}-${zi}`,
          name: `Pylon Column ${ti + 1}-${zi + 1}`,
          type: 'column',
          phase: 2,
          floor: 1,
          material: mat,
          position: [tx, 1.2, tz],
          size: [1.1, isArch ? 5.0 : towerH, 1.1],
        }))
      ),
      {
        id: 'gen-b-girder',
        name: 'Main Span Steel Girder',
        type: 'beam',
        phase: 3,
        floor: 1,
        material: 'steel',
        position: [0, 4.4, 0],
        size: [span, 0.85, deckW - 0.8],
      },
      {
        id: 'gen-b-deck',
        name: 'Bridge Roadway Deck',
        type: 'slab',
        phase: 4,
        floor: 1,
        material: 'asphalt',
        position: [0, 5.25, 0],
        size: [span, 0.45, deckW],
      },
      ...(isArch
        ? ([
            {
              id: 'gen-b-arch-n',
              name: 'North Structural Steel Arch',
              type: 'arch',
              phase: 5,
              floor: 1,
              material: 'steel',
              position: [0, 5.4, -deckW / 2 + 0.4],
              size: [span * 0.62, towerH * 0.65, 0.7],
            },
            {
              id: 'gen-b-arch-s',
              name: 'South Structural Steel Arch',
              type: 'arch',
              phase: 5,
              floor: 1,
              material: 'steel',
              position: [0, 5.4, deckW / 2 - 0.4],
              size: [span * 0.62, towerH * 0.65, 0.7],
            },
          ] as BlueprintElement[])
        : ([-span * 0.28, span * 0.28] as number[]).flatMap((tx, ti) =>
            ([-8, -4, 4, 8] as number[]).flatMap((dx, di) =>
              ([-deckW / 2, deckW / 2] as number[]).map((z, zi): BlueprintElement => ({
                id: `gen-b-cab-${ti}-${di}-${zi}`,
                name: `Stay Cable ${ti + 1}-${di + 1}`,
                type: 'cable',
                phase: 5,
                floor: 1,
                material: 'steel',
                position: [tx, towerH, z],
                endPosition: [tx + dx, 5.6, z],
                size: [0.08, 0, 0],
              }))
            )
          )),
      {
        id: 'gen-b-rail-n',
        name: 'North Parapet Railing',
        type: 'wall',
        phase: 6,
        floor: 1,
        material: 'steel',
        position: [0, 5.7, -deckW / 2 + 0.15],
        size: [span, 0.9, 0.15],
      },
      {
        id: 'gen-b-rail-s',
        name: 'South Parapet Railing',
        type: 'wall',
        phase: 6,
        floor: 1,
        material: 'steel',
        position: [0, 5.7, deckW / 2 - 0.15],
        size: [span, 0.9, 0.15],
      },
    ];
    return {
      id: `gen-${Date.now()}`,
      name: opts.prompt.trim() || 'Custom Span Bridge',
      category: 'Civil Infrastructure',
      description: `Parametric ${isArch ? 'arch' : 'cable-stayed'} bridge (${span}m span × ${deckW.toFixed(1)}m deck).`,
      units: 'm',
      gridSize: Math.ceil(span + 12),
      floorCount: 0,
      rooms: [],
      elements,
    };
  }

  // 2. Castle / Fortress
  if (text.includes('castle') || text.includes('fortress') || text.includes('citadel')) {
    const cw = Math.max(16, w);
    const cd = Math.max(14, d);
    const wallH = 6.5;
    const towerH = 11.5;
    const corners: Array<[number, number]> = [
      [-cw / 2, -cd / 2],
      [cw / 2, -cd / 2],
      [-cw / 2, cd / 2],
      [cw / 2, cd / 2],
    ];
    const elements: BlueprintElement[] = [
      {
        id: 'c-base',
        name: 'Stone Citadel Plinth',
        type: 'slab',
        phase: 1,
        floor: 0,
        material: 'stone',
        position: [0, 0, 0],
        size: [cw + 3, 0.8, cd + 3],
      },
      ...corners.map(([cx, cz], idx): BlueprintElement => ({
        id: `c-tower-${idx}`,
        name: `Corner Bastion Tower ${idx + 1}`,
        type: 'cylinder',
        phase: 2,
        floor: 1,
        material: 'stone',
        position: [cx, 0.8, cz],
        size: [3.8, towerH, 3.8],
      })),
      {
        id: 'c-keep',
        name: 'Central Royal Keep',
        type: 'slab',
        phase: 3,
        floor: 2,
        material: 'stone',
        position: [0, 0.8, -1.0],
        size: [cw * 0.48, towerH - 1.5, cd * 0.45],
      },
      {
        id: 'c-wall-n',
        name: 'North Curtain Wall',
        type: 'wall',
        phase: 4,
        floor: 1,
        material: 'stone',
        position: [0, 0.8, -cd / 2],
        size: [cw, wallH, 1.1],
      },
      {
        id: 'c-wall-w',
        name: 'West Curtain Wall',
        type: 'wall',
        phase: 4,
        floor: 1,
        material: 'stone',
        position: [-cw / 2, 0.8, 0],
        size: [1.1, wallH, cd],
      },
      {
        id: 'c-wall-e',
        name: 'East Curtain Wall',
        type: 'wall',
        phase: 4,
        floor: 1,
        material: 'stone',
        position: [cw / 2, 0.8, 0],
        size: [1.1, wallH, cd],
      },
      {
        id: 'c-gate',
        name: 'Main Gatehouse Arch',
        type: 'arch',
        phase: 4,
        floor: 1,
        material: 'stone',
        position: [0, 0.8, cd / 2],
        size: [5.4, 5.6, 1.6],
      },
      ...corners.map(([cx, cz], idx): BlueprintElement => ({
        id: `c-spire-${idx}`,
        name: `Turret Spire ${idx + 1}`,
        type: 'cone',
        phase: 5,
        floor: 2,
        material: 'copper',
        position: [cx, 0.8 + towerH, cz],
        size: [4.3, 3.6, 4.3],
      })),
      {
        id: 'c-drawbridge',
        name: 'Entrance Drawbridge Ramp',
        type: 'ramp',
        phase: 6,
        floor: 0,
        material: 'timber',
        position: [0, 0, cd / 2 + 2.8],
        size: [4.0, 0.8, 3.6],
      },
    ];
    const rooms = generateRoomsForFloor(1, cw * 0.8, cd * 0.8, 0.8, 4.2, 'castle');
    return {
      id: `gen-${Date.now()}`,
      name: opts.prompt.trim() || 'Stone Fortress Castle',
      category: 'Special Architecture',
      description: `Fortified stone castle with 4 bastion towers, arched gatehouse, and central keep.`,
      units: 'm',
      gridSize: Math.ceil(Math.max(cw, cd) + 14),
      floorCount: 1,
      floorHeight: 5.0,
      rooms,
      elements,
    };
  }

  // 3. Stadium / Arena
  if (text.includes('stadium') || text.includes('arena') || text.includes('amphitheater')) {
    const diam = Math.max(24, w + 8);
    const r = diam / 2;
    const elements: BlueprintElement[] = [
      {
        id: 'st-field',
        name: 'Central Sports Field & Foundation',
        type: 'cylinder',
        phase: 1,
        floor: 0,
        material: 'concrete',
        position: [0, 0, 0],
        size: [diam + 3, 0.6, diam + 3],
      },
      ...Array.from({ length: 12 }, (_, i): BlueprintElement => {
        const a = (i / 12) * Math.PI * 2;
        return {
          id: `st-col-${i}`,
          name: `Stadium Mega-Pylon ${i + 1}`,
          type: 'column',
          phase: 2,
          floor: 1,
          material: 'steel',
          position: [Math.cos(a) * r, 0.6, Math.sin(a) * r],
          size: [0.8, 11.0, 0.8],
        };
      }),
      {
        id: 'st-bowl-low',
        name: 'Lower Seating Tier Ring',
        type: 'cylinder',
        phase: 3,
        floor: 1,
        material: 'concrete',
        position: [0, 0.6, 0],
        size: [diam - 1, 3.8, diam - 1],
      },
      {
        id: 'st-bowl-up',
        name: 'Upper Concourse Bowl',
        type: 'cylinder',
        phase: 4,
        floor: 2,
        material: 'glass',
        position: [0, 4.4, 0],
        size: [diam + 0.5, 4.4, diam + 0.5],
      },
      {
        id: 'st-canopy-arch-1',
        name: 'Primary Roof Arch Truss A',
        type: 'arch',
        phase: 5,
        floor: 2,
        material: 'steel',
        position: [0, 8.8, 0],
        size: [diam + 2, 7.5, 1.2],
      },
      {
        id: 'st-canopy-arch-2',
        name: 'Primary Roof Arch Truss B',
        type: 'arch',
        phase: 5,
        floor: 2,
        material: 'steel',
        position: [0, 8.8, 0],
        size: [diam + 2, 7.5, 1.2],
        rotation: [0, Math.PI / 2, 0],
      },
      {
        id: 'st-gate',
        name: 'Grand Spectator Entrance Arch',
        type: 'arch',
        phase: 6,
        floor: 1,
        material: 'concrete',
        position: [0, 0.6, r + 1.4],
        size: [6.4, 4.5, 1.4],
      },
    ];
    return {
      id: `gen-${Date.now()}`,
      name: opts.prompt.trim() || 'Arena Stadium Complex',
      category: 'Sports & Civic',
      description: `Circular sports arena (${diam}m diameter) with dual-tier bowl and crossed roof arches.`,
      units: 'm',
      gridSize: Math.ceil(diam + 14),
      floorCount: 2,
      floorHeight: 4.2,
      rooms: [
        {
          id: 'st-r-vip',
          name: 'VIP Hospitality Lounge',
          type: 'lobby',
          floor: 2,
          x: 0,
          z: r * 0.55,
          width: 8,
          depth: 4,
          elevation: 4.4,
          height: 3.4,
        },
        {
          id: 'st-r-locker',
          name: 'Home Locker Room',
          type: 'custom',
          floor: 1,
          x: -5,
          z: 0,
          width: 6,
          depth: 5,
          elevation: 0.6,
          height: 3.2,
        },
        {
          id: 'st-r-away',
          name: 'Away Locker Room',
          type: 'custom',
          floor: 1,
          x: 5,
          z: 0,
          width: 6,
          depth: 5,
          elevation: 0.6,
          height: 3.2,
        },
      ],
      elements,
    };
  }

  // 4. Hangar / Airport Terminal
  if (text.includes('hangar') || text.includes('airport')) {
    const hw = Math.max(20, w);
    const hd = Math.max(18, d);
    const elements: BlueprintElement[] = [
      {
        id: 'hg-pad',
        name: 'Heavy Concrete Apron Slab',
        type: 'slab',
        phase: 1,
        floor: 0,
        material: 'concrete',
        position: [0, 0, 0],
        size: [hw + 4, 0.6, hd + 6],
      },
      ...([-hd * 0.4, -hd * 0.13, hd * 0.13, hd * 0.4] as number[]).map(
        (z, i): BlueprintElement => ({
          id: `hg-arch-${i}`,
          name: `Clear-Span Steel Arch Rib ${i + 1}`,
          type: 'arch',
          phase: 3,
          floor: 1,
          material: 'steel',
          position: [0, 0.6, z],
          size: [hw, hw * 0.42, 0.7],
        })
      ),
      {
        id: 'hg-wall-w',
        name: 'West Side Support Wall',
        type: 'wall',
        phase: 4,
        floor: 1,
        material: 'steel',
        position: [-hw / 2, 0.6, 0],
        size: [0.4, 4.5, hd],
      },
      {
        id: 'hg-wall-e',
        name: 'East Side Support Wall',
        type: 'wall',
        phase: 4,
        floor: 1,
        material: 'steel',
        position: [hw / 2, 0.6, 0],
        size: [0.4, 4.5, hd],
      },
      {
        id: 'hg-tower',
        name: 'ATC Control Tower Shaft',
        type: 'cylinder',
        phase: 5,
        floor: 2,
        material: 'concrete',
        position: [hw / 2 + 4.5, 0.6, -hd / 4],
        size: [3.2, 14.0, 3.2],
      },
      {
        id: 'hg-cab',
        name: 'ATC Glass Observation Cab',
        type: 'cylinder',
        phase: 6,
        floor: 2,
        material: 'glass',
        position: [hw / 2 + 4.5, 14.6, -hd / 4],
        size: [5.4, 2.8, 5.4],
      },
    ];
    return {
      id: `gen-${Date.now()}`,
      name: opts.prompt.trim() || 'Aircraft Hangar & Control Tower',
      category: 'Aviation & Industrial',
      description: `Clear-span arched aircraft hangar (${hw}m × ${hd}m) with adjacent ATC control tower.`,
      units: 'm',
      gridSize: Math.ceil(Math.max(hw, hd) + 16),
      floorCount: 1,
      floorHeight: 5.0,
      rooms: [
        {
          id: 'hg-r-bay',
          name: 'Main Aircraft Maintenance Bay',
          type: 'garage',
          floor: 1,
          x: 0,
          z: 0,
          width: hw - 3,
          depth: hd - 3,
          elevation: 0.6,
          height: 4.5,
        },
      ],
      elements,
    };
  }

  // 5. Dome / Greenhouse / Observatory / Pavilion
  if (
    text.includes('dome') ||
    text.includes('observatory') ||
    text.includes('greenhouse') ||
    text.includes('pavilion')
  ) {
    const diameter = Math.max(12, (w + d) / 2);
    const r = diameter / 2;
    const isGlass = text.includes('greenhouse') || text.includes('glass');
    const elements: BlueprintElement[] = [
      {
        id: 'gen-d-base',
        name: 'Circular Foundation Slab',
        type: 'cylinder',
        phase: 1,
        floor: 0,
        material: 'concrete',
        position: [0, 0, 0],
        size: [diameter + 2, 0.6, diameter + 2],
      },
      ...Array.from({ length: 8 }, (_, i): BlueprintElement => {
        const a = (i / 8) * Math.PI * 2;
        return {
          id: `gen-d-col-${i}`,
          name: `Perimeter Column ${i + 1}`,
          type: 'column',
          phase: 2,
          floor: 1,
          material: 'steel',
          position: [Math.cos(a) * (r - 0.5), 0.6, Math.sin(a) * (r - 0.5)],
          size: [0.5, floorH, 0.5],
        };
      }),
      {
        id: 'gen-d-ring',
        name: 'Perimeter Ring Beam',
        type: 'cylinder',
        phase: 3,
        floor: 2,
        material: 'concrete',
        position: [0, 0.6 + floorH, 0],
        size: [diameter, 0.6, diameter],
      },
      {
        id: 'gen-d-wall',
        name: 'Curved Curtain Enclosure',
        type: 'cylinder',
        phase: 4,
        floor: 1,
        material: isGlass ? 'glass' : mat,
        position: [0, 0.6, 0],
        size: [diameter - 0.8, floorH, diameter - 0.8],
      },
      {
        id: 'gen-d-dome',
        name: 'Main Geodesic Dome',
        type: 'dome',
        phase: 5,
        floor: 2,
        material: isGlass ? 'glass' : 'copper',
        position: [0, 1.2 + floorH, 0],
        size: [diameter, r, diameter],
      },
      {
        id: 'gen-d-arch',
        name: 'Entrance Portal Arch',
        type: 'arch',
        phase: 6,
        floor: 1,
        material: 'stone',
        position: [0, 0.6, r + 0.6],
        size: [4.2, Math.min(floorH, 3.8), 1.0],
      },
    ];
    return {
      id: `gen-${Date.now()}`,
      name: opts.prompt.trim() || 'Custom Dome Structure',
      category: 'Special Architecture',
      description: `Parametric dome structure (${diameter.toFixed(1)}m diameter).`,
      units: 'm',
      gridSize: Math.ceil(diameter + 12),
      floorCount: 1,
      floorHeight: floorH,
      rooms: [
        {
          id: 'gd-r-main',
          name: isGlass ? 'Botanical Conservatory' : 'Central Dome Hall',
          type: 'lobby',
          floor: 1,
          x: 0,
          z: 0,
          width: diameter * 0.6,
          depth: diameter * 0.6,
          elevation: 0.6,
          height: floorH,
        },
      ],
      elements,
    };
  }

  // 6. Tower / Lighthouse / Silo / Skyscraper
  if (
    text.includes('tower') ||
    text.includes('lighthouse') ||
    text.includes('silo') ||
    text.includes('mast')
  ) {
    const baseW = Math.min(w, 12);
    const totalH = Math.max(18, opts.height * 2.0);
    const elements: BlueprintElement[] = [
      {
        id: 'gen-t-base',
        name: 'Deep Concrete Footing',
        type: 'slab',
        phase: 1,
        floor: 0,
        material: 'concrete',
        position: [0, 0, 0],
        size: [baseW + 2, 1.0, baseW + 2],
      },
      {
        id: 'gen-t-core',
        name: 'Central Structural Core',
        type: 'cylinder',
        phase: 2,
        floor: 1,
        material: mat,
        position: [0, 1.0, 0],
        size: [baseW * 0.55, totalH * 0.78, baseW * 0.55],
      },
      ...([-1, 1] as number[]).flatMap((sx, i) =>
        ([-1, 1] as number[]).map((sz, j): BlueprintElement => ({
          id: `gen-t-leg-${i}-${j}`,
          name: `Corner Buttress ${i + 1}-${j + 1}`,
          type: 'column',
          phase: 3,
          floor: 1,
          material: 'steel',
          position: [sx * (baseW * 0.42), 1.0, sz * (baseW * 0.42)],
          size: [0.6, totalH * 0.72, 0.6],
        }))
      ),
      {
        id: 'gen-t-deck',
        name: 'Observation Gallery Deck',
        type: 'cylinder',
        phase: 4,
        floor: 2,
        material: 'glass',
        position: [0, 1.0 + totalH * 0.72, 0],
        size: [baseW * 0.95, 2.8, baseW * 0.95],
      },
      {
        id: 'gen-t-cap',
        name: 'Conical Spire Crown',
        type: 'cone',
        phase: 5,
        floor: 2,
        material: 'copper',
        position: [0, 3.8 + totalH * 0.72, 0],
        size: [baseW * 0.98, 4.2, baseW * 0.98],
      },
      {
        id: 'gen-t-mast',
        name: 'Antenna Mast',
        type: 'cylinder',
        phase: 6,
        floor: 2,
        material: 'steel',
        position: [0, 8.0 + totalH * 0.72, 0],
        size: [0.22, 3.5, 0.22],
      },
    ];
    return {
      id: `gen-${Date.now()}`,
      name: opts.prompt.trim() || 'Custom Structural Tower',
      category: 'Vertical Structure',
      description: `Vertical tower blueprint (${totalH.toFixed(1)}m height).`,
      units: 'm',
      gridSize: Math.ceil(baseW + 14),
      floorCount: 0,
      rooms: [],
      elements,
    };
  }

  // 7. Multi-Story Architectural Buildings (House, Villa, Apartment, Office, Hospital, School, Hotel, Mall, Parking)
  const isParking = text.includes('parking') || text.includes('garage');
  const archetype: 'residential' | 'office' | 'hospital' | 'school' | 'hotel' | 'mall' =
    text.includes('hospital') || text.includes('clinic')
      ? 'hospital'
      : text.includes('school') || text.includes('college') || text.includes('university')
        ? 'school'
        : text.includes('hotel') || text.includes('resort')
          ? 'hotel'
          : text.includes('mall') || text.includes('shopping') || text.includes('store')
            ? 'mall'
            : text.includes('office') || text.includes('tower') || text.includes('skyscraper')
              ? 'office'
              : 'residential';

  const isGlass =
    archetype === 'office' ||
    archetype === 'mall' ||
    text.includes('glass') ||
    text.includes('modern');
  const hasPool = text.includes('pool') || text.includes('swim');
  const hasHelipad = text.includes('helipad') || archetype === 'hospital';

  const elements: BlueprintElement[] = [
    {
      id: 'gen-f-slab',
      name: 'Foundation Mat Slab',
      type: 'slab',
      phase: 1,
      floor: 0,
      material: 'concrete',
      position: [0, 0, 0],
      size: [w + 1.2, 0.5, d + 1.2],
    },
  ];
  const rooms: RoomDefinition[] = [];

  for (let f = 0; f < floors; f++) {
    const floorNum = f + 1;
    const baseY = 0.5 + f * floorH;
    const colPhase = f === 0 ? 2 : 3;

    // Structural grid columns
    const colXs = [-w / 2 + 0.35, 0, w / 2 - 0.35];
    const colZs = [-d / 2 + 0.35, d / 2 - 0.35];
    colXs.forEach((cx, ci) => {
      colZs.forEach((cz, zi) => {
        elements.push({
          id: `gen-col-f${floorNum}-${ci}-${zi}`,
          name: `F${floorNum} Column ${ci + 1}-${zi + 1}`,
          type: 'column',
          phase: colPhase,
          floor: floorNum,
          material: 'concrete',
          position: [cx, baseY, cz],
          size: [0.42, floorH - 0.3, 0.42],
        });
      });
    });

    // Floor ceiling / next level slab
    elements.push({
      id: `gen-slab-f${floorNum}`,
      name: f === floors - 1 ? 'Roof Structural Slab' : `Floor ${floorNum + 1} Slab`,
      type: 'slab',
      phase: f === floors - 1 ? 5 : 3,
      floor: f === floors - 1 ? floorNum + 1 : floorNum + 1,
      material: 'concrete',
      position: [0, baseY + floorH - 0.3, 0],
      size: [w + 0.4, 0.3, d + 0.4],
    });

    if (isParking) {
      elements.push(
        {
          id: `gen-parapet-f${floorNum}-n`,
          name: `F${floorNum} North Parapet`,
          type: 'wall',
          phase: 4,
          floor: floorNum,
          material: 'concrete',
          position: [0, baseY, -d / 2 + 0.15],
          size: [w, 1.1, 0.25],
        },
        {
          id: `gen-parapet-f${floorNum}-s`,
          name: `F${floorNum} South Parapet`,
          type: 'wall',
          phase: 4,
          floor: floorNum,
          material: 'concrete',
          position: [0, baseY, d / 2 - 0.15],
          size: [w, 1.1, 0.25],
        }
      );
      if (f < floors - 1) {
        elements.push({
          id: `gen-ramp-f${floorNum}`,
          name: `F${floorNum} Vehicle Ramp`,
          type: 'ramp',
          phase: 6,
          floor: floorNum,
          material: 'asphalt',
          position: [0, baseY, 0],
          size: [3.4, floorH, d * 0.65],
        });
      }
      rooms.push({
        id: `gen-park-f${floorNum}`,
        name: `Parking Deck Level ${floorNum}`,
        type: 'garage',
        floor: floorNum,
        x: 0,
        z: 0,
        width: w - 1,
        depth: d - 1,
        elevation: baseY,
        height: 1.1,
      });
    } else {
      const wallMat: MaterialType = isGlass ? 'glass' : mat;
      elements.push(
        {
          id: `gen-wall-f${floorNum}-front`,
          name: `F${floorNum} Front Facade`,
          type: 'wall',
          phase: 4,
          floor: floorNum,
          material: wallMat,
          position: [0, baseY, d / 2 - 0.15],
          size: [w - 0.2, floorH - 0.3, 0.25],
          openings:
            !isGlass && f === 0
              ? [{ type: 'door', offset: 0, width: 1.8, height: 2.3, sillHeight: 0 }]
              : !isGlass
                ? [
                    {
                      type: 'window',
                      offset: 0,
                      width: Math.min(3.5, w * 0.35),
                      height: 1.6,
                      sillHeight: 0.9,
                    },
                  ]
                : undefined,
        },
        {
          id: `gen-wall-f${floorNum}-back`,
          name: `F${floorNum} Rear Wall`,
          type: 'wall',
          phase: 4,
          floor: floorNum,
          material: mat,
          position: [0, baseY, -d / 2 + 0.15],
          size: [w - 0.2, floorH - 0.3, 0.25],
        },
        {
          id: `gen-wall-f${floorNum}-left`,
          name: `F${floorNum} West Wall`,
          type: 'wall',
          phase: 4,
          floor: floorNum,
          material: mat,
          position: [-w / 2 + 0.15, baseY, 0],
          size: [0.25, floorH - 0.3, d - 0.4],
        },
        {
          id: `gen-wall-f${floorNum}-right`,
          name: `F${floorNum} East Wall`,
          type: 'wall',
          phase: 4,
          floor: floorNum,
          material: mat,
          position: [w / 2 - 0.15, baseY, 0],
          size: [0.25, floorH - 0.3, d - 0.4],
        }
      );

      // Generate editable rooms for every floor!
      rooms.push(
        ...generateRoomsForFloor(
          floorNum,
          w,
          d,
          baseY,
          floorH - 0.3,
          archetype,
          parsedBeds
        )
      );
    }
  }

  // Roof cap
  const topY = 0.5 + floors * floorH;
  if (!isParking) {
    const useFlat =
      text.includes('flat') ||
      archetype === 'office' ||
      archetype === 'hospital' ||
      archetype === 'mall' ||
      hasHelipad;
    elements.push({
      id: 'gen-roof',
      name: useFlat ? 'Roof Parapet Cap' : 'Pitched Roof Structure',
      type: useFlat ? 'slab' : 'roof',
      phase: 5,
      floor: floors + 1,
      material: useFlat ? 'concrete' : 'copper',
      position: [0, topY, 0],
      size: [w + 0.8, useFlat ? 0.45 : Math.min(3.2, w * 0.22), d + 0.8],
    });
  }

  if (hasHelipad) {
    elements.push({
      id: 'gen-helipad',
      name: 'Rooftop Helipad Deck',
      type: 'cylinder',
      phase: 6,
      floor: floors + 1,
      material: 'asphalt',
      position: [0, topY + 0.45, 0],
      size: [Math.min(w, d) * 0.6, 0.2, Math.min(w, d) * 0.6],
    });
  }

  if (hasPool) {
    elements.push({
      id: 'gen-pool-deck',
      name: 'Swimming Pool Basin',
      type: 'slab',
      phase: 6,
      floor: 0,
      material: 'glass',
      position: [w / 2 + 4.2, 0.05, 0],
      size: [5.5, 0.4, Math.min(9, d * 0.7)],
    });
  }

  // Entry ramp
  elements.push({
    id: 'gen-entry-ramp',
    name: 'Access Ramp / Steps',
    type: 'ramp',
    phase: 6,
    floor: 0,
    material: 'stone',
    position: [0, 0, d / 2 + 1.4],
    size: [2.6, 0.5, 2.0],
  });

  const categoryMap: Record<typeof archetype, string> = {
    residential: 'Residential',
    office: 'Commercial Office',
    hospital: 'Healthcare',
    school: 'Education',
    hotel: 'Hospitality',
    mall: 'Retail & Commercial',
  };

  return {
    id: `gen-${Date.now()}`,
    name: opts.prompt.trim() || `${floors}-Story Custom Construction`,
    category: isParking ? 'Infrastructure' : categoryMap[archetype],
    description: `Built on ${finalPlotW.toFixed(1)}m × ${finalPlotL.toFixed(1)}m field (${w.toFixed(1)}m × ${d.toFixed(1)}m structure, ${floors} floors, ${rooms.length} editable rooms).`,
    units: finalUnits,
    gridSize: Math.ceil(Math.max(finalPlotW, finalPlotL) + 12),
    plotWidth: finalPlotW,
    plotLength: finalPlotL,
    floorCount: floors,
    floorHeight: floorH,
    rooms,
    elements,
  };
}

/**
 * Optional Gemini API prompt-to-blueprint generator.
 * Generates a valid BlueprintProject JSON (including floor rooms!) for ANY construction description.
 */
export async function generateBlueprintWithGemini(
  prompt: string,
  apiKey: string
): Promise<BlueprintProject> {
  const systemInstruction = `You are a master structural & architectural CAD blueprint generator.
Return ONLY valid JSON (no markdown fences) matching this TypeScript interface:
{
  "id": "string",
  "name": "short project title",
  "category": "Residential | Commercial | Civil Infrastructure | Industrial | Healthcare | Special Architecture | Custom",
  "description": "1 sentence engineering description",
  "units": "m",
  "gridSize": number (24 to 64),
  "floorCount": number (0 for non-floor structures like bridges, or 1..6 for buildings),
  "floorHeight": number (e.g. 3.4),
  "rooms": [
    {
      "id": "room-1",
      "name": "Living Room",
      "type": "living | bedroom | kitchen | bathroom | office | hallway | garage | balcony | lobby | storage | custom",
      "floor": 1,
      "x": number,
      "z": number,
      "width": number,
      "depth": number,
      "elevation": number,
      "height": number
    }
  ],
  "elements": [
    {
      "id": "unique-id",
      "name": "element name",
      "type": "slab | wall | column | beam | cylinder | arch | dome | cone | cable | ramp | roof",
      "phase": 1 | 2 | 3 | 4 | 5 | 6,
      "floor": number (0=foundation, 1=Floor 1, 2=Floor 2, etc.),
      "material": "concrete | steel | glass | brick | timber | asphalt | stone | copper",
      "position": [x, y_bottom, z],
      "size": [widthX, heightY, depthZ],
      "endPosition": [x, y, z] // ONLY for type === "cable"
    }
  ]
}
Rules:
- y_bottom is the bottom elevation in meters (ground is 0).
- Create 16 to 34 well-aligned structural elements across phases 1..6.
- If it is a building with floors, include 3-5 realistic non-overlapping rooms per floor inside "rooms".
- Make sure elements connect properly without floating in mid-air.`;

  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [
          {
            role: 'user',
            parts: [{ text: `${systemInstruction}\n\nConstruct a detailed 2D/3D blueprint with floor rooms for: ${prompt}` }],
          },
        ],
        generationConfig: {
          temperature: 0.4,
          responseMimeType: 'application/json',
        },
      }),
    }
  );

  if (!res.ok) {
    throw new Error(`Gemini API error (${res.status}): ${await res.text()}`);
  }

  const data = await res.json();
  const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!rawText) throw new Error('Empty response from Gemini API');

  const cleaned = rawText.replace(/^```json\s*/i, '').replace(/```\s*$/i, '').trim();
  const parsed = JSON.parse(cleaned) as BlueprintProject;
  if (!Array.isArray(parsed.elements) || parsed.elements.length === 0) {
    throw new Error('Generated blueprint contained no elements');
  }
  return {
    ...parsed,
    id: parsed.id || `ai-${Date.now()}`,
    units: 'm',
    gridSize: parsed.gridSize || 32,
    rooms: Array.isArray(parsed.rooms) ? parsed.rooms : [],
  };
}
