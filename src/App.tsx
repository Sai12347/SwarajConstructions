import { useCallback, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { TopBar } from './components/layout/TopBar';
import { ToolSidebar } from './components/layout/ToolSidebar';
import { Inspector } from './components/layout/Inspector';
import { TimelineBar } from './components/layout/TimelineBar';
import { RenderApiModal } from './components/layout/RenderApiModal';
import { PlotSetupWizard } from './components/layout/PlotSetupWizard';
import { Blueprint2D } from './components/viewport2d/Blueprint2D';
import { Scene3D } from './components/viewport3d/Scene3D';
import { useBlueprintStore } from './store/useBlueprintStore';
import { fetchServerAiStatus } from './utils/apiClient';

export default function App() {
  const viewportMode = useBlueprintStore((s) => s.viewportMode);
  const isPlaying = useBlueprintStore((s) => s.isPlaying);
  const playbackSpeed = useBlueprintStore((s) => s.playbackSpeed);
  const setTimelineProgress = useBlueprintStore((s) => s.setTimelineProgress);
  const setIsPlaying = useBlueprintStore((s) => s.setIsPlaying);
  const activeFloor = useBlueprintStore((s) => s.activeFloor);
  const floorAnimProgress = useBlueprintStore((s) => s.floorAnimProgress);
  const setFloorAnimProgress = useBlueprintStore((s) => s.setFloorAnimProgress);
  const setServerAiStatus = useBlueprintStore((s) => s.setServerAiStatus);

  // Check whether the serverless /api proxy has AI keys configured (keys never reach browser)
  useEffect(() => {
    void fetchServerAiStatus().then(setServerAiStatus);
  }, [setServerAiStatus]);

  const svgRef = useRef<SVGSVGElement>(null);
  const exportGroupRef = useRef<THREE.Group>(null);
  const webglCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [renderModalOpen, setRenderModalOpen] = useState(false);

  const captureSnapshot = useCallback(() => {
    const canvas = webglCanvasRef.current;
    if (!canvas) return null;
    try {
      return canvas.toDataURL('image/png');
    } catch {
      return null;
    }
  }, []);

  // Smooth requestAnimationFrame construction animation loop
  useEffect(() => {
    if (!isPlaying) return;
    let rafId = 0;
    let lastTime = performance.now();

    const tick = (now: number) => {
      const dt = (now - lastTime) / 1000;
      lastTime = now;
      const current = useBlueprintStore.getState().timelineProgress;
      const next = current + (dt * playbackSpeed) / 11;
      if (next >= 1) {
        setTimelineProgress(1);
        setIsPlaying(false);
        return;
      }
      setTimelineProgress(next);
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying, playbackSpeed, setTimelineProgress, setIsPlaying]);

  // Smooth floor-architecture cutaway reveal animation whenever user clicks a floor
  useEffect(() => {
    if (activeFloor === null || floorAnimProgress >= 1) return;
    let rafId = 0;
    let lastTime = performance.now();

    const tick = (now: number) => {
      const dt = (now - lastTime) / 1000;
      lastTime = now;
      const cur = useBlueprintStore.getState().floorAnimProgress;
      const next = Math.min(1, cur + dt / 0.85);
      setFloorAnimProgress(next);
      if (next < 1) {
        rafId = requestAnimationFrame(tick);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [activeFloor, floorAnimProgress < 1, setFloorAnimProgress]);

  return (
    <div className="h-screen w-screen flex flex-col bg-slate-950 text-slate-100 overflow-hidden">
      <TopBar
        svgRef={svgRef}
        exportGroupRef={exportGroupRef}
        onOpenRenderStudio={() => setRenderModalOpen(true)}
      />

      <div className="flex-1 flex min-h-0 overflow-hidden">
        <ToolSidebar />

        <main className="flex-1 flex min-w-0 min-h-0 bg-slate-950">
          {viewportMode === 'split' && (
            <>
              <div className="w-1/2 h-full border-r border-slate-800 min-w-0">
                <Blueprint2D svgRef={svgRef} />
              </div>
              <div className="w-1/2 h-full min-w-0">
                <Scene3D
                  exportGroupRef={exportGroupRef}
                  onCanvasReady={(c) => {
                    webglCanvasRef.current = c;
                  }}
                />
              </div>
            </>
          )}

          {viewportMode === '2d' && (
            <div className="w-full h-full">
              <Blueprint2D svgRef={svgRef} />
            </div>
          )}

          {viewportMode === '3d' && (
            <div className="w-full h-full">
              <Scene3D
                exportGroupRef={exportGroupRef}
                onCanvasReady={(c) => {
                  webglCanvasRef.current = c;
                }}
              />
            </div>
          )}
        </main>

        <Inspector />
      </div>

      <TimelineBar />

      <RenderApiModal
        open={renderModalOpen}
        onClose={() => setRenderModalOpen(false)}
        captureSnapshot={captureSnapshot}
      />

      <PlotSetupWizard />
    </div>
  );
}
