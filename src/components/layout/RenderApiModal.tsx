import React, { useEffect, useState } from 'react';
import {
  Camera,
  Film,
  Sparkles,
  X,
  Loader2,
  Download,
  KeyRound,
  Play,
  Pause,
  Clapperboard,
} from 'lucide-react';
import { useBlueprintStore } from '../../store/useBlueprintStore';
import {
  generateTimelapseVideoWithFal,
  RENDER_STYLE_PROMPTS,
  renderPhotorealisticWithGemini,
  RenderStylePreset,
} from '../../utils/renderApis';

interface RenderApiModalProps {
  open: boolean;
  onClose: () => void;
  captureSnapshot: () => string | null;
}

interface TimelapseStage {
  label: string;
  progress: number;
  style: RenderStylePreset;
  imageUrl?: string;
}

const TIMELAPSE_STAGES: Array<{ label: string; progress: number; style: RenderStylePreset }> = [
  { label: 'Stage 1: Site & Foundation Pour', progress: 0.22, style: 'active-construction' },
  { label: 'Stage 2: Structural Frame & Columns', progress: 0.52, style: 'active-construction' },
  { label: 'Stage 3: Walls, Roof & Scaffolding', progress: 0.82, style: 'active-construction' },
  { label: 'Stage 4: Completed Photorealistic Build', progress: 1.0, style: 'golden-hour' },
];

const waitMs = (ms: number) => new Promise((r) => setTimeout(r, ms));

export const RenderApiModal: React.FC<RenderApiModalProps> = ({
  open,
  onClose,
  captureSnapshot,
}) => {
  const project = useBlueprintStore((s) => s.project);
  const geminiApiKey = useBlueprintStore((s) => s.geminiApiKey);
  const setGeminiApiKey = useBlueprintStore((s) => s.setGeminiApiKey);
  const setTimelineProgress = useBlueprintStore((s) => s.setTimelineProgress);
  const setActiveFloor = useBlueprintStore((s) => s.setActiveFloor);

  const [falApiKey, setFalApiKey] = useState(
    () => (typeof window !== 'undefined' ? window.localStorage.getItem('blueprint_fal_key') || '' : '')
  );
  const [style, setStyle] = useState<RenderStylePreset>('golden-hour');
  const [mode, setMode] = useState<'timelapse' | 'image' | 'video'>('timelapse');
  const [loading, setLoading] = useState(false);
  const [statusText, setStatusText] = useState('');
  const [error, setError] = useState<string | null>(null);

  const [resultImage, setResultImage] = useState<string | null>(null);
  const [resultVideo, setResultVideo] = useState<string | null>(null);
  const [timelapseFrames, setTimelapseFrames] = useState<TimelapseStage[]>([]);
  const [playIdx, setPlayIdx] = useState(0);
  const [isPlayingFilm, setIsPlayingFilm] = useState(false);

  // Smooth cross-fade playback loop for the 4-stage Real-Photo Construction Film
  useEffect(() => {
    if (!isPlayingFilm || timelapseFrames.length < 2) return;
    const id = window.setInterval(() => {
      setPlayIdx((prev) => (prev + 1) % timelapseFrames.length);
    }, 2600);
    return () => window.clearInterval(id);
  }, [isPlayingFilm, timelapseFrames.length]);

  if (!open) return null;

  const saveFalKey = (val: string) => {
    setFalApiKey(val);
    if (typeof window !== 'undefined') {
      window.localStorage.setItem('blueprint_fal_key', val);
    }
  };

  const handleRun = async () => {
    setError(null);
    setStatusText('');

    if (mode === 'timelapse') {
      if (!geminiApiKey.trim()) {
        setError('Enter your Google Gemini API key below to generate the 4-stage real-photo construction film.');
        return;
      }
      setLoading(true);
      setIsPlayingFilm(false);
      setActiveFloor(null);
      const generated: TimelapseStage[] = [];
      try {
        for (let i = 0; i < TIMELAPSE_STAGES.length; i++) {
          const st = TIMELAPSE_STAGES[i];
          setStatusText(`Rendering real photo ${i + 1}/4: ${st.label}...`);
          setTimelineProgress(st.progress);
          // Wait for Three.js canvas to render the exact phase frame
          await waitMs(380);
          const snap = captureSnapshot();
          if (!snap) throw new Error('Switch to Split or 3D view so the 3D scene can be captured.');
          const realImg = await renderPhotorealisticWithGemini(
            snap,
            `${project.name} — ${st.label}`,
            st.style,
            geminiApiKey.trim()
          );
          generated.push({ ...st, imageUrl: realImg });
          setTimelapseFrames([...generated]);
          setPlayIdx(generated.length - 1);
        }
        setPlayIdx(0);
        setIsPlayingFilm(true);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Real-photo timelapse generation failed');
      } finally {
        setLoading(false);
        setStatusText('');
      }
      return;
    }

    const snap = captureSnapshot();
    if (!snap) {
      setError('Switch to Split or 3D view first so the 3D canvas can be captured.');
      return;
    }

    if (mode === 'image') {
      if (!geminiApiKey.trim()) {
        setError('Enter your Google Gemini API key below to generate a photorealistic render.');
        return;
      }
      setLoading(true);
      try {
        const img = await renderPhotorealisticWithGemini(snap, project.name, style, geminiApiKey.trim());
        setResultImage(img);
        setResultVideo(null);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Render failed');
      } finally {
        setLoading(false);
      }
    } else {
      if (!falApiKey.trim()) {
        setError('Enter your fal.ai API key below to generate a photorealistic AI video (.mp4).');
        return;
      }
      setLoading(true);
      try {
        const vid = await generateTimelapseVideoWithFal(snap, project.name, style, falApiKey.trim());
        setResultVideo(vid);
        setResultImage(null);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Video generation failed');
      } finally {
        setLoading(false);
      }
    }
  };

  return (
    <div className="fixed inset-0 bg-black/75 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-slate-900 border border-slate-700 rounded-2xl max-w-3xl w-full max-h-[92vh] overflow-y-auto p-5 shadow-2xl space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <Clapperboard className="w-4 h-4 text-sky-400" />
              Real-Photo Construction Timelapse &amp; AI Video Studio
            </h3>
            <p className="text-[11px] text-slate-400 mt-0.5">
              Generates real-world photorealistic construction stage photography &amp; cinema AI videos directly from your exact blueprint.
            </p>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-white p-1">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* 3 Modes */}
        <div className="grid grid-cols-3 gap-2">
          <button
            onClick={() => setMode('timelapse')}
            className={`flex items-center justify-center gap-1.5 py-2.5 px-2 rounded-xl border text-xs font-semibold transition ${
              mode === 'timelapse'
                ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
                : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
            }`}
          >
            <Clapperboard className="w-3.5 h-3.5" />
            4-Stage Real Film (Gemini)
          </button>
          <button
            onClick={() => setMode('image')}
            className={`flex items-center justify-center gap-1.5 py-2.5 px-2 rounded-xl border text-xs font-semibold transition ${
              mode === 'image'
                ? 'bg-sky-500/20 border-sky-400 text-sky-200'
                : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
            }`}
          >
            <Camera className="w-3.5 h-3.5" />
            Real Photo Render (Gemini)
          </button>
          <button
            onClick={() => setMode('video')}
            className={`flex items-center justify-center gap-1.5 py-2.5 px-2 rounded-xl border text-xs font-semibold transition ${
              mode === 'video'
                ? 'bg-indigo-500/20 border-indigo-400 text-indigo-200'
                : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
            }`}
          >
            <Film className="w-3.5 h-3.5" />
            Cinema AI Video (fal.ai)
          </button>
        </div>

        {/* Style Presets (for single photo & video) */}
        {mode !== 'timelapse' && (
          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
              Photorealistic Style
            </label>
            <div className="grid grid-cols-2 gap-1.5">
              {(Object.entries(RENDER_STYLE_PROMPTS) as Array<[RenderStylePreset, { label: string }]>).map(
                ([id, info]) => (
                  <button
                    key={id}
                    onClick={() => setStyle(id)}
                    className={`px-3 py-2 rounded-lg border text-left text-xs transition ${
                      style === id
                        ? 'bg-slate-800 border-sky-400 text-white font-medium'
                        : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {info.label}
                  </button>
                )
              )}
            </div>
          </div>
        )}

        {/* API Key Input */}
        <div className="bg-slate-950/80 border border-slate-800 rounded-xl p-3 space-y-2">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-300">
            <KeyRound className="w-3.5 h-3.5 text-amber-400" />
            {mode === 'video'
              ? 'fal.ai API Key (Kling Image-to-Video)'
              : 'Google AI Studio (Gemini) API Key'}
          </div>
          {mode !== 'video' ? (
            <input
              type="password"
              value={geminiApiKey}
              onChange={(e) => setGeminiApiKey(e.target.value)}
              placeholder="AIza... (get free/paid key at aistudio.google.com)"
              className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-sky-500"
            />
          ) : (
            <input
              type="password"
              value={falApiKey}
              onChange={(e) => saveFalKey(e.target.value)}
              placeholder="fal_... (get key at fal.ai/dashboard/keys)"
              className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-indigo-500"
            />
          )}
        </div>

        {error && (
          <div className="text-xs text-rose-300 bg-rose-950/50 border border-rose-500/40 rounded-lg p-2.5">
            {error}
          </div>
        )}

        {/* 4-Stage Real-Photo Construction Film Player */}
        {mode === 'timelapse' && timelapseFrames.length > 0 && (
          <div className="space-y-3 bg-slate-950 border border-slate-800 rounded-xl p-3">
            <div className="relative aspect-video w-full overflow-hidden rounded-lg bg-black">
              {timelapseFrames.map((frame, i) => (
                <img
                  key={frame.label}
                  src={frame.imageUrl}
                  alt={frame.label}
                  className={`absolute inset-0 w-full h-full object-cover transition-all duration-1000 ${
                    i === playIdx ? 'opacity-100 scale-105' : 'opacity-0 scale-100'
                  }`}
                />
              ))}
              <div className="absolute bottom-3 left-3 bg-black/75 backdrop-blur px-3 py-1.5 rounded-lg border border-white/15 text-xs font-semibold text-white">
                {timelapseFrames[playIdx]?.label}
              </div>
            </div>

            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setIsPlayingFilm((p) => !p)}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs"
                >
                  {isPlayingFilm ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                  {isPlayingFilm ? 'Pause Film' : 'Play Real Timelapse'}
                </button>
                <div className="flex gap-1">
                  {timelapseFrames.map((f, i) => (
                    <button
                      key={f.label}
                      onClick={() => {
                        setIsPlayingFilm(false);
                        setPlayIdx(i);
                      }}
                      className={`px-2 py-1 rounded text-[11px] font-mono ${
                        i === playIdx
                          ? 'bg-sky-500 text-slate-950 font-bold'
                          : 'bg-slate-800 text-slate-300'
                      }`}
                    >
                      S{i + 1}
                    </button>
                  ))}
                </div>
              </div>

              {timelapseFrames[playIdx]?.imageUrl && (
                <a
                  href={timelapseFrames[playIdx].imageUrl}
                  download={`stage-${playIdx + 1}-real-render.png`}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-slate-200"
                >
                  <Download className="w-3.5 h-3.5" />
                  Save Frame
                </a>
              )}
            </div>
          </div>
        )}

        {/* Single Image / Video Result */}
        {mode === 'image' && resultImage && (
          <div className="space-y-2">
            <img src={resultImage} alt="Photorealistic Render" className="w-full rounded-xl border border-slate-700" />
            <a
              href={resultImage}
              download={`${project.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-real-render.png`}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white"
            >
              <Download className="w-3.5 h-3.5" />
              Download Photorealistic Render (.PNG)
            </a>
          </div>
        )}

        {mode === 'video' && resultVideo && (
          <div className="space-y-2">
            <video src={resultVideo} controls autoPlay loop className="w-full rounded-xl border border-slate-700" />
            <a
              href={resultVideo}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-xs font-semibold text-white"
            >
              <Download className="w-3.5 h-3.5" />
              Download Cinema Video (.MP4)
            </a>
          </div>
        )}

        <div className="flex items-center justify-between pt-2 border-t border-slate-800">
          <span className="text-[11px] text-sky-400 font-mono">{statusText}</span>
          <div className="flex gap-2">
            <button onClick={onClose} className="px-3.5 py-2 text-xs text-slate-400 hover:text-white">
              Close
            </button>
            <button
              onClick={handleRun}
              disabled={loading}
              className="flex items-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-emerald-500 to-sky-500 hover:from-emerald-400 hover:to-sky-400 text-slate-950 font-bold text-xs shadow-lg disabled:opacity-60"
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
              {loading
                ? 'Generating Real Visuals...'
                : mode === 'timelapse'
                  ? 'Generate 4-Stage Real-Photo Film'
                  : mode === 'image'
                    ? 'Generate Photorealistic Render'
                    : 'Generate Realistic AI Video (.MP4)'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
