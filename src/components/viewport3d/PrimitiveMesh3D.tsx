import React, { useMemo } from 'react';
import * as THREE from 'three';
import { Edges } from '@react-three/drei';
import {
  BlueprintElement,
  MATERIAL_META,
  PHASE_META,
  RenderMode3D,
} from '../../types/blueprint';
import { getMaterialTextures } from '../../utils/textures';

interface PrimitiveMesh3DProps {
  element: BlueprintElement;
  timelineProgress: number;
  staggerIndex: number;
  phaseTotal: number;
  renderMode: RenderMode3D;
  explodedAmount: number;
  activeFloor: number | null;
  floorAnimProgress: number;
  isSelected: boolean;
  clippingPlanes: THREE.Plane[];
  onSelect: (id: string) => void;
}

/** Realistic staggered sequential construction timing with subtle gravity settle */
function getStaggeredProgress(
  phase: number,
  globalProgress: number,
  staggerIndex: number,
  phaseTotal: number
): number {
  const phaseStart = (phase - 1) / 6;
  const phaseDur = 1 / 6;
  const count = Math.max(1, phaseTotal);
  const localStart = phaseStart + (staggerIndex / count) * phaseDur * 0.58;
  const localEnd = Math.min(phaseStart + phaseDur, localStart + phaseDur * 0.42);
  if (globalProgress <= localStart) return 0;
  if (globalProgress >= localEnd) return 1;
  const t = (globalProgress - localStart) / Math.max(0.001, localEnd - localStart);
  // Smooth ease-out-quart for heavy physical mass
  return 1 - Math.pow(1 - t, 4);
}

export const PrimitiveMesh3D: React.FC<PrimitiveMesh3DProps> = ({
  element,
  timelineProgress,
  staggerIndex,
  phaseTotal,
  renderMode,
  explodedAmount,
  activeFloor,
  floorAnimProgress,
  isSelected,
  clippingPlanes,
  onSelect,
}) => {
  const progress = getStaggeredProgress(
    element.phase,
    timelineProgress,
    staggerIndex,
    phaseTotal
  );

  const matInfo = MATERIAL_META[element.material];
  const textures = useMemo(() => getMaterialTextures(element.material), [element.material]);
  const phaseColor = PHASE_META[element.phase].color;

  const roofGeometry = useMemo(() => {
    if (element.type !== 'roof') return null;
    const [w, h, d] = element.size;
    const shape = new THREE.Shape();
    shape.moveTo(-d / 2, 0);
    shape.lineTo(0, h);
    shape.lineTo(d / 2, 0);
    shape.closePath();

    const geo = new THREE.ExtrudeGeometry(shape, { depth: w, bevelEnabled: false });
    geo.translate(0, 0, -w / 2);
    geo.rotateY(Math.PI / 2);
    return geo;
  }, [element.type, element.size]);

  const archGeometry = useMemo(() => {
    if (element.type !== 'arch') return null;
    const [w, h, d] = element.size;
    const outerR = w / 2;
    const thickness = Math.min(w * 0.16, h * 0.25, 0.9);
    const innerR = Math.max(0.2, outerR - thickness);
    const shape = new THREE.Shape();
    shape.absarc(0, 0, outerR, 0, Math.PI, false);
    shape.lineTo(-innerR, 0);
    shape.absarc(0, 0, innerR, Math.PI, 0, true);
    shape.closePath();

    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: d,
      bevelEnabled: false,
      curveSegments: 24,
    });
    geo.translate(0, 0, -d / 2);
    const scaleY = outerR > 0 ? h / outerR : 1;
    geo.scale(1, scaleY, 1);
    return geo;
  }, [element.type, element.size]);

  const rampGeometry = useMemo(() => {
    if (element.type !== 'ramp') return null;
    const [w, h, d] = element.size;
    const shape = new THREE.Shape();
    shape.moveTo(-d / 2, 0);
    shape.lineTo(d / 2, 0);
    shape.lineTo(d / 2, h);
    shape.closePath();

    const geo = new THREE.ExtrudeGeometry(shape, { depth: w, bevelEnabled: false });
    geo.translate(0, 0, -w / 2);
    geo.rotateY(Math.PI / 2);
    return geo;
  }, [element.type, element.size]);

  const cableTransform = useMemo(() => {
    if (element.type !== 'cable' || !element.endPosition) return null;
    const start = new THREE.Vector3(...element.position);
    const end = new THREE.Vector3(...element.endPosition);
    const currentEnd = start.clone().lerp(end, Math.max(0.01, progress));
    const dir = currentEnd.clone().sub(start);
    const length = Math.max(0.01, dir.length());
    const mid = start.clone().add(currentEnd).multiplyScalar(0.5);
    const quat = new THREE.Quaternion().setFromUnitVectors(
      new THREE.Vector3(0, 1, 0),
      dir.clone().normalize()
    );
    return { mid, quat, length };
  }, [element.type, element.position, element.endPosition, progress]);

  if (progress <= 0.005) return null;

  // Floor cutaway logic
  const elFloor = element.floor ?? 1;
  const isAboveActiveFloor = activeFloor !== null && elFloor > activeFloor;
  const isOnActiveFloor = activeFloor !== null && elFloor === activeFloor;

  if (isAboveActiveFloor && floorAnimProgress > 0.72) return null;
  const cutawayLiftY = isAboveActiveFloor ? floorAnimProgress * 12 : 0;
  const cutawayOpacity = isAboveActiveFloor ? Math.max(0, 1 - floorAnimProgress * 1.4) : 1;

  const floorWallCutFactor =
    isOnActiveFloor && element.type === 'wall' ? 1 - 0.34 * floorAnimProgress : 1;

  const isBuildingNow = progress > 0.04 && progress < 0.94;
  const explodeY = (element.phase - 1) * explodedAmount * 3.0;
  const [x, y, z] = element.position;
  const [w, h, d] = element.size;
  const rot = element.rotation ?? [0, 0, 0];

  const isXray = renderMode === 'xray';
  const isWireframe = renderMode === 'wireframe';
  const isGlass = element.material === 'glass' && !isXray && !isWireframe;

  const renderMaterial = (doubleSided = false) => {
    if (isXray) {
      return (
        <meshStandardMaterial
          color={isSelected ? '#facc15' : '#38bdf8'}
          transparent
          opacity={0.22 * progress * cutawayOpacity}
          roughness={0.2}
          metalness={0.1}
          depthWrite={false}
          side={doubleSided ? THREE.DoubleSide : THREE.FrontSide}
          clippingPlanes={clippingPlanes}
        />
      );
    }

    if (isGlass) {
      return (
        <meshPhysicalMaterial
          color={isSelected ? '#f59e0b' : '#93c5fd'}
          map={textures.map}
          roughness={0.08}
          metalness={0.15}
          clearcoat={1}
          clearcoatRoughness={0.05}
          reflectivity={0.9}
          transparent
          opacity={0.48 * cutawayOpacity * (0.3 + 0.7 * progress)}
          side={doubleSided ? THREE.DoubleSide : THREE.FrontSide}
          clippingPlanes={clippingPlanes}
        />
      );
    }

    return (
      <meshStandardMaterial
        color={isSelected ? '#fbbf24' : '#ffffff'}
        map={textures.map}
        bumpMap={textures.bumpMap}
        bumpScale={element.material === 'brick' || element.material === 'stone' ? 0.14 : 0.06}
        roughness={matInfo.roughness}
        metalness={matInfo.metalness}
        transparent={isWireframe || cutawayOpacity < 0.99}
        opacity={cutawayOpacity}
        wireframe={isWireframe}
        side={doubleSided ? THREE.DoubleSide : THREE.FrontSide}
        clippingPlanes={clippingPlanes}
      />
    );
  };

  const edgeColor = isSelected
    ? '#fde047'
    : isXray
      ? '#7dd3fc'
      : phaseColor;
  const showEdges = isSelected || isXray;

  // Cable rendering
  if (element.type === 'cable' && cableTransform) {
    const r = Math.max(0.04, w);
    return (
      <mesh
        position={[
          cableTransform.mid.x,
          cableTransform.mid.y + explodeY + cutawayLiftY,
          cableTransform.mid.z,
        ]}
        quaternion={cableTransform.quat}
        castShadow
        onClick={(e) => {
          e.stopPropagation();
          onSelect(element.id);
        }}
      >
        <cylinderGeometry args={[r, r, cableTransform.length, 8]} />
        {renderMaterial()}
      </mesh>
    );
  }

  // Realistic physics:
  // - Beams, Roofs, Domes, Cones are HOISTED into place by crane from above (full rigid body descending!)
  // - Slabs, Columns, Walls, Cylinders are POURED / BUILT upward course-by-course
  const isHoistDrop =
    element.type === 'roof' ||
    element.type === 'dome' ||
    element.type === 'cone' ||
    element.type === 'beam';

  // Rigid crane hoist drop: element keeps full solid shape and descends cleanly onto supports!
  const dropOffset = isHoistDrop ? Math.pow(1 - progress, 2) * 8.5 : 0;
  const scaleY = (isHoistDrop ? 1 : Math.max(0.02, progress)) * floorWallCutFactor;
  const animHeight = h * scaleY;

  const centerY =
    element.type === 'roof' ||
    element.type === 'arch' ||
    element.type === 'ramp' ||
    element.type === 'dome'
      ? y + explodeY + dropOffset + cutawayLiftY
      : y + animHeight / 2 + explodeY + dropOffset + cutawayLiftY;

  return (
    <group
      position={[x, centerY, z]}
      rotation={rot}
      onClick={(e) => {
        e.stopPropagation();
        onSelect(element.id);
      }}
    >
      {/* Box-like primitives: slab, wall, column, beam */}
      {(element.type === 'slab' ||
        element.type === 'wall' ||
        element.type === 'column' ||
        element.type === 'beam') && (
        <mesh scale={[1, scaleY, 1]} castShadow receiveShadow>
          <boxGeometry args={[w, h, d]} />
          {renderMaterial()}
          {showEdges && <Edges threshold={15} color={edgeColor} />}
        </mesh>
      )}

      {/* REALISTIC FORMWORK COLLAR & EXPOSED REBAR while concrete/brick columns & walls are being poured */}
      {isBuildingNow &&
        !isXray &&
        !isWireframe &&
        (element.type === 'column' || element.type === 'wall') && (
          <group position={[0, animHeight / 2, 0]}>
            {/* Timber/Steel Formwork Collar at the active pour line */}
            <mesh position={[0, -0.08, 0]}>
              <boxGeometry args={[w + 0.14, 0.22, d + 0.14]} />
              <meshStandardMaterial color="#b45309" roughness={0.8} metalness={0.15} />
            </mesh>
            {/* Vertical Exposed Steel Rebar Rods protruding above pour edge */}
            {[-0.35, 0, 0.35].map((frac, ri) => (
              <mesh
                key={ri}
                position={[w >= d ? frac * w : 0, 0.45, d > w ? frac * d : 0]}
              >
                <cylinderGeometry args={[0.025, 0.025, 0.9, 6]} />
                <meshStandardMaterial color="#475569" metalness={0.85} roughness={0.35} />
              </mesh>
            ))}
          </group>
        )}

      {/* TEMPORARY CRANE LIFTING SLINGS while beams/roofs are descending into place */}
      {isBuildingNow && isHoistDrop && !isXray && (
        <group>
          <mesh position={[-w * 0.25, h * 0.5 + 3.5, 0]}>
            <cylinderGeometry args={[0.025, 0.025, 7, 6]} />
            <meshStandardMaterial color="#e2e8f0" metalness={0.9} roughness={0.2} />
          </mesh>
          <mesh position={[w * 0.25, h * 0.5 + 3.5, 0]}>
            <cylinderGeometry args={[0.025, 0.025, 7, 6]} />
            <meshStandardMaterial color="#e2e8f0" metalness={0.9} roughness={0.2} />
          </mesh>
        </group>
      )}

      {/* Architectural Door & Window Recessed Frames */}
      {element.type === 'wall' &&
        progress > 0.72 &&
        !isOnActiveFloor &&
        element.openings?.map((op, idx) => {
          const isHoriz = w >= d;
          if (!isHoriz) return null;
          const localY = -h / 2 + op.sillHeight + op.height / 2;
          return (
            <group key={idx} position={[op.offset, localY, 0]}>
              {/* Dark Aluminum / Timber Outer Frame */}
              <mesh>
                <boxGeometry args={[op.width + 0.14, op.height + 0.14, d + 0.08]} />
                <meshStandardMaterial
                  color="#1e293b"
                  roughness={0.4}
                  metalness={0.6}
                  clippingPlanes={clippingPlanes}
                />
              </mesh>
              {/* Glass Pane or Door Leaf */}
              <mesh>
                <boxGeometry args={[op.width - 0.06, op.height - 0.06, d + 0.11]} />
                {op.type === 'window' ? (
                  <meshPhysicalMaterial
                    color="#7dd3fc"
                    roughness={0.05}
                    metalness={0.2}
                    clearcoat={1}
                    transparent
                    opacity={0.55 * cutawayOpacity}
                    clippingPlanes={clippingPlanes}
                  />
                ) : (
                  <meshStandardMaterial
                    color="#451a03"
                    roughness={0.65}
                    metalness={0.1}
                    clippingPlanes={clippingPlanes}
                  />
                )}
              </mesh>
            </group>
          );
        })}

      {element.type === 'cylinder' && (
        <mesh scale={[1, scaleY, 1]} castShadow receiveShadow>
          <cylinderGeometry args={[w / 2, w / 2, h, 36]} />
          {renderMaterial()}
          {showEdges && <Edges threshold={25} color={edgeColor} />}
        </mesh>
      )}

      {element.type === 'cone' && (
        <mesh castShadow receiveShadow>
          <coneGeometry args={[w / 2, h, 36]} />
          {renderMaterial()}
          {showEdges && <Edges threshold={25} color={edgeColor} />}
        </mesh>
      )}

      {element.type === 'dome' && (
        <mesh scale={[w / 2, h, d / 2]} castShadow receiveShadow>
          <sphereGeometry args={[1, 36, 18, 0, Math.PI * 2, 0, Math.PI / 2]} />
          {renderMaterial(true)}
          {showEdges && <Edges threshold={20} color={edgeColor} />}
        </mesh>
      )}

      {element.type === 'roof' && roofGeometry && (
        <mesh geometry={roofGeometry} castShadow receiveShadow>
          {renderMaterial()}
          {showEdges && <Edges threshold={15} color={edgeColor} />}
        </mesh>
      )}

      {element.type === 'arch' && archGeometry && (
        <mesh geometry={archGeometry} scale={[1, scaleY, 1]} castShadow receiveShadow>
          {renderMaterial()}
          {showEdges && <Edges threshold={20} color={edgeColor} />}
        </mesh>
      )}

      {element.type === 'ramp' && rampGeometry && (
        <mesh geometry={rampGeometry} scale={[1, scaleY, 1]} castShadow receiveShadow>
          {renderMaterial()}
          {showEdges && <Edges threshold={15} color={edgeColor} />}
        </mesh>
      )}
    </group>
  );
};
