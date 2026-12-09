import React from 'react';
import { Play, Pause, RotateCcw, FastForward } from 'lucide-react';
import { useBlueprintStore } from '../../store/useBlueprintStore';
import { ConstructionPhase, PHASE_META } from '../../types/blueprint';

const SPEEDS = [0.5, 1, 2, 4];

export const TimelineBar: React.FC = () => {
  const timelineProgress = useBlueprintStore((s) => s.timelineProgress);
  const setTimelineProgress = useBlueprintStore((s) => s.setTimelineProgress);
  const isPlaying = useBlueprintStore((s) => s.isPlaying);
  const togglePlay = useBlueprintStore((s) => s.togglePlay);
  const setIsPlaying = useBlueprintStore((s) => s.setIsPlaying);
  const playbackSpeed = useBlueprintStore((s) => s.playbackSpeed);
  const setPlaybackSpeed = useBlueprintStore((s) => s.setPlaybackSpeed);
  const jumpToPhase = useBlueprintStore((s) => s.jumpToPhase);

  const currentPhase = Math.min(
    6,
    Math.max(1, Math.ceil(timelineProgress * 6))
  ) as ConstructionPhase;

  const cycleSpeed = () => {
    const idx = SPEEDS.indexOf(playbackSpeed);
    setPlaybackSpeed(SPEEDS[(idx + 1) % SPEEDS.length]);
  };

  return (
    <footer className="h-16 bg-slate-900 border-t border-slate-800 px-4 flex items-center gap-4 shrink-0 z-20">
      {/* Playback Controls */}
      <div className="flex items-center gap-1.5 shrink-0">
        <button
          onClick={() => {
            setIsPlaying(false);
            setTimelineProgress(0);
          }}
          className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 transition"
          title="Reset Construction to 0%"
        >
          <RotateCcw className="w-3.5 h-3.5" />
        </button>

        <button
          onClick={togglePlay}
          className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold text-xs shadow transition"
        >
          {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
          {isPlaying ? 'Pause' : timelineProgress >= 0.999 ? 'Replay Build' : 'Animate Build'}
        </button>

        <button
          onClick={cycleSpeed}
          className="flex items-center gap-1 px-2 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-mono text-slate-300 transition"
          title="Playback Speed"
        >
          <FastForward className="w-3 h-3 text-sky-400" />
          {playbackSpeed}x
        </button>
      </div>

      {/* Scrubber & Phase Pills */}
      <div className="flex-1 flex flex-col gap-1 min-w-0">
        <div className="flex items-center justify-between text-[11px]">
          <span className="font-medium text-slate-200 truncate">
            {timelineProgress <= 0.005
              ? 'Site Cleared — Ready to Build'
              : PHASE_META[currentPhase].label}
          </span>
          <span className="font-mono text-sky-400 font-semibold">
            {Math.round(timelineProgress * 100)}%
          </span>
        </div>

        <input
          type="range"
          min={0}
          max={1}
          step={0.002}
          value={timelineProgress}
          onChange={(e) => {
            setIsPlaying(false);
            setTimelineProgress(parseFloat(e.target.value));
          }}
          className="w-full h-1.5 cursor-pointer"
        />
      </div>

      {/* Quick Phase Jump Pills */}
      <div className="hidden xl:flex items-center gap-1 shrink-0">
        {([1, 2, 3, 4, 5, 6] as ConstructionPhase[]).map((p) => {
          const isReached = timelineProgress >= p / 6 - 0.01;
          const isCurrent = timelineProgress > (p - 1) / 6 && timelineProgress <= p / 6;
          return (
            <button
              key={p}
              onClick={() => jumpToPhase(p)}
              className={`px-2 py-1 rounded text-[10px] font-medium border transition ${
                isCurrent
                  ? 'bg-sky-500/20 border-sky-400 text-sky-300'
                  : isReached
                    ? 'bg-slate-800 border-slate-700 text-slate-200'
                    : 'bg-slate-950 border-slate-800 text-slate-500 hover:text-slate-300'
              }`}
              title={PHASE_META[p].label}
            >
              {p}. {PHASE_META[p].short}
            </button>
          );
        })}
      </div>
    </footer>
  );
};
