import React, { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';

interface ConstructionCrane3DProps {
  siteWidth: number;
  siteDepth: number;
  maxHeight: number;
  timelineProgress: number;
  visible: boolean;
}

/**
 * Realistic construction site environment during active build:
 * - Animated yellow-steel Tower Crane with slewing jib, moving trolley, and hoist hook
 * - Temporary tubular steel perimeter scaffolding rising with active construction height
 * - Subtle animated welding spark / concrete dust particles at the active work zone
 */
export const ConstructionCrane3D: React.FC<ConstructionCrane3DProps> = ({
  siteWidth,
  siteDepth,
  maxHeight,
  timelineProgress,
  visible,
}) => {
  const jibGroupRef = useRef<THREE.Group>(null);
  const trolleyRef = useRef<THREE.Group>(null);
  const cableRef = useRef<THREE.Mesh>(null);
  const sparksRef = useRef<THREE.Points>(null);

  const siteRadius = Math.max(8, Math.hypot(siteWidth / 2, siteDepth / 2));
  const mastHeight = Math.max(15, maxHeight + 7);
  const jibLength = Math.max(16, siteRadius + 9);
  const craneX = -(siteWidth / 2 + 5.5);
  const craneZ = -(siteDepth / 2 + 3.5);

  // Precompute subtle construction spark / dust particle positions
  const sparkPositions = useMemo(() => {
    const count = 48;
    const arr = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      arr[i * 3] = (Math.random() - 0.5) * Math.max(6, siteWidth * 0.9);
      arr[i * 3 + 1] = Math.random() * 1.4;
      arr[i * 3 + 2] = (Math.random() - 0.5) * Math.max(6, siteDepth * 0.9);
    }
    return arr;
  }, [siteWidth, siteDepth]);

  useFrame((state) => {
    if (!visible) return;
    const t = state.clock.getElapsedTime();
    const targetAngle = -0.3 + Math.sin(timelineProgress * Math.PI * 3.0 + t * 0.3) * 0.5;
    if (jibGroupRef.current) {
      jibGroupRef.current.rotation.y = THREE.MathUtils.lerp(
        jibGroupRef.current.rotation.y,
        targetAngle,
        0.07
      );
    }
    const trolleyDist =
      jibLength * (0.32 + 0.48 * (0.5 + 0.5 * Math.sin(timelineProgress * Math.PI * 4.5 + t * 0.45)));
    if (trolleyRef.current) {
      trolleyRef.current.position.x = trolleyDist;
    }
    const activeBuildY = Math.max(1, maxHeight * timelineProgress);
    const cableLen = Math.max(2, mastHeight - activeBuildY - 1.5);
    if (cableRef.current) {
      cableRef.current.scale.y = cableLen;
      cableRef.current.position.y = -cableLen / 2;
    }
    if (sparksRef.current) {
      sparksRef.current.position.y = activeBuildY;
      sparksRef.current.rotation.y = t * 0.4;
    }
  });

  if (!visible || timelineProgress <= 0.005 || timelineProgress >= 0.995) return null;

  const scaffoldH = Math.min(maxHeight * 0.85, Math.max(1.5, maxHeight * timelineProgress));
  const showScaffolding = timelineProgress > 0.16 && timelineProgress < 0.88;
  const scafX = siteWidth / 2 + 1.1;
  const scafZ = siteDepth / 2 + 1.1;

  return (
    <group>
      {/* Tower Crane */}
      <group position={[craneX, 0, craneZ]}>
        {/* Heavy Concrete Ballast Base */}
        <mesh position={[0, 0.45, 0]} castShadow receiveShadow>
          <boxGeometry args={[3.4, 0.9, 3.4]} />
          <meshStandardMaterial color="#475569" roughness={0.9} />
        </mesh>

        {/* Vertical Lattice Steel Mast */}
        <mesh position={[0, mastHeight / 2, 0]} castShadow>
          <boxGeometry args={[1.1, mastHeight, 1.1]} />
          <meshStandardMaterial color="#eab308" roughness={0.45} metalness={0.55} wireframe />
        </mesh>
        <mesh position={[0, mastHeight / 2, 0]}>
          <boxGeometry args={[0.32, mastHeight, 0.32]} />
          <meshStandardMaterial color="#ca8a04" roughness={0.5} metalness={0.6} />
        </mesh>

        {/* Operator Cabin */}
        <mesh position={[0.95, mastHeight - 1.2, 0]} castShadow>
          <boxGeometry args={[1.4, 1.8, 1.4]} />
          <meshStandardMaterial color="#f8fafc" roughness={0.3} metalness={0.2} />
        </mesh>

        {/* Rotating Jib Assembly */}
        <group ref={jibGroupRef} position={[0, mastHeight, 0]}>
          <mesh position={[jibLength / 2 - 2, 0.4, 0]} castShadow>
            <boxGeometry args={[jibLength, 0.78, 0.78]} />
            <meshStandardMaterial color="#facc15" roughness={0.4} metalness={0.55} />
          </mesh>
          <mesh position={[-4.2, 0.4, 0]} castShadow>
            <boxGeometry args={[6.4, 0.65, 0.75]} />
            <meshStandardMaterial color="#eab308" roughness={0.45} metalness={0.55} />
          </mesh>
          <mesh position={[-6.4, 0.5, 0]} castShadow>
            <boxGeometry args={[2.2, 1.4, 1.5]} />
            <meshStandardMaterial color="#94a3b8" roughness={0.9} />
          </mesh>
          <mesh position={[0, 2.2, 0]}>
            <coneGeometry args={[0.7, 3.4, 4]} />
            <meshStandardMaterial color="#facc15" roughness={0.4} metalness={0.6} />
          </mesh>

          <group ref={trolleyRef} position={[jibLength * 0.5, 0, 0]}>
            <mesh position={[0, -0.1, 0]}>
              <boxGeometry args={[1.1, 0.4, 0.9]} />
              <meshStandardMaterial color="#dc2626" roughness={0.4} metalness={0.6} />
            </mesh>
            <mesh ref={cableRef} position={[0, -3, 0]}>
              <cylinderGeometry args={[0.04, 0.04, 1, 6]} />
              <meshStandardMaterial color="#cbd5e1" metalness={0.85} roughness={0.2} />
            </mesh>
          </group>
        </group>
      </group>

      {/* Perimeter Tubular Steel Scaffolding during active structural & wall phases */}
      {showScaffolding && (
        <group>
          {[
            [-scafX, -scafZ],
            [scafX, -scafZ],
            [-scafX, scafZ],
            [scafX, scafZ],
          ].map(([px, pz], idx) => (
            <mesh key={idx} position={[px, scaffoldH / 2, pz]}>
              <cylinderGeometry args={[0.06, 0.06, scaffoldH, 8]} />
              <meshStandardMaterial color="#94a3b8" metalness={0.8} roughness={0.35} />
            </mesh>
          ))}
          {/* Horizontal Scaffolding Guard Rails & Planks */}
          {[0.35, 0.7, 1.0].map((frac, ri) => {
            const ry = scaffoldH * frac;
            return (
              <group key={ri} position={[0, ry, 0]}>
                <mesh position={[0, 0, scafZ]}>
                  <boxGeometry args={[scafX * 2, 0.08, 0.45]} />
                  <meshStandardMaterial color="#a16207" roughness={0.85} />
                </mesh>
                <mesh position={[0, 0, -scafZ]}>
                  <boxGeometry args={[scafX * 2, 0.08, 0.45]} />
                  <meshStandardMaterial color="#a16207" roughness={0.85} />
                </mesh>
              </group>
            );
          })}
        </group>
      )}

      {/* Active Construction Dust / Welding Spark Particles */}
      <points ref={sparksRef} position={[0, 1, 0]}>
        <bufferGeometry>
          <bufferAttribute
            attach="attributes-position"
            count={sparkPositions.length / 3}
            array={sparkPositions}
            itemSize={3}
          />
        </bufferGeometry>
        <pointsMaterial
          color="#fbbf24"
          size={0.18}
          transparent
          opacity={0.75}
          sizeAttenuation
          depthWrite={false}
        />
      </points>
    </group>
  );
};
