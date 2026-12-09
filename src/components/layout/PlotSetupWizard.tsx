import React, { useState } from 'react';
import { Compass, Ruler, Sparkles, ArrowRight, Loader2, MapPin } from 'lucide-react';
import { useBlueprintStore } from '../../store/useBlueprintStore';
import { MATERIAL_META, MaterialType } from '../../types/blueprint';
import { generateBlueprintWithGemini, generateOfflineBlueprint } from '../../data/generator';

const FT_TO_M = 0.3048;
const CENT_TO_SQM = 40.468564224;
const ACRE_TO_SQM = 4046.8564224;
const SQYD_TO_SQM = 0.83612736;
const SQFT_TO_SQM = 0.09290304;

type InputMode = 'area' | 'dimensions';
type LandAreaUnit = 'cents' | 'acres' | 'sqyd' | 'sqft';

interface QuickLandPreset {
  label: string;
  mode: InputMode;
  areaVal?: number;
  areaUnit?: LandAreaUnit;
  w?: number;
  l?: number;
  dimUnit?: 'ft' | 'm';
}

const QUICK_LAND_PRESETS: QuickLandPreset[] = [
  { label: '3 Cents', mode: 'area', areaVal: 3, areaUnit: 'cents' },
  { label: '5 Cents', mode: 'area', areaVal: 5, areaUnit: 'cents' },
  { label: '10 Cents', mode: 'area', areaVal: 10, areaUnit: 'cents' },
  { label: '25 Cents', mode: 'area', areaVal: 25, areaUnit: 'cents' },
  { label: '0.5 Acre', mode: 'area', areaVal: 0.5, areaUnit: 'acres' },
  { label: '1 Acre', mode: 'area', areaVal: 1, areaUnit: 'acres' },
  { label: '200 Sq.Yd', mode: 'area', areaVal: 200, areaUnit: 'sqyd' },
  { label: '40 × 60 ft', mode: 'dimensions', w: 40, l: 60, dimUnit: 'ft' },
];

const ASPECT_RATIOS: Array<{ label: string; ratio: number }> = [
  { label: 'Standard (2:3)', ratio: 2 / 3 },
  { label: 'Square (1:1)', ratio: 1 },
  { label: 'Wide (4:3)', ratio: 4 / 3 },
  { label: 'Deep (1:2)', ratio: 0.5 },
];

const CONSTRUCTION_IDEAS = [
  '2-story modern house with 4 bedrooms',
  '3-story luxury villa with swimming pool',
  '4-floor modern hospital with helipad',
  '3-story glass commercial office',
  'Industrial steel warehouse',
  'Medieval stone castle with 4 towers',
  'Circular sports arena stadium',
  'Arch highway bridge',
];

export const PlotSetupWizard: React.FC = () => {
  const showPlotWizard = useBlueprintStore((s) => s.showPlotWizard);
  const setShowPlotWizard = useBlueprintStore((s) => s.setShowPlotWizard);
  const setProject = useBlueprintStore((s) => s.setProject);
  const geminiApiKey = useBlueprintStore((s) => s.geminiApiKey);

  const [inputMode, setInputMode] = useState<InputMode>('area');
  const [areaValue, setAreaValue] = useState<number>(5);
  const [areaUnit, setAreaUnit] = useState<LandAreaUnit>('cents');
  const [aspectRatio, setAspectRatio] = useState<number>(2 / 3);

  const [dimUnit, setDimUnit] = useState<'ft' | 'm'>('ft');
  const [fieldWidth, setFieldWidth] = useState<number>(40);
  const [fieldLength, setFieldLength] = useState<number>(60);

  const [prompt, setPrompt] = useState<string>('2-story modern house with 4 bedrooms');
  const [floors, setFloors] = useState<number>(2);
  const [material, setMaterial] = useState<MaterialType>('concrete');
  const [loading, setLoading] = useState(false);

  if (!showPlotWizard) return null;

  // Compute exact plotWidthM & plotLengthM from either real-world land area or W x L
  let plotWidthM: number;
  let plotLengthM: number;

  if (inputMode === 'area') {
    const safeArea = Math.max(0.05, areaValue || 1);
    const areaSqM =
      areaUnit === 'cents'
        ? safeArea * CENT_TO_SQM
        : areaUnit === 'acres'
          ? safeArea * ACRE_TO_SQM
          : areaUnit === 'sqyd'
            ? safeArea * SQYD_TO_SQM
            : safeArea * SQFT_TO_SQM;
    // width / length = aspectRatio  =>  width = sqrt(area * ratio), length = width / ratio
    plotWidthM = Math.sqrt(areaSqM * aspectRatio);
    plotLengthM = areaSqM / plotWidthM;
  } else {
    plotWidthM = dimUnit === 'ft' ? fieldWidth * FT_TO_M : fieldWidth;
    plotLengthM = dimUnit === 'ft' ? fieldLength * FT_TO_M : fieldLength;
  }

  const totalSqM = plotWidthM * plotLengthM;
  const totalSqFt = totalSqM / SQFT_TO_SQM;
  const totalCents = totalSqM / CENT_TO_SQM;
  const totalAcres = totalSqM / ACRE_TO_SQM;
  const widthFt = plotWidthM / FT_TO_M;
  const lengthFt = plotLengthM / FT_TO_M;

  const plotLabel =
    totalAcres >= 0.5
      ? `${totalAcres.toFixed(2)} Acres (${totalCents.toFixed(0)} Cents · ${Math.round(totalSqFt).toLocaleString()} sq.ft)`
      : `${totalCents.toFixed(1)} Cents (${Math.round(totalSqFt).toLocaleString()} sq.ft · ${totalSqM.toFixed(0)} m²)`;

  // Realistic buildable envelope inside the field (leaving yard/parking/road setbacks; capped sensibly for huge 1+ acre fields)
  const buildableW = Math.max(5, Math.min(48, plotWidthM * 0.78));
  const buildableL = Math.max(5, Math.min(36, plotLengthM * 0.74));

  const handleBuild = async () => {
    setLoading(true);
    try {
      let project;
      const unitsToUse: 'm' | 'ft' = inputMode === 'dimensions' ? dimUnit : 'ft';
      if (geminiApiKey) {
        try {
          project = await generateBlueprintWithGemini(
            `${prompt}. Exact real-world field size: ${plotLabel} (${plotWidthM.toFixed(1)}m × ${plotLengthM.toFixed(1)}m). Fit the construction inside ${buildableW.toFixed(1)}m × ${buildableL.toFixed(1)}m with ${floors} floors using ${material}.`,
            geminiApiKey
          );
          project.plotWidth = Number(plotWidthM.toFixed(2));
          project.plotLength = Number(plotLengthM.toFixed(2));
          project.plotLabel = plotLabel;
          project.units = unitsToUse;
        } catch {
          project = generateOfflineBlueprint({
            prompt,
            width: buildableW,
            depth: buildableL,
            height: floors * 3.4,
            floors,
            material,
            plotWidth: Number(plotWidthM.toFixed(2)),
            plotLength: Number(plotLengthM.toFixed(2)),
            units: unitsToUse,
          });
          project.plotLabel = plotLabel;
        }
      } else {
        project = generateOfflineBlueprint({
          prompt,
          width: buildableW,
          depth: buildableL,
          height: floors * 3.4,
          floors,
          material,
          plotWidth: Number(plotWidthM.toFixed(2)),
          plotLength: Number(plotLengthM.toFixed(2)),
          units: unitsToUse,
        });
        project.plotLabel = plotLabel;
      }
      setProject(project);
      setShowPlotWizard(false);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-slate-950/85 backdrop-blur-md flex items-center justify-center z-50 p-4">
      <div className="bg-slate-900 border border-slate-700/90 rounded-2xl max-w-2xl w-full max-h-[94vh] overflow-y-auto shadow-2xl">
        {/* Header */}
        <div className="bg-gradient-to-r from-sky-950/90 via-slate-900 to-indigo-950/90 px-6 py-4 border-b border-slate-800 flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-sky-500 to-indigo-600 flex items-center justify-center shadow-lg shrink-0">
            <Compass className="w-5 h-5 text-white" />
          </div>
          <div>
            <h2 className="text-base font-bold text-white">
              Step 1: Enter Your Real-World Land / Field Size
            </h2>
            <p className="text-xs text-slate-400">
              Enter your plot in <span className="text-amber-300 font-semibold">Cents, Acres, Sq. Yards, Sq. Feet</span> or exact <span className="text-sky-300 font-semibold">Width × Length</span> — we&apos;ll engineer the blueprint to fit your land.
            </p>
          </div>
        </div>

        <div className="p-6 space-y-5">
          {/* Mode Toggle + Inputs */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-sky-400 flex items-center gap-1.5">
                  <Ruler className="w-3.5 h-3.5" />
                  Field Measurement
                </span>
                <div className="flex bg-slate-950 border border-slate-700 rounded-lg p-0.5 text-[11px]">
                  <button
                    onClick={() => setInputMode('area')}
                    className={`px-2 py-0.5 rounded font-semibold ${
                      inputMode === 'area' ? 'bg-amber-400 text-slate-950' : 'text-slate-400'
                    }`}
                  >
                    Cents / Acres
                  </button>
                  <button
                    onClick={() => setInputMode('dimensions')}
                    className={`px-2 py-0.5 rounded font-semibold ${
                      inputMode === 'dimensions' ? 'bg-sky-500 text-slate-950' : 'text-slate-400'
                    }`}
                  >
                    W × L
                  </button>
                </div>
              </div>

              {inputMode === 'area' ? (
                <div className="space-y-2.5">
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-[11px] text-slate-300 mb-1">Land Size</label>
                      <input
                        type="number"
                        step={areaUnit === 'acres' ? 0.25 : 1}
                        min={areaUnit === 'acres' ? 0.05 : 1}
                        value={areaValue}
                        onChange={(e) => setAreaValue(Math.max(0.05, parseFloat(e.target.value) || 1))}
                        className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-sm font-mono font-bold text-white focus:outline-none focus:border-amber-400"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-slate-300 mb-1">Land Unit</label>
                      <select
                        value={areaUnit}
                        onChange={(e) => setAreaUnit(e.target.value as LandAreaUnit)}
                        className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-2 text-sm font-semibold text-amber-300 focus:outline-none focus:border-amber-400"
                      >
                        <option value="cents">Cents (1 Cent = 435.6 sq.ft)</option>
                        <option value="acres">Acres (1 Acre = 100 Cents)</option>
                        <option value="sqyd">Sq. Yards / Gaj</option>
                        <option value="sqft">Sq. Feet</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-[10px] uppercase text-slate-400 mb-1">
                      Plot Shape / Proportions
                    </label>
                    <div className="grid grid-cols-2 gap-1">
                      {ASPECT_RATIOS.map((ar) => (
                        <button
                          key={ar.label}
                          onClick={() => setAspectRatio(ar.ratio)}
                          className={`text-[10px] py-1 px-2 rounded border transition ${
                            Math.abs(aspectRatio - ar.ratio) < 0.01
                              ? 'bg-sky-500/20 border-sky-400 text-sky-200 font-semibold'
                              : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
                          }`}
                        >
                          {ar.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="space-y-2.5">
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-[11px] text-slate-300 mb-1">
                        Width ({dimUnit})
                      </label>
                      <input
                        type="number"
                        min={dimUnit === 'ft' ? 15 : 5}
                        value={fieldWidth}
                        onChange={(e) => setFieldWidth(Math.max(5, Number(e.target.value) || 20))}
                        className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-sm font-mono font-bold text-white focus:outline-none focus:border-sky-500"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-slate-300 mb-1">
                        Length ({dimUnit})
                      </label>
                      <input
                        type="number"
                        min={dimUnit === 'ft' ? 15 : 5}
                        value={fieldLength}
                        onChange={(e) => setFieldLength(Math.max(5, Number(e.target.value) || 30))}
                        className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-sm font-mono font-bold text-white focus:outline-none focus:border-sky-500"
                      />
                    </div>
                  </div>
                  <div className="flex gap-1.5">
                    <button
                      onClick={() => setDimUnit('ft')}
                      className={`flex-1 py-1 text-xs rounded border ${
                        dimUnit === 'ft'
                          ? 'bg-sky-500/20 border-sky-400 text-sky-200 font-semibold'
                          : 'bg-slate-950 border-slate-800 text-slate-400'
                      }`}
                    >
                      Feet (ft)
                    </button>
                    <button
                      onClick={() => setDimUnit('m')}
                      className={`flex-1 py-1 text-xs rounded border ${
                        dimUnit === 'm'
                          ? 'bg-sky-500/20 border-sky-400 text-sky-200 font-semibold'
                          : 'bg-slate-950 border-slate-800 text-slate-400'
                      }`}
                    >
                      Meters (m)
                    </button>
                  </div>
                </div>
              )}

              {/* Quick Real-World Land Presets */}
              <div className="flex flex-wrap gap-1">
                {QUICK_LAND_PRESETS.map((p) => (
                  <button
                    key={p.label}
                    onClick={() => {
                      setInputMode(p.mode);
                      if (p.mode === 'area' && p.areaVal && p.areaUnit) {
                        setAreaValue(p.areaVal);
                        setAreaUnit(p.areaUnit);
                      } else if (p.w && p.l && p.dimUnit) {
                        setFieldWidth(p.w);
                        setFieldLength(p.l);
                        setDimUnit(p.dimUnit);
                      }
                    }}
                    className="text-[10px] px-2 py-1 rounded-md bg-slate-800 hover:bg-slate-700 text-amber-200 font-mono transition"
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Live Real-World Land Conversion & Survey Preview */}
            <div className="bg-slate-950 border border-slate-800 rounded-xl p-3.5 flex flex-col items-center justify-between">
              <div className="text-[10px] font-mono text-amber-400 flex items-center gap-1">
                <MapPin className="w-3 h-3" />
                SURVEY PLOT BOUNDARY
              </div>

              <div
                className="my-2 border-2 border-dashed border-amber-400/80 bg-emerald-950/30 rounded flex items-center justify-center transition-all"
                style={{
                  width: `${Math.min(185, Math.max(82, (plotWidthM / Math.max(plotWidthM, plotLengthM)) * 165))}px`,
                  height: `${Math.min(110, Math.max(60, (plotLengthM / Math.max(plotWidthM, plotLengthM)) * 105))}px`,
                }}
              >
                <div className="w-[76%] h-[74%] border border-sky-400 bg-sky-500/20 rounded-sm flex items-center justify-center text-[10px] font-mono text-sky-200 text-center px-1">
                  {widthFt.toFixed(0)}ft × {lengthFt.toFixed(0)}ft
                </div>
              </div>

              <div className="w-full grid grid-cols-2 gap-1.5 text-[10px] font-mono bg-slate-900/80 rounded-lg p-2 border border-slate-800">
                <div>
                  <span className="text-slate-400">Cents:</span>{' '}
                  <span className="text-amber-300 font-bold">{totalCents.toFixed(2)}</span>
                </div>
                <div>
                  <span className="text-slate-400">Acres:</span>{' '}
                  <span className="text-emerald-400 font-bold">{totalAcres.toFixed(3)}</span>
                </div>
                <div>
                  <span className="text-slate-400">Sq.Ft:</span>{' '}
                  <span className="text-white font-bold">{Math.round(totalSqFt).toLocaleString()}</span>
                </div>
                <div>
                  <span className="text-slate-400">Meters:</span>{' '}
                  <span className="text-sky-300 font-bold">
                    {plotWidthM.toFixed(1)}×{plotLengthM.toFixed(1)}m
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Step 2: What to Construct */}
          <div className="space-y-2.5 pt-3 border-t border-slate-800">
            <label className="block text-xs font-semibold uppercase tracking-wider text-sky-400">
              Step 2: What do you want to construct on this land?
            </label>
            <input
              type="text"
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="e.g., 2-story modern house with 4 bedrooms, hospital, office, warehouse, stadium..."
              className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-sky-500"
            />
            <div className="flex flex-wrap gap-1.5">
              {CONSTRUCTION_IDEAS.map((idea) => (
                <button
                  key={idea}
                  onClick={() => setPrompt(idea)}
                  className="text-[11px] px-2.5 py-1 rounded-full bg-slate-800/90 hover:bg-slate-700 text-slate-300 transition"
                >
                  {idea}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-3 pt-2">
              <div>
                <div className="flex justify-between text-[11px] text-slate-300 mb-1">
                  <span>Number of Floors / Stories</span>
                  <span className="font-mono text-sky-400 font-bold">{floors} Floors</span>
                </div>
                <input
                  type="range"
                  min={1}
                  max={6}
                  value={floors}
                  onChange={(e) => setFloors(Number(e.target.value))}
                  className="w-full h-1.5"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-300 mb-1">Primary Material</label>
                <select
                  value={material}
                  onChange={(e) => setMaterial(e.target.value as MaterialType)}
                  className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-slate-200"
                >
                  {Object.entries(MATERIAL_META).map(([k, m]) => (
                    <option key={k} value={k}>
                      {m.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* Actions */}
          <div className="flex items-center justify-between pt-3 border-t border-slate-800">
            <button
              onClick={() => setShowPlotWizard(false)}
              className="text-xs text-slate-400 hover:text-slate-200 underline underline-offset-4"
            >
              Skip &amp; explore demo templates
            </button>

            <button
              onClick={handleBuild}
              disabled={loading}
              className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-400 via-sky-400 to-indigo-500 hover:from-amber-300 hover:to-indigo-400 text-slate-950 font-bold text-sm shadow-lg transition disabled:opacity-60"
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
              Build on My Land
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
