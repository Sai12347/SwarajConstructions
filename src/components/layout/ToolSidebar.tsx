import React, { useState } from 'react';
import {
  Sparkles,
  Plus,
  Trash2,
  Wand2,
  Blocks,
  Loader2,
} from 'lucide-react';
import { useBlueprintStore } from '../../store/useBlueprintStore';
import {
  MATERIAL_META,
  MaterialType,
  PRIMITIVE_LABELS,
  PrimitiveType,
} from '../../types/blueprint';
import {
  generateBlueprintWithGemini,
  generateOfflineBlueprint,
} from '../../data/generator';

const QUICK_PROMPTS = [
  '3-story modern villa with pool',
  '4-floor hospital with helipad',
  'Medieval stone castle with 4 towers',
  'Circular sports arena stadium',
  'Arch highway bridge 40m',
  'Aircraft hangar & control tower',
  'Geodesic glass greenhouse dome',
  '3-story luxury hotel',
];

const PRIMITIVE_LIST: PrimitiveType[] = [
  'slab',
  'wall',
  'column',
  'beam',
  'cylinder',
  'arch',
  'dome',
  'cone',
  'roof',
  'cable',
  'ramp',
];

export const ToolSidebar: React.FC = () => {
  const addElement = useBlueprintStore((s) => s.addElement);
  const setProject = useBlueprintStore((s) => s.setProject);
  const clearProject = useBlueprintStore((s) => s.clearProject);
  const serverAiStatus = useBlueprintStore((s) => s.serverAiStatus);

  const [tab, setTab] = useState<'generate' | 'primitives'>('generate');
  const [prompt, setPrompt] = useState('3-story modern glass office');
  const [width, setWidth] = useState(16);
  const [depth, setDepth] = useState(12);
  const [height, setHeight] = useState(10);
  const [floors, setFloors] = useState(3);
  const [material, setMaterial] = useState<MaterialType>('concrete');
  const [isGenerating, setIsGenerating] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleGenerate = async () => {
    setErrorMsg(null);
    setIsGenerating(true);
    try {
      if (serverAiStatus.geminiConfigured) {
        const aiProject = await generateBlueprintWithGemini(
          `${prompt} (approx ${width}m x ${depth}m, ${floors} levels, primary material ${material})`
        );
        setProject(aiProject);
      } else {
        const offlineProject = generateOfflineBlueprint({
          prompt,
          width,
          depth,
          height,
          floors,
          material,
        });
        setProject(offlineProject);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Generation failed');
      const fallback = generateOfflineBlueprint({
        prompt,
        width,
        depth,
        height,
        floors,
        material,
      });
      setProject(fallback);
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <aside className="w-64 bg-slate-900/95 border-r border-slate-800 flex flex-col shrink-0 overflow-hidden">
      {/* Sidebar Tabs */}
      <div className="grid grid-cols-2 border-b border-slate-800 text-xs font-medium">
        <button
          onClick={() => setTab('generate')}
          className={`flex items-center justify-center gap-1.5 py-2.5 transition ${
            tab === 'generate'
              ? 'text-sky-400 border-b-2 border-sky-400 bg-slate-900'
              : 'text-slate-400 hover:text-slate-200 bg-slate-950/40'
          }`}
        >
          <Wand2 className="w-3.5 h-3.5" />
          Construct
        </button>
        <button
          onClick={() => setTab('primitives')}
          className={`flex items-center justify-center gap-1.5 py-2.5 transition ${
            tab === 'primitives'
              ? 'text-sky-400 border-b-2 border-sky-400 bg-slate-900'
              : 'text-slate-400 hover:text-slate-200 bg-slate-950/40'
          }`}
        >
          <Blocks className="w-3.5 h-3.5" />
          Primitives
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-4">
        {tab === 'generate' ? (
          <>
            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                What do you want to build?
              </label>
              <textarea
                rows={3}
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder="Describe any structure: house, bridge, tower, greenhouse dome, parking garage..."
                className="w-full bg-slate-950 border border-slate-700 rounded-lg p-2 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-sky-500 resize-none"
              />
              <div className="flex flex-wrap gap-1 mt-2">
                {QUICK_PROMPTS.map((q) => (
                  <button
                    key={q}
                    onClick={() => setPrompt(q)}
                    className="text-[10px] px-2 py-0.5 rounded-full bg-slate-800 hover:bg-slate-700 text-slate-300 transition"
                  >
                    {q}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2.5 pt-2 border-t border-slate-800">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Parametric Dimensions
              </div>

              <div>
                <div className="flex justify-between text-[11px] text-slate-300 mb-0.5">
                  <span>Width (X)</span>
                  <span className="font-mono text-sky-400">{width}m</span>
                </div>
                <input
                  type="range"
                  min={6}
                  max={40}
                  value={width}
                  onChange={(e) => setWidth(Number(e.target.value))}
                  className="w-full h-1.5"
                />
              </div>

              <div>
                <div className="flex justify-between text-[11px] text-slate-300 mb-0.5">
                  <span>Depth (Z)</span>
                  <span className="font-mono text-sky-400">{depth}m</span>
                </div>
                <input
                  type="range"
                  min={6}
                  max={30}
                  value={depth}
                  onChange={(e) => setDepth(Number(e.target.value))}
                  className="w-full h-1.5"
                />
              </div>

              <div>
                <div className="flex justify-between text-[11px] text-slate-300 mb-0.5">
                  <span>Target Height (Y)</span>
                  <span className="font-mono text-sky-400">{height}m</span>
                </div>
                <input
                  type="range"
                  min={4}
                  max={28}
                  value={height}
                  onChange={(e) => setHeight(Number(e.target.value))}
                  className="w-full h-1.5"
                />
              </div>

              <div>
                <div className="flex justify-between text-[11px] text-slate-300 mb-0.5">
                  <span>Stories / Tiers</span>
                  <span className="font-mono text-sky-400">{floors}</span>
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
                  className="w-full bg-slate-950 border border-slate-700 rounded-md px-2 py-1.5 text-xs text-slate-200"
                >
                  {Object.entries(MATERIAL_META).map(([key, meta]) => (
                    <option key={key} value={key}>
                      {meta.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {errorMsg && (
              <div className="text-[11px] text-amber-300 bg-amber-950/50 border border-amber-500/30 rounded-md p-2">
                {errorMsg} (used offline parametric builder)
              </div>
            )}

            <button
              onClick={handleGenerate}
              disabled={isGenerating}
              className="w-full flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg bg-gradient-to-r from-sky-500 to-indigo-500 hover:from-sky-400 hover:to-indigo-400 text-slate-950 font-semibold text-xs shadow-lg transition disabled:opacity-60"
            >
              {isGenerating ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Sparkles className="w-4 h-4" />
              )}
              {serverAiStatus.geminiConfigured
                ? 'Generate with AI Proxy & Animate'
                : 'Build & Animate Blueprint'}
            </button>
          </>
        ) : (
          <>
            <div className="text-[11px] text-slate-400 leading-relaxed">
              Add universal structural primitives to compose any custom construction. Drag elements
              in 2D or fine-tune coordinates in the Inspector.
            </div>

            <div className="grid grid-cols-1 gap-1.5">
              {PRIMITIVE_LIST.map((type) => (
                <button
                  key={type}
                  onClick={() => addElement(type)}
                  className="flex items-center justify-between px-2.5 py-2 rounded-lg bg-slate-950 hover:bg-slate-800 border border-slate-800 hover:border-sky-500/40 text-xs text-slate-200 transition group"
                >
                  <span>{PRIMITIVE_LABELS[type]}</span>
                  <Plus className="w-3.5 h-3.5 text-slate-500 group-hover:text-sky-400" />
                </button>
              ))}
            </div>

            <div className="pt-2 border-t border-slate-800">
              <button
                onClick={clearProject}
                className="w-full flex items-center justify-center gap-1.5 py-2 rounded-lg bg-rose-950/40 hover:bg-rose-900/50 border border-rose-500/30 text-rose-300 text-xs transition"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Start Blank Canvas
              </button>
            </div>
          </>
        )}
      </div>
    </aside>
  );
};
