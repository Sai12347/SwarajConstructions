import React, { useMemo, useState } from 'react';
import * as THREE from 'three';
import { Canvas, useFrame } from '@react-three/fiber';
import { ContactShadows, Grid, OrbitControls, Environment, Sky } from '@react-three/drei';
import {
  Box,
  Layers,
  Scissors,
  Sparkles,
  Building2,
  Construction,
  Sun,
  Moon,
  Video,
} from 'lucide-react';
import { useBlueprintStore } from '../../store/useBlueprintStore';
import { RenderMode3D } from '../../types/blueprint';
import { computeProjectAnalytics, getElementAnimationProgress } from '../../utils/analytics';
import { PrimitiveMesh3D } from './PrimitiveMesh3D';
import { RoomMesh3D } from './RoomMesh3D';
import { ConstructionCrane3D } from './ConstructionCrane3D';

interface Scene3DProps {
  exportGroupRef?: React.RefObject<THREE.Group>;
  onCanvasReady?: (canvas: HTMLCanvasElement) => void;
}

/** Optional smooth architectural drone orbit camera during construction playback */
const CinemaCameraRig: React.FC<{
  active: boolean;
  radius: number;
  targetY: number;
}> = ({ active, radius, targetY }) => {
  useFrame((state, delta) => {
    if (!active) return;
    const t = state.clock.getElapsedTime() * 0.24;
    const dist = Math.max(18, radius * 2.15);
    const desiredX = Math.cos(t) * dist;
    const desiredZ = Math.sin(t) * dist;
    const desiredY = Math.max(10, targetY + dist * 0.42);
    state.camera.position.x = THREE.MathUtils.lerp(state.camera.position.x, desiredX, delta * 1.4);
    state.camera.position.z = THREE.MathUtils.lerp(state.camera.position.z, desiredZ, delta * 1.4);
    state.camera.position.y = THREE.MathUtils.lerp(state.camera.position.y, desiredY, delta * 1.4);
    state.camera.lookAt(0, targetY * 0.55, 0);
  });
  return null;
};

export const Scene3D: React.FC<Scene3DProps> = ({ exportGroupRef, onCanvasReady }) => {
  const project = useBlueprintStore((s) => s.project);
  const selectedId = useBlueprintStore((s) => s.selectedId);
  const selectedRoomId = useBlueprintStore((s) => s.selectedRoomId);
  const selectElement = useBlueprintStore((s) => s.selectElement);
  const selectRoom = useBlueprintStore((s) => s.selectRoom);
  const activeFloor = useBlueprintStore((s) => s.activeFloor);
  const setActiveFloor = useBlueprintStore((s) => s.setActiveFloor);
  const floorAnimProgress = useBlueprintStore((s) => s.floorAnimProgress);

  const timelineProgress = useBlueprintStore((s) => s.timelineProgress);
  const isPlaying = useBlueprintStore((s) => s.isPlaying);
  const renderMode = useBlueprintStore((s) => s.renderMode3D);
  const setRenderMode = useBlueprintStore((s) => s.setRenderMode3D);
  const explodedAmount = useBlueprintStore((s) => s.explodedAmount);
  const setExplodedAmount = useBlueprintStore((s) => s.setExplodedAmount);
  const sectionCutEnabled = useBlueprintStore((s) => s.sectionCutEnabled);
  const setSectionCutEnabled = useBlueprintStore((s) => s.setSectionCutEnabled);
  const sectionCutY = useBlueprintStore((s) => s.sectionCutY);
  const setSectionCutY = useBlueprintStore((s) => s.setSectionCutY);
  const showGrid = useBlueprintStore((s) => s.showGrid);
  const showCrane = useBlueprintStore((s) => s.showCrane);
  const setShowCrane = useBlueprintStore((s) => s.setShowCrane);

  const [daylight, setDaylight] = useState(true);
  const [cinemaCam, setCinemaCam] = useState(true);

  const analytics = useMemo(() => computeProjectAnalytics(project), [project]);

  const clippingPlanes = useMemo(() => {
    if (!sectionCutEnabled) return [];
    return [new THREE.Plane(new THREE.Vector3(0, -1, 0), sectionCutY)];
  }, [sectionCutEnabled, sectionCutY]);

  const staggerMap = useMemo(() => {
    const counts: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 };
    const indices: Record<string, { idx: number; total: number }> = {};
    for (const el of project.elements) {
      counts[el.phase] = (counts[el.phase] || 0) + 1;
    }
    const running: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 };
    for (const el of project.elements) {
      indices[el.id] = { idx: running[el.phase]++, total: counts[el.phase] };
    }
    return indices;
  }, [project.elements]);

  const availableFloors = useMemo(() => {
    const maxFromRooms = (project.rooms ?? []).reduce((m, r) => Math.max(m, r.floor), 0);
    const count = Math.max(project.floorCount ?? 0, maxFromRooms);
    return Array.from({ length: count }, (_, i) => i + 1);
  }, [project.floorCount, project.rooms]);

  const visibleRooms = useMemo(() => {
    const rooms = project.rooms ?? [];
    if (activeFloor !== null) {
      return rooms.filter((r) => r.floor === activeFloor);
    }
    return rooms;
  }, [project.rooms, activeFloor]);

  const siteW = Math.max(12, project.plotWidth ?? analytics.boundingBox.width + 6);
  const siteD = Math.max(10, project.plotLength ?? analytics.boundingBox.depth + 6);
  const siteRadius = Math.max(8, Math.hypot(siteW / 2, siteD / 2));
  const maxHeight = Math.max(8, analytics.boundingBox.height);
  const isXray = renderMode === 'xray';
  const useRealisticSky = daylight && !isXray && renderMode === 'shaded';

  return (
    <div
      className="relative w-full h-full overflow-hidden"
      style={{ background: isXray ? '#061529' : useRealisticSky ? '#87b8e8' : '#090e1a' }}
    >
      {/* 3D Floating Mode Bar */}
      <div className="absolute top-3 left-3 z-10 flex flex-wrap items-center gap-1 bg-slate-900/90 backdrop-blur border border-slate-700/80 rounded-lg px-2 py-1.5 shadow-lg">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-emerald-400 px-1.5">
          {activeFloor !== null ? `Floor ${activeFloor} Cutaway` : '3D Realistic'}
        </span>
        <div className="h-4 w-px bg-slate-700" />
        {(
          [
            { id: 'shaded', label: 'Realistic', icon: Box },
            { id: 'xray', label: 'X-Ray', icon: Sparkles },
            { id: 'wireframe', label: 'Wire', icon: Layers },
          ] as Array<{ id: RenderMode3D; label: string; icon: React.ElementType }>
        ).map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            onClick={() => setRenderMode(id)}
            className={`flex items-center gap-1 px-2 py-0.5 text-xs rounded font-medium transition ${
              renderMode === id
                ? 'bg-sky-500 text-slate-950'
                : 'text-slate-300 hover:bg-slate-800'
            }`}
          >
            <Icon className="w-3 h-3" />
            {label}
          </button>
        ))}

        <div className="h-4 w-px bg-slate-700" />

        <button
          onClick={() => setDaylight(!daylight)}
          className={`flex items-center gap-1 px-2 py-0.5 text-xs rounded font-medium transition ${
            daylight ? 'bg-amber-400/20 text-amber-300' : 'text-slate-400 hover:bg-slate-800'
          }`}
          title="Toggle Daylight Sky vs Dark Studio"
        >
          {daylight ? <Sun className="w-3 h-3" /> : <Moon className="w-3 h-3" />}
          {daylight ? 'Sun' : 'Night'}
        </button>

        <button
          onClick={() => setShowCrane(!showCrane)}
          className={`flex items-center gap-1 px-2 py-0.5 text-xs rounded font-medium transition ${
            showCrane ? 'bg-amber-500/20 text-amber-300' : 'text-slate-400 hover:bg-slate-800'
          }`}
          title="Toggle Tower Crane & Scaffolding during construction"
        >
          <Construction className="w-3 h-3" />
          Site
        </button>

        <button
          onClick={() => setCinemaCam(!cinemaCam)}
          className={`flex items-center gap-1 px-2 py-0.5 text-xs rounded font-medium transition ${
            cinemaCam ? 'bg-indigo-500/25 text-indigo-300' : 'text-slate-400 hover:bg-slate-800'
          }`}
          title="Auto-orbit Cinema Drone Camera while playing animation"
        >
          <Video className="w-3 h-3" />
          Cam
        </button>
      </div>

      {/* 3D Inspection Controls (Exploded & Section Cut) */}
      <div className="absolute top-3 right-3 z-10 flex items-center gap-3 bg-slate-900/90 backdrop-blur border border-slate-700/80 rounded-lg px-3 py-1.5 shadow-lg text-xs">
        <label className="flex items-center gap-2 text-slate-300">
          <span className="text-[11px] text-slate-400">Explode</span>
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={explodedAmount}
            onChange={(e) => setExplodedAmount(parseFloat(e.target.value))}
            className="w-14 h-1.5 cursor-pointer"
          />
        </label>

        <div className="h-4 w-px bg-slate-700" />

        <div className="flex items-center gap-1.5">
          <button
            onClick={() => setSectionCutEnabled(!sectionCutEnabled)}
            className={`flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-medium transition ${
              sectionCutEnabled
                ? 'bg-amber-500 text-slate-950'
                : 'text-slate-300 hover:bg-slate-800'
            }`}
            title="Toggle horizontal section slice"
          >
            <Scissors className="w-3 h-3" />
            Cut
          </button>
          {sectionCutEnabled && (
            <input
              type="range"
              min={0.5}
              max={24}
              step={0.5}
              value={sectionCutY}
              onChange={(e) => setSectionCutY(parseFloat(e.target.value))}
              className="w-14 h-1.5 cursor-pointer"
              title={`Section height: ${sectionCutY}m`}
            />
          )}
        </div>
      </div>

      {/* Interactive Click-a-Floor Architecture HUD */}
      {availableFloors.length > 0 && (
        <div className="absolute left-3 top-1/2 -translate-y-1/2 z-10 flex flex-col gap-1 bg-slate-900/90 backdrop-blur border border-slate-700/80 rounded-xl p-1.5 shadow-xl">
          <div className="flex items-center justify-center gap-1 text-[9px] font-bold uppercase tracking-wider text-sky-400 px-1 pb-0.5 border-b border-slate-800">
            <Building2 className="w-3 h-3" />
            Floors
          </div>
          <button
            onClick={() => setActiveFloor(null)}
            className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition ${
              activeFloor === null
                ? 'bg-sky-500 text-slate-950'
                : 'text-slate-300 hover:bg-slate-800'
            }`}
          >
            All
          </button>
          {[...availableFloors].reverse().map((floorNum) => (
            <button
              key={floorNum}
              onClick={() => setActiveFloor(floorNum)}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition ${
                activeFloor === floorNum
                  ? 'bg-emerald-400 text-slate-950 shadow'
                  : 'text-slate-300 hover:bg-slate-800'
              }`}
              title={`Animate & inspect Floor ${floorNum} rooms`}
            >
              F{floorNum}
            </button>
          ))}
        </div>
      )}

      {/* Three.js Canvas */}
      <Canvas
        shadows
        gl={{
          antialias: true,
          localClippingEnabled: true,
          preserveDrawingBuffer: true,
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.05,
        }}
        camera={{ position: [24, 16, 24], fov: 40, near: 0.1, far: 450 }}
        onCreated={({ gl }) => {
          onCanvasReady?.(gl.domElement);
        }}
        onPointerMissed={() => {
          selectElement(null);
          selectRoom(null);
        }}
      >
        {useRealisticSky ? (
          <>
            <Sky
              distance={450000}
              sunPosition={[60, 28, 45]}
              inclination={0.48}
              azimuth={0.22}
              turbidity={6}
              rayleigh={1.2}
            />
            <fog attach="fog" args={['#cfe0f5', 75, 220]} />
          </>
        ) : (
          <>
            <color attach="background" args={[isXray ? '#061529' : '#0b1120']} />
            <fog attach="fog" args={[isXray ? '#061529' : '#0b1120', 60, 175]} />
          </>
        )}

        <ambientLight intensity={isXray ? 0.8 : useRealisticSky ? 0.55 : 0.42} />
        <hemisphereLight
          args={[useRealisticSky ? '#dbeafe' : '#38bdf8', useRealisticSky ? '#4d6b47' : '#1e293b', 0.45]}
        />
        <directionalLight
          position={[32, 42, 26]}
          intensity={useRealisticSky ? 1.85 : 1.35}
          color={useRealisticSky ? '#fff7ed' : '#f8fafc'}
          castShadow
          shadow-mapSize={[2048, 2048]}
          shadow-bias={-0.0004}
          shadow-camera-left={-42}
          shadow-camera-right={42}
          shadow-camera-top={42}
          shadow-camera-bottom={-42}
        />
        <directionalLight position={[-20, 14, -18]} intensity={0.45} color="#93c5fd" />

        {!isXray && <Environment preset={useRealisticSky ? 'park' : 'city'} />}

        {/* Realistic Ground Site Terrain & Gravel Construction Pad */}
        {useRealisticSky && (
          <group position={[0, -0.04, 0]}>
            {/* Surrounding landscaped terrain */}
            <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
              <circleGeometry args={[140, 48]} />
              <meshStandardMaterial color="#58704c" roughness={0.95} metalness={0} />
            </mesh>
            {/* Compacted gravel / earth construction site pad matching exact user field */}
            <mesh position={[0, 0.02, 0]} receiveShadow>
              <boxGeometry args={[siteW, 0.04, siteD]} />
              <meshStandardMaterial color="#8b8175" roughness={0.95} metalness={0} />
            </mesh>
            {/* 4 Corner Survey Boundary Stakes */}
            {[
              [-siteW / 2, -siteD / 2],
              [siteW / 2, -siteD / 2],
              [-siteW / 2, siteD / 2],
              [siteW / 2, siteD / 2],
            ].map(([sx, sz], i) => (
              <mesh key={i} position={[sx, 0.5, sz]}>
                <cylinderGeometry args={[0.08, 0.08, 1.0, 8]} />
                <meshStandardMaterial color="#f59e0b" roughness={0.4} />
              </mesh>
            ))}
          </group>
        )}

        {showGrid && (
          <Grid
            args={[80, 80]}
            cellSize={1}
            cellThickness={0.45}
            cellColor={isXray ? '#1e3a5f' : useRealisticSky ? '#64748b' : '#1e293b'}
            sectionSize={5}
            sectionThickness={0.9}
            sectionColor={isXray ? '#38bdf8' : useRealisticSky ? '#334155' : '#334155'}
            fadeDistance={90}
            fadeStrength={1}
            position={[0, 0.005, 0]}
          />
        )}

        {/* Animated Construction Tower Crane, Scaffolding & Particles */}
        <ConstructionCrane3D
          siteWidth={siteW}
          siteDepth={siteD}
          maxHeight={maxHeight}
          timelineProgress={timelineProgress}
          visible={showCrane && activeFloor === null}
        />

        {/* Cinema Drone Camera during active playback */}
        <CinemaCameraRig
          active={cinemaCam && isPlaying && activeFloor === null}
          radius={siteRadius}
          targetY={Math.max(4, maxHeight * timelineProgress)}
        />

        {/* Section Cut Visual Plane Indicator */}
        {sectionCutEnabled && (
          <mesh position={[0, sectionCutY, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[52, 52]} />
            <meshBasicMaterial
              color="#f59e0b"
              transparent
              opacity={0.08}
              side={THREE.DoubleSide}
              depthWrite={false}
            />
          </mesh>
        )}

        {/* Structural Elements + Interior Rooms Group */}
        <group ref={exportGroupRef}>
          {project.elements.map((el) => {
            const st = staggerMap[el.id] ?? { idx: 0, total: 1 };
            return (
              <PrimitiveMesh3D
                key={el.id}
                element={el}
                timelineProgress={timelineProgress}
                staggerIndex={st.idx}
                phaseTotal={st.total}
                renderMode={renderMode}
                explodedAmount={explodedAmount}
                activeFloor={activeFloor}
                floorAnimProgress={floorAnimProgress}
                isSelected={el.id === selectedId}
                clippingPlanes={clippingPlanes}
                onSelect={selectElement}
              />
            );
          })}

          {visibleRooms.map((room) => {
            const reveal =
              activeFloor !== null
                ? floorAnimProgress
                : getElementAnimationProgress(4, timelineProgress);
            return (
              <RoomMesh3D
                key={room.id}
                room={room}
                revealProgress={reveal}
                isSelected={room.id === selectedRoomId}
                isFloorFocused={activeFloor === room.floor}
                renderMode={renderMode}
                explodedAmount={explodedAmount}
                onSelect={selectRoom}
              />
            );
          })}
        </group>

        {!isXray && (
          <ContactShadows
            position={[0, 0.01, 0]}
            opacity={0.45}
            scale={65}
            blur={1.8}
            far={18}
          />
        )}

        <OrbitControls
          makeDefault
          enableDamping
          dampingFactor={0.06}
          maxPolarAngle={Math.PI / 2 - 0.02}
          minDistance={4}
          maxDistance={125}
        />
      </Canvas>

      {/* Bottom-left hint */}
      <div className="pointer-events-none absolute bottom-3 left-3 text-[10px] font-mono text-slate-200 bg-slate-900/80 px-2 py-1 rounded border border-slate-700/80">
        {activeFloor !== null
          ? `Viewing Floor ${activeFloor} Architecture · Click any room to edit`
          : 'Drag: Orbit · Scroll: Zoom · Click F1/F2 on left for floor rooms'}
      </div>
    </div>
  );
};
