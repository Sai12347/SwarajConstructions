import React, { useRef, useState } from 'react';
import * as THREE from 'three';
import {
  Compass,
  Download,
  Grid3X3,
  KeyRound,
  LayoutPanelLeft,
  Ruler,
  Upload,
  Box,
  Square,
  X,
  Film,
  MapPin,
} from 'lucide-react';
import { useBlueprintStore } from '../../store/useBlueprintStore';
import { PRESET_PROJECTS } from '../../data/presets';
import { BlueprintProject, ViewportMode } from '../../types/blueprint';
import {
  exportBlueprintPNG,
  exportBlueprintSVG,
  exportProjectJSON,
  exportSceneGLB,
} from '../../utils/exporters';

interface TopBarProps {
  svgRef: React.RefObject<SVGSVGElement>;
  exportGroupRef: React.RefObject<THREE.Group>;
  onOpenRenderStudio: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({ svgRef, exportGroupRef, onOpenRenderStudio }) => {
  const project = useBlueprintStore((s) => s.project);
  const loadPreset = useBlueprintStore((s) => s.loadPreset);
  const setProject = useBlueprintStore((s) => s.setProject);
  const viewportMode = useBlueprintStore((s) => s.viewportMode);
  const setViewportMode = useBlueprintStore((s) => s.setViewportMode);
  const showGrid = useBlueprintStore((s) => s.showGrid);
  const setShowGrid = useBlueprintStore((s) => s.setShowGrid);
  const showDimensions = useBlueprintStore((s) => s.showDimensions);
  const setShowDimensions = useBlueprintStore((s) => s.setShowDimensions);
  const setShowPlotWizard = useBlueprintStore((s) => s.setShowPlotWizard);
  const geminiApiKey = useBlueprintStore((s) => s.geminiApiKey);
  const setGeminiApiKey = useBlueprintStore((s) => s.setGeminiApiKey);

  const [exportOpen, setExportOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [tempKey, setTempKey] = useState(geminiApiKey);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleImportJSON = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as BlueprintProject;
        if (parsed && Array.isArray(parsed.elements)) {
          setProject(parsed);
        }
      } catch (err) {
        console.error('Invalid blueprint JSON', err);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <header className="h-12 bg-slate-900 border-b border-slate-800 px-3 flex items-center justify-between gap-3 shrink-0 z-30">
      {/* Brand + Preset Picker */}
      <div className="flex items-center gap-3 min-w-0">
        <div className="flex items-center gap-2 shrink-0">
          <div className="w-7 h-7 rounded-md bg-gradient-to-br from-sky-500 to-indigo-600 flex items-center justify-center shadow">
            <Compass className="w-4 h-4 text-white" />
          </div>
          <div className="leading-tight">
            <div className="text-xs font-bold tracking-wide text-slate-100">
              Swaraj<span className="text-sky-400">Constructions</span>
            </div>
            <div className="text-[10px] text-slate-400">Universal 2D/3D Construction CAD</div>
          </div>
        </div>

        <div className="h-5 w-px bg-slate-800" />

        <button
          onClick={() => setShowPlotWizard(true)}
          className="flex items-center gap-1 px-2.5 py-1 rounded-md bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-xs font-semibold text-amber-300 transition shrink-0"
          title="Set Field / Land Dimensions & Build New Project"
        >
          <MapPin className="w-3.5 h-3.5" />
          <span>New Field</span>
        </button>

        <div className="flex items-center gap-1.5">
          <span className="text-[11px] text-slate-400 hidden md:inline">Template:</span>
          <select
            value={PRESET_PROJECTS.some((p) => p.id === project.id) ? project.id : '__custom__'}
            onChange={(e) => {
              if (e.target.value !== '__custom__') loadPreset(e.target.value);
            }}
            className="bg-slate-950 border border-slate-700 text-xs text-slate-200 rounded-md px-2 py-1 focus:outline-none focus:border-sky-500"
          >
            {PRESET_PROJECTS.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} ({p.category})
              </option>
            ))}
            {!PRESET_PROJECTS.some((p) => p.id === project.id) && (
              <option value="__custom__">{project.name} (Custom)</option>
            )}
          </select>
        </div>
      </div>

      {/* Viewport Mode Switcher */}
      <div className="flex items-center bg-slate-950 border border-slate-800 rounded-lg p-0.5">
        {(
          [
            { id: '2d', label: '2D Blueprint', icon: Square },
            { id: 'split', label: 'Split 2D + 3D', icon: LayoutPanelLeft },
            { id: '3d', label: '3D Model', icon: Box },
          ] as Array<{ id: ViewportMode; label: string; icon: React.ElementType }>
        ).map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            onClick={() => setViewportMode(id)}
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium transition ${
              viewportMode === id
                ? 'bg-sky-500 text-slate-950 shadow-sm'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Icon className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{label}</span>
          </button>
        ))}
      </div>

      {/* Right Tools: Grid, Dimensions, Import, Export, API Key */}
      <div className="flex items-center gap-1.5">
        <button
          onClick={() => setShowGrid(!showGrid)}
          className={`p-1.5 rounded-md border text-xs transition ${
            showGrid
              ? 'bg-slate-800 border-sky-500/40 text-sky-400'
              : 'bg-slate-950 border-slate-800 text-slate-500 hover:text-slate-300'
          }`}
          title="Toggle Construction Grid"
        >
          <Grid3X3 className="w-3.5 h-3.5" />
        </button>

        <button
          onClick={() => setShowDimensions(!showDimensions)}
          className={`p-1.5 rounded-md border text-xs transition ${
            showDimensions
              ? 'bg-slate-800 border-sky-500/40 text-sky-400'
              : 'bg-slate-950 border-slate-800 text-slate-500 hover:text-slate-300'
          }`}
          title="Toggle 2D Dimension Lines"
        >
          <Ruler className="w-3.5 h-3.5" />
        </button>

        <input
          ref={fileInputRef}
          type="file"
          accept=".json"
          onChange={handleImportJSON}
          className="hidden"
        />
        <button
          onClick={() => fileInputRef.current?.click()}
          className="flex items-center gap-1 px-2 py-1 rounded-md bg-slate-950 border border-slate-800 hover:border-slate-700 text-xs text-slate-300"
          title="Import Blueprint JSON"
        >
          <Upload className="w-3.5 h-3.5" />
          <span className="hidden lg:inline">Load</span>
        </button>

        {/* AI Photorealistic Render & Video Studio */}
        <button
          onClick={onOpenRenderStudio}
          className="flex items-center gap-1 px-2.5 py-1 rounded-md bg-gradient-to-r from-indigo-600 to-sky-600 hover:from-indigo-500 hover:to-sky-500 text-xs font-semibold text-white shadow transition"
          title="Photorealistic AI Render & Video API Studio"
        >
          <Film className="w-3.5 h-3.5" />
          <span className="hidden md:inline">AI Render</span>
        </button>

        {/* Export Dropdown */}
        <div className="relative">
          <button
            onClick={() => setExportOpen((o) => !o)}
            className="flex items-center gap-1 px-2.5 py-1 rounded-md bg-sky-600 hover:bg-sky-500 text-xs font-medium text-white transition"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export</span>
          </button>

          {exportOpen && (
            <div
              className="absolute right-0 mt-1.5 w-48 bg-slate-900 border border-slate-700 rounded-lg shadow-xl py-1 z-50 text-xs"
              onMouseLeave={() => setExportOpen(false)}
            >
              <button
                onClick={() => {
                  exportBlueprintSVG(svgRef.current, project.name);
                  setExportOpen(false);
                }}
                className="w-full text-left px-3 py-1.5 text-slate-200 hover:bg-slate-800"
              >
                2D Blueprint (.SVG)
              </button>
              <button
                onClick={() => {
                  exportBlueprintPNG(svgRef.current, project.name);
                  setExportOpen(false);
                }}
                className="w-full text-left px-3 py-1.5 text-slate-200 hover:bg-slate-800"
              >
                2D Blueprint Image (.PNG)
              </button>
              <button
                onClick={() => {
                  exportSceneGLB(exportGroupRef.current, project.name);
                  setExportOpen(false);
                }}
                className="w-full text-left px-3 py-1.5 text-slate-200 hover:bg-slate-800"
              >
                3D Model (.GLB / GLTF)
              </button>
              <div className="my-1 border-t border-slate-800" />
              <button
                onClick={() => {
                  exportProjectJSON(project);
                  setExportOpen(false);
                }}
                className="w-full text-left px-3 py-1.5 text-sky-400 hover:bg-slate-800"
              >
                Project Blueprint (.JSON)
              </button>
            </div>
          )}
        </div>

        {/* AI Settings */}
        <button
          onClick={() => {
            setTempKey(geminiApiKey);
            setSettingsOpen(true);
          }}
          className={`p-1.5 rounded-md border text-xs transition ${
            geminiApiKey
              ? 'bg-emerald-950/60 border-emerald-500/40 text-emerald-400'
              : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
          }`}
          title="Optional Gemini API Key for AI Prompt-to-Blueprint"
        >
          <KeyRound className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Gemini API Key Modal */}
      {settingsOpen && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-slate-900 border border-slate-700 rounded-xl max-w-md w-full p-5 shadow-2xl">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                <KeyRound className="w-4 h-4 text-sky-400" />
                Optional Gemini AI Blueprint Key
              </h3>
              <button
                onClick={() => setSettingsOpen(false)}
                className="text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-slate-400 mb-3 leading-relaxed">
              BlueprintStudio works 100% offline with its built-in parametric engine. Adding a
              Gemini API key enables freeform AI generation for any custom construction prompt.
              Your key is stored only in your browser&apos;s localStorage.
            </p>
            <input
              type="password"
              value={tempKey}
              onChange={(e) => setTempKey(e.target.value)}
              placeholder="AIza..."
              className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-xs text-slate-100 mb-4 focus:outline-none focus:border-sky-500"
            />
            <div className="flex justify-end gap-2">
              <button
                onClick={() => {
                  setGeminiApiKey('');
                  setTempKey('');
                  setSettingsOpen(false);
                }}
                className="px-3 py-1.5 text-xs text-slate-400 hover:text-white"
              >
                Clear Key
              </button>
              <button
                onClick={() => {
                  setGeminiApiKey(tempKey.trim());
                  setSettingsOpen(false);
                }}
                className="px-3.5 py-1.5 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold text-xs"
              >
                Save Key
              </button>
            </div>
          </div>
        </div>
      )}
    </header>
  );
};
