export type PrimitiveType =
  | 'slab'
  | 'wall'
  | 'column'
  | 'beam'
  | 'cylinder'
  | 'arch'
  | 'dome'
  | 'cone'
  | 'cable'
  | 'ramp'
  | 'roof';

export type MaterialType =
  | 'concrete'
  | 'steel'
  | 'glass'
  | 'brick'
  | 'timber'
  | 'asphalt'
  | 'stone'
  | 'copper';

export type ConstructionPhase = 1 | 2 | 3 | 4 | 5 | 6;

export type RoomType =
  | 'living'
  | 'bedroom'
  | 'kitchen'
  | 'bathroom'
  | 'office'
  | 'hallway'
  | 'garage'
  | 'balcony'
  | 'lobby'
  | 'storage'
  | 'custom';

export interface WallOpening {
  type: 'door' | 'window';
  /** Offset along wall width from center (meters) */
  offset: number;
  width: number;
  height: number;
  sillHeight: number;
}

export interface RoomDefinition {
  id: string;
  name: string;
  type: RoomType;
  /** 1-based floor level (1 = Ground Floor, 2 = 2nd Floor, etc.) */
  floor: number;
  /** Center X in meters */
  x: number;
  /** Center Z in meters */
  z: number;
  /** Width along X in meters */
  width: number;
  /** Depth along Z in meters */
  depth: number;
  /** Base Y elevation of this floor in meters */
  elevation: number;
  /** Wall height of this room in meters */
  height: number;
  /** Optional custom tint color */
  color?: string;
}

export interface BlueprintElement {
  id: string;
  name: string;
  type: PrimitiveType;
  phase: ConstructionPhase;
  material: MaterialType;
  /** Optional floor number (0 = foundation/site, 1 = Ground Floor, 2 = Floor 2, etc.) */
  floor?: number;
  /** [x, y_bottom, z] in meters; for cables, start point [x, y, z] */
  position: [number, number, number];
  /** [widthX, heightY, depthZ] in meters; for cables, [radius, 0, 0] */
  size: [number, number, number];
  /** Optional Euler rotation [rx, ry, rz] in radians */
  rotation?: [number, number, number];
  /** Optional color override */
  color?: string;
  /** Optional openings for walls */
  openings?: WallOpening[];
  /** Optional end point [x, y, z] for cables/rods */
  endPosition?: [number, number, number];
}

export interface BlueprintProject {
  id: string;
  name: string;
  category: string;
  description: string;
  units: 'm' | 'ft';
  gridSize: number;
  /** User's construction field / land width (X axis, in meters) */
  plotWidth?: number;
  /** User's construction field / land length (Z axis, in meters) */
  plotLength?: number;
  /** Human-readable real-world land size label, e.g. "5 Cents (2,178 sq.ft)" or "0.5 Acres" */
  plotLabel?: string;
  /** Number of habitable / inspectable floors (0 if non-floor structure like a bridge) */
  floorCount?: number;
  /** Elevation (bottom Y) and height for each floor (1-indexed) */
  floorHeight?: number;
  rooms: RoomDefinition[];
  elements: BlueprintElement[];
}

export type ViewportMode = 'split' | '2d' | '3d';
export type Projection2D = 'top' | 'front' | 'side';
export type BlueprintTheme2D = 'blueprint' | 'dark' | 'paper';
export type RenderMode3D = 'shaded' | 'xray' | 'wireframe';

export const PHASE_META: Record<
  ConstructionPhase,
  { label: string; short: string; color: string }
> = {
  1: { label: 'Phase 1: Site & Foundation', short: 'Foundation', color: '#94a3b8' },
  2: { label: 'Phase 2: Substructure & Piers', short: 'Substructure', color: '#38bdf8' },
  3: { label: 'Phase 3: Primary Frame', short: 'Frame', color: '#f59e0b' },
  4: { label: 'Phase 4: Walls & Floor Rooms', short: 'Enclosure', color: '#10b981' },
  5: { label: 'Phase 5: Roof & Superstructure', short: 'Superstructure', color: '#a855f7' },
  6: { label: 'Phase 6: Finishing & Details', short: 'Finishing', color: '#ec4899' },
};

export const MATERIAL_META: Record<
  MaterialType,
  { label: string; color: string; roughness: number; metalness: number; opacity?: number }
> = {
  concrete: { label: 'Reinforced Concrete', color: '#cbd5e1', roughness: 0.85, metalness: 0.05 },
  steel: { label: 'Structural Steel', color: '#64748b', roughness: 0.35, metalness: 0.8 },
  glass: { label: 'Architectural Glass', color: '#38bdf8', roughness: 0.1, metalness: 0.2, opacity: 0.45 },
  brick: { label: 'Masonry Brick', color: '#b45309', roughness: 0.9, metalness: 0.05 },
  timber: { label: 'Engineered Timber', color: '#a16207', roughness: 0.75, metalness: 0.05 },
  asphalt: { label: 'Asphalt / Decking', color: '#334155', roughness: 0.95, metalness: 0.05 },
  stone: { label: 'Cut Stone', color: '#a8a29e', roughness: 0.9, metalness: 0.05 },
  copper: { label: 'Copper / Cladding', color: '#0d9488', roughness: 0.4, metalness: 0.65 },
};

export const ROOM_TYPE_META: Record<
  RoomType,
  { label: string; color: string; floorColor: string }
> = {
  living: { label: 'Living / Lounge', color: '#38bdf8', floorColor: '#d6c7b2' },
  bedroom: { label: 'Bedroom / Suite', color: '#a855f7', floorColor: '#c9b39c' },
  kitchen: { label: 'Kitchen / Dining', color: '#f59e0b', floorColor: '#cbd5e1' },
  bathroom: { label: 'Bathroom / Wash', color: '#06b6d4', floorColor: '#bae6fd' },
  office: { label: 'Office / Studio', color: '#10b981', floorColor: '#cbd5e1' },
  hallway: { label: 'Hallway / Stairs', color: '#94a3b8', floorColor: '#b0b8c4' },
  garage: { label: 'Garage / Bay', color: '#64748b', floorColor: '#64748b' },
  balcony: { label: 'Balcony / Terrace', color: '#22c55e', floorColor: '#94a3b8' },
  lobby: { label: 'Lobby / Reception', color: '#eab308', floorColor: '#e2e8f0' },
  storage: { label: 'Storage / Utility', color: '#f97316', floorColor: '#9ca3af' },
  custom: { label: 'Custom Space', color: '#ec4899', floorColor: '#cbd5e1' },
};

export const PRIMITIVE_LABELS: Record<PrimitiveType, string> = {
  slab: 'Slab / Foundation',
  wall: 'Wall',
  column: 'Column / Pier',
  beam: 'Beam / Girder',
  cylinder: 'Cylinder / Tank',
  arch: 'Arch / Vault',
  dome: 'Dome Shell',
  cone: 'Cone / Spire',
  cable: 'Cable / Tension Rod',
  ramp: 'Ramp / Stairs',
  roof: 'Pitched Roof',
};
