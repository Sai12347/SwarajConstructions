import { describe, it, expect } from 'vitest';
import {
  MIN_ROOM_SIZE,
  clampRoomToPlot,
  computeRoomArea,
  isRoomWithinPlot,
  moveRoomWithinPlot,
  resizeRoomWithinPlot,
  snapToQuarterMeter,
} from '../src/utils/roomLayout';
import type { RoomDefinition } from '../src/types/blueprint';

const baseRoom: RoomDefinition = {
  id: 'room-1',
  name: 'Living Room',
  type: 'living',
  floor: 1,
  x: 0,
  z: 0,
  width: 4,
  depth: 4,
  elevation: 0.5,
  height: 3.1,
};

describe('roomLayout — moving, resizing, and plot boundary enforcement', () => {
  it('snaps coordinates to 0.25m and handles non-finite inputs', () => {
    expect(snapToQuarterMeter(1.13)).toBe(1.25);
    expect(snapToQuarterMeter(-0.37)).toBe(-0.25);
    expect(snapToQuarterMeter(Number.NaN)).toBe(0);
  });

  it('computes room area safely', () => {
    expect(computeRoomArea({ width: 4.5, depth: 3.2 })).toBe(14.4);
    expect(computeRoomArea({ width: -2, depth: 3 })).toBe(0);
    expect(computeRoomArea({ width: Number.NaN, depth: 3 })).toBe(0);
  });

  it('keeps moved rooms strictly within plot boundaries', () => {
    const plotW = 12;
    const plotL = 10;

    // Move far to the right and bottom — must clamp at plot edges
    const movedFar = moveRoomWithinPlot(baseRoom, 50, 50, plotW, plotL);
    expect(movedFar.x).toBe(4); // 12/2 - 4/2 = 4
    expect(movedFar.z).toBe(3); // 10/2 - 4/2 = 3
    expect(
      isRoomWithinPlot({ ...baseRoom, ...movedFar }, plotW, plotL)
    ).toBe(true);

    // Move far to the negative edges
    const movedNeg = moveRoomWithinPlot(baseRoom, -100, -100, plotW, plotL);
    expect(movedNeg.x).toBe(-4);
    expect(movedNeg.z).toBe(-3);
    expect(
      isRoomWithinPlot({ ...baseRoom, ...movedNeg }, plotW, plotL)
    ).toBe(true);
  });

  it('keeps resized rooms within plot boundaries and above MIN_ROOM_SIZE', () => {
    const plotW = 10;
    const plotL = 8;

    // Grow room larger than the entire plot -> clamped to plot dimensions & centered
    const oversized = resizeRoomWithinPlot(
      { ...baseRoom, x: 3, z: 2 },
      30,
      30,
      plotW,
      plotL
    );
    expect(oversized.width).toBe(10);
    expect(oversized.depth).toBe(8);
    expect(oversized.x).toBe(0);
    expect(oversized.z).toBe(0);
    expect(isRoomWithinPlot(oversized, plotW, plotL)).toBe(true);

    // Shrink below minimum -> clamped to MIN_ROOM_SIZE
    const shrunk = resizeRoomWithinPlot(baseRoom, -20, -20, plotW, plotL);
    expect(shrunk.width).toBe(MIN_ROOM_SIZE);
    expect(shrunk.depth).toBe(MIN_ROOM_SIZE);
    expect(isRoomWithinPlot(shrunk, plotW, plotL)).toBe(true);
  });

  it('repositions room inward if resizing near a plot edge would push it outside', () => {
    const plotW = 10;
    const plotL = 10;
    const edgeRoom: RoomDefinition = { ...baseRoom, x: 3, z: -3, width: 4, depth: 4 };

    // Expand by +2m each way -> width=6, depth=6 -> max offset = 5 - 3 = 2
    const expanded = resizeRoomWithinPlot(edgeRoom, 2, 2, plotW, plotL);
    expect(expanded.width).toBe(6);
    expect(expanded.depth).toBe(6);
    expect(expanded.x).toBe(2);
    expect(expanded.z).toBe(-2);
    expect(isRoomWithinPlot(expanded, plotW, plotL)).toBe(true);
  });

  it('validates invalid plot bounds and handles missing plot dimensions gracefully', () => {
    expect(isRoomWithinPlot(baseRoom, 0, 10)).toBe(false);
    expect(isRoomWithinPlot(baseRoom, 10, -5)).toBe(false);

    const unclamped = clampRoomToPlot({
      ...baseRoom,
      x: 25,
      z: -15,
      width: 0.2,
      depth: Number.NaN,
    });
    expect(unclamped.x).toBe(25);
    expect(unclamped.z).toBe(-15);
    expect(unclamped.width).toBe(MIN_ROOM_SIZE);
    expect(unclamped.depth).toBe(MIN_ROOM_SIZE);
  });
});
