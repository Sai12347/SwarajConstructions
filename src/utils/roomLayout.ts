import type { RoomDefinition } from '../types/blueprint';

export const MIN_ROOM_SIZE = 1.2;

export function snapToQuarterMeter(val: number): number {
  if (!Number.isFinite(val)) return 0;
  return Math.round(val * 4) / 4;
}

export function computeRoomArea(room: Pick<RoomDefinition, 'width' | 'depth'>): number {
  const w = Number.isFinite(room.width) && room.width > 0 ? room.width : 0;
  const d = Number.isFinite(room.depth) && room.depth > 0 ? room.depth : 0;
  return Number((w * d).toFixed(2));
}

/**
 * Checks whether a room's full footprint fits within [-plotWidth/2, plotWidth/2] x [-plotLength/2, plotLength/2].
 */
export function isRoomWithinPlot(
  room: Pick<RoomDefinition, 'x' | 'z' | 'width' | 'depth'>,
  plotWidth: number,
  plotLength: number,
  tolerance = 0.001
): boolean {
  if (!Number.isFinite(plotWidth) || !Number.isFinite(plotLength) || plotWidth <= 0 || plotLength <= 0) {
    return false;
  }
  const halfPlotW = plotWidth / 2 + tolerance;
  const halfPlotL = plotLength / 2 + tolerance;
  return (
    room.x - room.width / 2 >= -halfPlotW &&
    room.x + room.width / 2 <= halfPlotW &&
    room.z - room.depth / 2 >= -halfPlotL &&
    room.z + room.depth / 2 <= halfPlotL
  );
}

/**
 * Clamps a room's size and position so it stays strictly inside the plot boundary (when plot dimensions are known)
 * and never shrinks below MIN_ROOM_SIZE.
 */
export function clampRoomToPlot(
  room: RoomDefinition,
  plotWidth?: number,
  plotLength?: number
): RoomDefinition {
  const hasPlotW = typeof plotWidth === 'number' && Number.isFinite(plotWidth) && plotWidth > 0;
  const hasPlotL = typeof plotLength === 'number' && Number.isFinite(plotLength) && plotLength > 0;

  let width = Number.isFinite(room.width) ? Math.max(MIN_ROOM_SIZE, room.width) : MIN_ROOM_SIZE;
  let depth = Number.isFinite(room.depth) ? Math.max(MIN_ROOM_SIZE, room.depth) : MIN_ROOM_SIZE;

  if (hasPlotW) {
    width = Math.min(width, Math.max(MIN_ROOM_SIZE, plotWidth));
  }
  if (hasPlotL) {
    depth = Math.min(depth, Math.max(MIN_ROOM_SIZE, plotLength));
  }

  let x = Number.isFinite(room.x) ? room.x : 0;
  let z = Number.isFinite(room.z) ? room.z : 0;

  if (hasPlotW) {
    const maxOffsetX = Math.max(0, plotWidth / 2 - width / 2);
    x = Math.max(-maxOffsetX, Math.min(maxOffsetX, x));
  }
  if (hasPlotL) {
    const maxOffsetZ = Math.max(0, plotLength / 2 - depth / 2);
    z = Math.max(-maxOffsetZ, Math.min(maxOffsetZ, z));
  }

  return {
    ...room,
    width: Number(width.toFixed(2)),
    depth: Number(depth.toFixed(2)),
    x: Number(x.toFixed(2)),
    z: Number(z.toFixed(2)),
  };
}

/**
 * Computes a moved room's (x, z) snapped to 0.25m and clamped within plot bounds.
 */
export function moveRoomWithinPlot(
  room: RoomDefinition,
  dxMeters: number,
  dzMeters: number,
  plotWidth?: number,
  plotLength?: number
): Pick<RoomDefinition, 'x' | 'z'> {
  const candidate: RoomDefinition = {
    ...room,
    x: room.x + snapToQuarterMeter(dxMeters),
    z: room.z + snapToQuarterMeter(dzMeters),
  };
  const clamped = clampRoomToPlot(candidate, plotWidth, plotLength);
  return { x: clamped.x, z: clamped.z };
}

/**
 * Computes a resized room's (width, depth, x, z) clamped to MIN_ROOM_SIZE and plot bounds.
 */
export function resizeRoomWithinPlot(
  room: RoomDefinition,
  deltaWidth: number,
  deltaDepth: number,
  plotWidth?: number,
  plotLength?: number
): Pick<RoomDefinition, 'width' | 'depth' | 'x' | 'z'> {
  const candidate: RoomDefinition = {
    ...room,
    width: Math.max(MIN_ROOM_SIZE, room.width + snapToQuarterMeter(deltaWidth)),
    depth: Math.max(MIN_ROOM_SIZE, room.depth + snapToQuarterMeter(deltaDepth)),
  };
  const clamped = clampRoomToPlot(candidate, plotWidth, plotLength);
  return {
    width: clamped.width,
    depth: clamped.depth,
    x: clamped.x,
    z: clamped.z,
  };
}
