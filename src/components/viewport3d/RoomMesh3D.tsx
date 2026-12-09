import React from 'react';
import { Edges, Html } from '@react-three/drei';
import { RenderMode3D, ROOM_TYPE_META, RoomDefinition } from '../../types/blueprint';

interface RoomMesh3DProps {
  room: RoomDefinition;
  revealProgress: number;
  isSelected: boolean;
  isFloorFocused: boolean;
  renderMode: RenderMode3D;
  explodedAmount: number;
  onSelect: (roomId: string) => void;
}

/**
 * Renders an editable architectural room in 3D:
 * - Room floor finish pad
 * - Cutaway interior partition walls (with doorway opening on front wall)
 * - Minimal architectural furniture cues (bed, sofa, kitchen counter, office desk, bath)
 * - Floating architectural label when floor is focused
 */
export const RoomMesh3D: React.FC<RoomMesh3DProps> = ({
  room,
  revealProgress,
  isSelected,
  isFloorFocused,
  renderMode,
  explodedAmount,
  onSelect,
}) => {
  if (revealProgress <= 0.02) return null;

  const meta = ROOM_TYPE_META[room.type];
  const accentColor = room.color || meta.color;
  const wallT = 0.12;
  // Cutaway wall height when focused so user can clearly inspect every room inside the floor!
  const targetWallH = isFloorFocused ? Math.min(room.height * 0.62, 1.95) : room.height * 0.92;
  const animWallH = Math.max(0.05, targetWallH * revealProgress);
  const explodeY = (room.floor - 1) * explodedAmount * 3.0;
  const baseY = room.elevation + 0.04 + explodeY;

  const isXray = renderMode === 'xray';
  const isWireframe = renderMode === 'wireframe';

  const wallMatProps = isXray
    ? {
        color: isSelected ? '#facc15' : accentColor,
        transparent: true,
        opacity: 0.25,
        depthWrite: false,
      }
    : {
        color: isSelected ? '#fde047' : '#e2e8f0',
        roughness: 0.8,
        metalness: 0.05,
        wireframe: isWireframe,
      };

  const floorColor = isSelected ? '#f59e0b' : isXray ? accentColor : meta.floorColor;
  const w = room.width;
  const d = room.depth;

  return (
    <group
      position={[room.x, baseY, room.z]}
      onClick={(e) => {
        e.stopPropagation();
        onSelect(room.id);
      }}
    >
      {/* Room Floor Finish Slab */}
      <mesh position={[0, 0.03, 0]} receiveShadow scale={[revealProgress, 1, revealProgress]}>
        <boxGeometry args={[w - 0.06, 0.06, d - 0.06]} />
        <meshStandardMaterial
          color={floorColor}
          roughness={0.7}
          metalness={0.05}
          transparent={isXray}
          opacity={isXray ? 0.32 : 1}
        />
        {(isSelected || isFloorFocused) && (
          <Edges threshold={15} color={isSelected ? '#facc15' : accentColor} />
        )}
      </mesh>

      {/* Interior Partition Walls (only if room is not an open balcony) */}
      {room.type !== 'balcony' && (
        <group>
          {/* Back Partition Wall */}
          <mesh position={[0, animWallH / 2, -d / 2 + wallT / 2]} castShadow receiveShadow>
            <boxGeometry args={[w, animWallH, wallT]} />
            <meshStandardMaterial {...wallMatProps} />
          </mesh>
          {/* Left Partition Wall */}
          <mesh position={[-w / 2 + wallT / 2, animWallH / 2, 0]} castShadow receiveShadow>
            <boxGeometry args={[wallT, animWallH, d]} />
            <meshStandardMaterial {...wallMatProps} />
          </mesh>
          {/* Right Partition Wall */}
          <mesh position={[w / 2 - wallT / 2, animWallH / 2, 0]} castShadow receiveShadow>
            <boxGeometry args={[wallT, animWallH, d]} />
            <meshStandardMaterial {...wallMatProps} />
          </mesh>
          {/* Front Partition Wall with 1.1m Doorway Gap */}
          {w > 2.4 && (
            <>
              <mesh
                position={[-(w / 4 + 0.28), animWallH / 2, d / 2 - wallT / 2]}
                castShadow
                receiveShadow
              >
                <boxGeometry args={[Math.max(0.2, w / 2 - 0.55), animWallH, wallT]} />
                <meshStandardMaterial {...wallMatProps} />
              </mesh>
              <mesh
                position={[w / 4 + 0.28, animWallH / 2, d / 2 - wallT / 2]}
                castShadow
                receiveShadow
              >
                <boxGeometry args={[Math.max(0.2, w / 2 - 0.55), animWallH, wallT]} />
                <meshStandardMaterial {...wallMatProps} />
              </mesh>
            </>
          )}
        </group>
      )}

      {/* Minimal Architectural Furniture Props (visible when floor is focused & animated in) */}
      {isFloorFocused && revealProgress > 0.55 && !isWireframe && (
        <group scale={[revealProgress, revealProgress, revealProgress]}>
          {room.type === 'bedroom' && (
            <group position={[0, 0.3, -d * 0.12]}>
              <mesh castShadow>
                <boxGeometry args={[Math.min(1.8, w * 0.45), 0.42, Math.min(2.1, d * 0.5)]} />
                <meshStandardMaterial color="#f1f5f9" roughness={0.9} />
              </mesh>
              <mesh position={[0, 0.24, -Math.min(0.7, d * 0.16)]} castShadow>
                <boxGeometry args={[Math.min(1.5, w * 0.38), 0.16, 0.42]} />
                <meshStandardMaterial color={accentColor} roughness={0.8} />
              </mesh>
            </group>
          )}

          {room.type === 'living' && (
            <group position={[0, 0.25, 0]}>
              <mesh position={[0, 0.15, -d * 0.18]} castShadow>
                <boxGeometry args={[Math.min(2.4, w * 0.5), 0.55, 0.85]} />
                <meshStandardMaterial color="#475569" roughness={0.85} />
              </mesh>
              <mesh position={[0, 0.05, d * 0.12]} castShadow>
                <boxGeometry args={[Math.min(1.4, w * 0.32), 0.32, 0.7]} />
                <meshStandardMaterial color="#92400e" roughness={0.7} />
              </mesh>
            </group>
          )}

          {room.type === 'kitchen' && (
            <group position={[0, 0.45, -d * 0.22]}>
              <mesh castShadow>
                <boxGeometry args={[Math.min(2.6, w * 0.55), 0.85, 0.7]} />
                <meshStandardMaterial color="#e2e8f0" roughness={0.4} metalness={0.2} />
              </mesh>
              <mesh position={[0, -0.05, d * 0.38]} castShadow>
                <boxGeometry args={[Math.min(1.8, w * 0.42), 0.78, 0.85]} />
                <meshStandardMaterial color="#94a3b8" roughness={0.5} />
              </mesh>
            </group>
          )}

          {room.type === 'office' && (
            <mesh position={[0, 0.38, -d * 0.12]} castShadow>
              <boxGeometry args={[Math.min(1.8, w * 0.48), 0.74, 0.8]} />
              <meshStandardMaterial color="#78350f" roughness={0.65} />
            </mesh>
          )}

          {room.type === 'bathroom' && (
            <mesh position={[0, 0.28, -d * 0.18]} castShadow>
              <boxGeometry args={[Math.min(1.5, w * 0.55), 0.5, 0.75]} />
              <meshStandardMaterial color="#f8fafc" roughness={0.2} metalness={0.1} />
            </mesh>
          )}
        </group>
      )}

      {/* Floating 3D Architectural Room Tag when floor is focused */}
      {isFloorFocused && revealProgress > 0.65 && (
        <Html
          position={[0, animWallH + 0.35, 0]}
          center
          distanceFactor={24}
          style={{ pointerEvents: 'none' }}
        >
          <div
            className={`px-2 py-0.5 rounded text-[10px] font-mono whitespace-nowrap border shadow-md backdrop-blur ${
              isSelected
                ? 'bg-amber-500/95 text-slate-950 border-amber-300 font-bold'
                : 'bg-slate-900/85 text-slate-100 border-sky-400/40'
            }`}
          >
            {room.name} · {(room.width * room.depth).toFixed(0)}m²
          </div>
        </Html>
      )}
    </group>
  );
};
