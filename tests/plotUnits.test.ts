import { describe, it, expect } from 'vitest';
import {
  ACRE_TO_SQM,
  CENT_TO_SQM,
  FT_TO_M,
  SQFT_TO_SQM,
  SQYD_TO_SQM,
  computeBuildableFootprint,
  computePlotFromArea,
  computePlotFromDimensions,
  formatPlotLabel,
  fromSquareMeters,
  lengthToMeters,
  metersToLength,
  toSquareMeters,
} from '../src/utils/plotUnits';

describe('plotUnits — real-world land conversions', () => {
  it('converts cents, acres, sqyd (gaj), and sqft to square meters accurately', () => {
    expect(toSquareMeters(1, 'cents')).toBeCloseTo(CENT_TO_SQM, 6);
    expect(toSquareMeters(100, 'cents')).toBeCloseTo(ACRE_TO_SQM, 5);
    expect(toSquareMeters(1, 'acres')).toBeCloseTo(ACRE_TO_SQM, 6);
    expect(toSquareMeters(1, 'sqyd')).toBeCloseTo(SQYD_TO_SQM, 6);
    expect(toSquareMeters(9, 'sqft')).toBeCloseTo(SQYD_TO_SQM, 6);
    expect(toSquareMeters(435.6, 'sqft')).toBeCloseTo(CENT_TO_SQM, 4);
    expect(toSquareMeters(43560, 'sqft')).toBeCloseTo(ACRE_TO_SQM, 3);
  });

  it('round-trips square meters to all land area units', () => {
    expect(fromSquareMeters(CENT_TO_SQM * 5, 'cents')).toBeCloseTo(5, 6);
    expect(fromSquareMeters(ACRE_TO_SQM * 2.5, 'acres')).toBeCloseTo(2.5, 6);
    expect(fromSquareMeters(SQYD_TO_SQM * 200, 'sqyd')).toBeCloseTo(200, 6);
    expect(fromSquareMeters(SQFT_TO_SQM * 2400, 'sqft')).toBeCloseTo(2400, 6);
  });

  it('converts linear feet and meters accurately', () => {
    expect(lengthToMeters(40, 'ft')).toBeCloseTo(40 * FT_TO_M, 6);
    expect(lengthToMeters(15.5, 'm')).toBeCloseTo(15.5, 6);
    expect(metersToLength(40 * FT_TO_M, 'ft')).toBeCloseTo(40, 6);
    expect(metersToLength(20, 'm')).toBeCloseTo(20, 6);
  });

  it('handles edge cases: 0, negative, decimals, very large, NaN, and Infinity', () => {
    // Zero
    expect(toSquareMeters(0, 'cents')).toBe(0);
    expect(fromSquareMeters(0, 'acres')).toBe(0);
    expect(lengthToMeters(0, 'ft')).toBe(0);
    expect(metersToLength(0, 'm')).toBe(0);

    // Negative
    expect(toSquareMeters(-5, 'cents')).toBe(0);
    expect(toSquareMeters(-1, 'acres')).toBe(0);
    expect(fromSquareMeters(-100, 'sqyd')).toBe(0);
    expect(lengthToMeters(-40, 'ft')).toBe(0);
    expect(metersToLength(-10, 'ft')).toBe(0);

    // Invalid (NaN / Infinity)
    expect(toSquareMeters(Number.NaN, 'cents')).toBe(0);
    expect(toSquareMeters(Number.POSITIVE_INFINITY, 'acres')).toBe(0);
    expect(fromSquareMeters(Number.NaN, 'sqft')).toBe(0);
    expect(lengthToMeters(Number.NaN, 'ft')).toBe(0);

    // Decimals
    expect(toSquareMeters(0.25, 'acres')).toBeCloseTo(25 * CENT_TO_SQM, 4);
    expect(toSquareMeters(3.75, 'cents')).toBeCloseTo(3.75 * CENT_TO_SQM, 5);

    // Very large
    const thousandAcres = toSquareMeters(1000, 'acres');
    expect(fromSquareMeters(thousandAcres, 'acres')).toBeCloseTo(1000, 5);
    expect(fromSquareMeters(thousandAcres, 'cents')).toBeCloseTo(100000, 3);
  });

  it('computes plot metrics from area with aspect ratio and invalid fallbacks', () => {
    const fiveCents = computePlotFromArea(5, 'cents', 1);
    expect(fiveCents.totalCents).toBeCloseTo(5, 5);
    expect(fiveCents.totalAcres).toBeCloseTo(0.05, 5);
    expect(fiveCents.totalSqFt).toBeCloseTo(2178, 1);
    expect(fiveCents.plotWidthM).toBeCloseTo(fiveCents.plotLengthM, 6);
    expect(fiveCents.plotLabel).toContain('5.0 Cents');

    const oneAcre = computePlotFromArea(1, 'acres', 2 / 3);
    expect(oneAcre.totalAcres).toBeCloseTo(1, 5);
    expect(oneAcre.totalCents).toBeCloseTo(100, 4);
    expect(oneAcre.plotLabel).toContain('1.00 Acres');
    expect(oneAcre.buildableWidthM).toBeLessThanOrEqual(48);
    expect(oneAcre.buildableLengthM).toBeLessThanOrEqual(36);

    // Invalid / negative / zero inputs fall back safely to positive plot
    const invalid = computePlotFromArea(-10, 'cents', 0);
    expect(invalid.totalCents).toBeCloseTo(1, 5);
    expect(invalid.plotWidthM).toBeGreaterThan(0);

    const nanInput = computePlotFromArea(Number.NaN, 'acres', Number.NaN);
    expect(nanInput.totalAcres).toBeCloseTo(1, 5);
  });

  it('computes plot metrics from explicit W x L in feet and meters', () => {
    const plotFt = computePlotFromDimensions(40, 60, 'ft');
    expect(plotFt.widthFt).toBeCloseTo(40, 5);
    expect(plotFt.lengthFt).toBeCloseTo(60, 5);
    expect(plotFt.totalSqFt).toBeCloseTo(2400, 2);
    expect(plotFt.totalCents).toBeCloseTo(2400 / 435.6, 4);

    const plotM = computePlotFromDimensions(20, 30, 'm');
    expect(plotM.plotWidthM).toBe(20);
    expect(plotM.plotLengthM).toBe(30);
    expect(plotM.totalSqM).toBe(600);
  });

  it('formats labels and clamps buildable footprints properly', () => {
    expect(
      formatPlotLabel({ totalAcres: 0.75, totalCents: 75, totalSqFt: 32670, totalSqM: 3035 })
    ).toContain('0.75 Acres');

    const tiny = computeBuildableFootprint(2, 2);
    expect(tiny.width).toBe(5);
    expect(tiny.length).toBe(5);

    const huge = computeBuildableFootprint(200, 200);
    expect(huge.width).toBe(48);
    expect(huge.length).toBe(36);
  });
});
