export const FT_TO_M = 0.3048;
export const CENT_TO_SQM = 40.468564224;
export const ACRE_TO_SQM = 4046.8564224;
export const SQYD_TO_SQM = 0.83612736;
export const SQFT_TO_SQM = 0.09290304;

export type LandAreaUnit = 'cents' | 'acres' | 'sqyd' | 'sqft';
export type DimensionUnit = 'ft' | 'm';

export interface PlotMetrics {
  plotWidthM: number;
  plotLengthM: number;
  widthFt: number;
  lengthFt: number;
  totalSqM: number;
  totalSqFt: number;
  totalSqYd: number;
  totalCents: number;
  totalAcres: number;
  plotLabel: string;
  buildableWidthM: number;
  buildableLengthM: number;
}

function sanitizePositive(value: number, fallback: number, min = 0): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  return value < min ? min : value;
}

/** Convert a real-world land area (cents, acres, sqyd/gaj, sqft) to square meters. */
export function toSquareMeters(value: number, unit: LandAreaUnit): number {
  const safe = sanitizePositive(value, 0, 0);
  if (safe === 0) return 0;
  switch (unit) {
    case 'cents':
      return safe * CENT_TO_SQM;
    case 'acres':
      return safe * ACRE_TO_SQM;
    case 'sqyd':
      return safe * SQYD_TO_SQM;
    case 'sqft':
      return safe * SQFT_TO_SQM;
  }
}

/** Convert square meters into cents, acres, sqyd/gaj, or sqft. */
export function fromSquareMeters(sqm: number, unit: LandAreaUnit): number {
  const safe = sanitizePositive(sqm, 0, 0);
  if (safe === 0) return 0;
  switch (unit) {
    case 'cents':
      return safe / CENT_TO_SQM;
    case 'acres':
      return safe / ACRE_TO_SQM;
    case 'sqyd':
      return safe / SQYD_TO_SQM;
    case 'sqft':
      return safe / SQFT_TO_SQM;
  }
}

/** Convert linear dimension (ft or m) to meters. */
export function lengthToMeters(value: number, unit: DimensionUnit): number {
  const safe = sanitizePositive(value, 0, 0);
  return unit === 'ft' ? safe * FT_TO_M : safe;
}

/** Convert meters to linear dimension (ft or m). */
export function metersToLength(meters: number, unit: DimensionUnit): number {
  const safe = sanitizePositive(meters, 0, 0);
  return unit === 'ft' ? safe / FT_TO_M : safe;
}

export function formatPlotLabel(
  metrics: Pick<PlotMetrics, 'totalAcres' | 'totalCents' | 'totalSqFt' | 'totalSqM'>
): string {
  if (metrics.totalAcres >= 0.5) {
    return `${metrics.totalAcres.toFixed(2)} Acres (${metrics.totalCents.toFixed(0)} Cents · ${Math.round(metrics.totalSqFt).toLocaleString('en-US')} sq.ft)`;
  }
  return `${metrics.totalCents.toFixed(1)} Cents (${Math.round(metrics.totalSqFt).toLocaleString('en-US')} sq.ft · ${metrics.totalSqM.toFixed(0)} m²)`;
}

export function computeBuildableFootprint(
  plotWidthM: number,
  plotLengthM: number
): { width: number; length: number } {
  const safeW = sanitizePositive(plotWidthM, 5, 0);
  const safeL = sanitizePositive(plotLengthM, 5, 0);
  return {
    width: Math.max(5, Math.min(48, safeW * 0.78)),
    length: Math.max(5, Math.min(36, safeL * 0.74)),
  };
}

function buildMetrics(plotWidthM: number, plotLengthM: number): PlotMetrics {
  const safeW = sanitizePositive(plotWidthM, 0, 0);
  const safeL = sanitizePositive(plotLengthM, 0, 0);
  const totalSqM = safeW * safeL;
  const totalSqFt = fromSquareMeters(totalSqM, 'sqft');
  const totalSqYd = fromSquareMeters(totalSqM, 'sqyd');
  const totalCents = fromSquareMeters(totalSqM, 'cents');
  const totalAcres = fromSquareMeters(totalSqM, 'acres');
  const widthFt = metersToLength(safeW, 'ft');
  const lengthFt = metersToLength(safeL, 'ft');
  const buildable = computeBuildableFootprint(safeW, safeL);

  return {
    plotWidthM: safeW,
    plotLengthM: safeL,
    widthFt,
    lengthFt,
    totalSqM,
    totalSqFt,
    totalSqYd,
    totalCents,
    totalAcres,
    plotLabel: formatPlotLabel({ totalAcres, totalCents, totalSqFt, totalSqM }),
    buildableWidthM: buildable.width,
    buildableLengthM: buildable.length,
  };
}

/** Compute full plot metrics from a land area value (cents, acres, sqyd, sqft) and aspect ratio (W/L). */
export function computePlotFromArea(
  areaValue: number,
  unit: LandAreaUnit,
  aspectRatio = 2 / 3
): PlotMetrics {
  const safeAreaInput =
    typeof areaValue === 'number' && Number.isFinite(areaValue) && areaValue > 0
      ? Math.max(0.05, areaValue)
      : 1;
  const safeRatio =
    typeof aspectRatio === 'number' && Number.isFinite(aspectRatio) && aspectRatio > 0
      ? aspectRatio
      : 2 / 3;
  const areaSqM = toSquareMeters(safeAreaInput, unit);
  const plotWidthM = Math.sqrt(areaSqM * safeRatio);
  const plotLengthM = areaSqM / plotWidthM;
  return buildMetrics(plotWidthM, plotLengthM);
}

/** Compute full plot metrics from explicit width and length in ft or m. */
export function computePlotFromDimensions(
  width: number,
  length: number,
  unit: DimensionUnit
): PlotMetrics {
  const plotWidthM = lengthToMeters(width, unit);
  const plotLengthM = lengthToMeters(length, unit);
  return buildMetrics(plotWidthM, plotLengthM);
}
