import { useRef, useMemo } from 'react';
import { useFrame, ThreeEvent } from '@react-three/fiber';
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { getVehicleTextures } from './vehicleTextures';

interface PartProps {
  partKey: string;
  activePart: string | null;
  onHover: (key: string | null) => void;
  onSelect: (key: string) => void;
}

const ACCENT_HIGHLIGHT = new THREE.Color('#F49B5A');
const BLACK = new THREE.Color('#000000');

// Precision Satin Gunmetal-Charcoal Palette (matched directly to all 3 studio renders)
const PAINT_BODY = '#474E58';
const PAINT_PANEL = '#3B424B';
const PAINT_DARK = '#2B3038';
const PAINT_VALLEY = '#22262E';
const TRIM_MATTE = '#1E232A';
const CHROME = '#DAE0E8';
const ALLOY_GUNMETAL = '#4D5561';
const RUBBER = '#171A20';
const ORANGE_ACCENT = '#DE6B2E';
const ORANGE_GLOW = '#F59348';
const GLASS_TINT = '#7D9AB5';
const SEAT_BROWN = '#6D4D38';
const DASH_DARK = '#262B32';

function useHighlightEmissive(partKey: string, activePart: string | null) {
  const isActive = activePart === partKey;
  return {
    emissive: isActive ? ACCENT_HIGHLIGHT : BLACK,
    emissiveIntensity: isActive ? 0.45 : 0,
  };
}

function makeInteraction(props: PartProps) {
  return {
    onPointerOver: (e: ThreeEvent<PointerEvent>) => {
      e.stopPropagation();
      document.body.style.cursor = 'pointer';
      props.onHover(props.partKey);
    },
    onPointerOut: (e: ThreeEvent<PointerEvent>) => {
      e.stopPropagation();
      document.body.style.cursor = 'auto';
      props.onHover(null);
    },
    onClick: (e: ThreeEvent<MouseEvent>) => {
      e.stopPropagation();
      props.onSelect(props.partKey);
    },
  };
}

function RBox({
  args,
  radius = 0.04,
  smoothness = 3,
  position,
  rotation,
  castShadow,
  receiveShadow,
  children,
}: {
  args: [number, number, number];
  radius?: number;
  smoothness?: number;
  position?: [number, number, number];
  rotation?: [number, number, number];
  castShadow?: boolean;
  receiveShadow?: boolean;
  children: React.ReactNode;
}) {
  const geo = useMemo(
    () => new RoundedBoxGeometry(args[0], args[1], args[2], smoothness, radius),
    [args[0], args[1], args[2], smoothness, radius]
  );
  return (
    <mesh
      geometry={geo}
      position={position}
      rotation={rotation}
      castShadow={castShadow}
      receiveShadow={receiveShadow}
    >
      {children}
    </mesh>
  );
}

/** Curved half-arch fender flare wrapping snugly around commercial wheel */
function FenderArch({
  position,
  radius = 0.56,
  tubeRadius = 0.055,
  scaleZ = 1.15,
}: {
  position: [number, number, number];
  radius?: number;
  tubeRadius?: number;
  scaleZ?: number;
}) {
  const geo = useMemo(() => {
    const shape = new THREE.Shape();
    const inner = radius - tubeRadius * 0.45;
    const outer = radius + tubeRadius;
    shape.absarc(0, 0, outer, 0.06, Math.PI - 0.06, false);
    shape.absarc(0, 0, inner, Math.PI - 0.06, 0.06, true);
    shape.closePath();
    const g = new THREE.ExtrudeGeometry(shape, {
      depth: 0.14 * scaleZ,
      bevelEnabled: true,
      bevelSegments: 2,
      steps: 1,
      bevelSize: 0.02,
      bevelThickness: 0.02,
    });
    g.center();
    return g;
  }, [radius, tubeRadius, scaleZ]);

  return (
    <mesh geometry={geo} position={[position[0], position[1] + radius * 0.46, position[2]]} castShadow>
      <meshPhysicalMaterial
        color={PAINT_DARK}
        metalness={0.46}
        roughness={0.34}
        clearcoat={0.68}
        clearcoatRoughness={0.26}
      />
    </mesh>
  );
}

/** Realistic commercial wheel: rounded Lathe sidewall, deep chevron tread bump, recessed alloy rim or 10-stud copper-lug heavy steel hub */
function CommercialWheel({
  position,
  radius = 0.45,
  width = 0.3,
  dual = false,
  heavyStuds = false,
  lowDetail = false,
  partKey,
  activePart,
  onHover,
  onSelect,
}: {
  position: [number, number, number];
  radius?: number;
  width?: number;
  dual?: boolean;
  heavyStuds?: boolean;
  lowDetail?: boolean;
  partKey: string;
  activePart: string | null;
  onHover: (k: string | null) => void;
  onSelect: (k: string) => void;
}) {
  const tex = useMemo(() => getVehicleTextures(), []);
  const wheelRef = useRef<THREE.Group>(null);
  const hl = useHighlightEmissive(partKey, activePart);
  const inter = makeInteraction({ partKey, activePart, onHover, onSelect });
  const seg = lowDetail ? 22 : 36;
  const offsets = dual ? [-width * 0.56, width * 0.56] : [0];
  const sideSign = position[2] >= 0 ? 1 : -1;

  const sidewallGeo = useMemo(() => {
    const hw = width * 0.49;
    const inner = radius * 0.55;
    const pts = [
      new THREE.Vector2(inner, -hw * 0.88),
      new THREE.Vector2(radius * 0.72, -hw),
      new THREE.Vector2(radius * 0.91, -hw * 0.97),
      new THREE.Vector2(radius * 0.985, -hw * 0.78),
      new THREE.Vector2(radius, 0),
      new THREE.Vector2(radius * 0.985, hw * 0.78),
      new THREE.Vector2(radius * 0.91, hw * 0.97),
      new THREE.Vector2(radius * 0.72, hw),
      new THREE.Vector2(inner, hw * 0.88),
    ];
    const g = new THREE.LatheGeometry(pts, seg);
    g.rotateX(Math.PI / 2);
    return g;
  }, [radius, width, seg]);

  useFrame((_state, delta) => {
    if (wheelRef.current) {
      wheelRef.current.rotation.z -= Math.min(delta, 0.05) * 0.2;
    }
  });

  const lugCount = heavyStuds ? 10 : 6;

  return (
    <group position={position} {...inter}>
      <group ref={wheelRef}>
        {offsets.map((off, idx) => (
          <group key={idx} position={[0, 0, off * sideSign]}>
            {/* Contoured rubber tyre sidewall */}
            <mesh geometry={sidewallGeo} castShadow={!lowDetail} receiveShadow={!lowDetail}>
              <meshStandardMaterial
                color={RUBBER}
                roughness={0.86}
                metalness={0.08}
                emissive={hl.emissive}
                emissiveIntensity={hl.emissiveIntensity * 0.45}
              />
            </mesh>
            {/* Grooved A/T chevron tread cylinder */}
            <mesh rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[radius * 1.003, radius * 1.003, width * 0.78, seg, 1, true]} />
              <meshStandardMaterial
                map={tex.tyreTreadColor}
                bumpMap={tex.tyreTreadBump}
                bumpScale={0.03}
                roughness={0.88}
                metalness={0.04}
                emissive={hl.emissive}
                emissiveIntensity={hl.emissiveIntensity * 0.3}
              />
            </mesh>
            {/* Machined outer rim flange lip */}
            <mesh position={[0, 0, sideSign * (width * 0.415)]}>
              <torusGeometry args={[radius * 0.555, 0.025, 10, seg]} />
              <meshStandardMaterial color="#8E97A6" metalness={0.84} roughness={0.22} />
            </mesh>
            {/* Deep recessed dark rim barrel */}
            <mesh rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[radius * 0.555, radius * 0.555, width * 0.85, seg]} />
              <meshStandardMaterial color="#1F242C" metalness={0.7} roughness={0.34} />
            </mesh>
            {/* Brake rotor / drum visible inside cavity */}
            <mesh position={[0, 0, sideSign * (width * 0.24)]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[radius * 0.41, radius * 0.41, 0.08, 22]} />
              <meshStandardMaterial color="#505865" metalness={0.8} roughness={0.34} />
            </mesh>

            {heavyStuds ? (
              /* Heavy-duty commercial steel disc hub with ventilation holes ring */
              <mesh position={[0, 0, sideSign * (width * 0.34)]} rotation={[Math.PI / 2, 0, 0]}>
                <cylinderGeometry args={[radius * 0.49, radius * 0.52, 0.14, 24]} />
                <meshPhysicalMaterial
                  color="#39404A"
                  metalness={0.72}
                  roughness={0.32}
                  clearcoat={0.45}
                  emissive={hl.emissive}
                  emissiveIntensity={hl.emissiveIntensity * 0.4}
                />
              </mesh>
            ) : (
              /* Concave 6-spoke gunmetal alloy face (Bolero / Eicher) */
              [0, 1, 2, 3, 4, 5].map((s) => {
                const angle = (s / 6) * Math.PI * 2;
                return (
                  <mesh
                    key={s}
                    position={[
                      Math.cos(angle) * radius * 0.3,
                      Math.sin(angle) * radius * 0.3,
                      sideSign * (width * 0.385),
                    ]}
                    rotation={[0, sideSign * -0.09, angle]}
                  >
                    <boxGeometry args={[radius * 0.46, radius * 0.135, 0.06]} />
                    <meshPhysicalMaterial
                      color={ALLOY_GUNMETAL}
                      metalness={0.76}
                      roughness={0.24}
                      clearcoat={0.55}
                      emissive={hl.emissive}
                      emissiveIntensity={hl.emissiveIntensity * 0.35}
                    />
                  </mesh>
                );
              })
            )}

            {/* Center forged axle hub cap */}
            <mesh position={[0, 0, sideSign * (width * 0.43)]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[radius * 0.175, radius * 0.215, 0.1, 18]} />
              <meshPhysicalMaterial
                color="#363C47"
                metalness={0.8}
                roughness={0.22}
                clearcoat={0.62}
                emissive={hl.emissive}
                emissiveIntensity={hl.emissiveIntensity * 0.65}
              />
            </mesh>

            {/* Lug nuts ring — distinctive warm copper caps on Heavy Lorry! */}
            {!lowDetail &&
              Array.from({ length: lugCount }).map((_, l) => {
                const a = (l / lugCount) * Math.PI * 2 + (heavyStuds ? 0 : 0.52);
                const rLug = heavyStuds ? radius * 0.28 : radius * 0.255;
                return (
                  <mesh
                    key={l}
                    position={[
                      Math.cos(a) * rLug,
                      Math.sin(a) * rLug,
                      sideSign * (width * (heavyStuds ? 0.445 : 0.47)),
                    ]}
                    rotation={[Math.PI / 2, 0, 0]}
                  >
                    <cylinderGeometry args={[heavyStuds ? 0.022 : 0.019, heavyStuds ? 0.022 : 0.019, 0.04, 6]} />
                    <meshStandardMaterial
                      color={heavyStuds ? '#D87D45' : '#CFD6DF'}
                      metalness={0.86}
                      roughness={0.24}
                    />
                  </mesh>
                );
              })}
          </group>
        ))}
      </group>
    </group>
  );
}

/** 1. Mahindra Bolero Pickup / Goods Vehicle — Precision Match to Image 2 */
export function BoleroPickupModel({
  activePart,
  onHover,
  onSelect,
  lowDetail = false,
}: {
  activePart: string | null;
  onHover: (k: string | null) => void;
  onSelect: (k: string) => void;
  lowDetail?: boolean;
}) {
  const tex = useMemo(() => getVehicleTextures(), []);
  const cabinHl = useHighlightEmissive('cabin', activePart);
  const engineHl = useHighlightEmissive('engine', activePart);
  const coolingHl = useHighlightEmissive('cooling', activePart);
  const suspHl = useHighlightEmissive('suspension', activePart);

  // Curved tubular roll-bar hoop hugging cab rear
  const rollBarGeo = useMemo(() => {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.2, 0.8, -0.82),
      new THREE.Vector3(-0.2, 1.94, -0.82),
      new THREE.Vector3(-0.22, 2.13, -0.68),
      new THREE.Vector3(-0.22, 2.16, 0),
      new THREE.Vector3(-0.22, 2.13, 0.68),
      new THREE.Vector3(-0.2, 1.94, 0.82),
      new THREE.Vector3(-0.2, 0.8, 0.82),
    ]);
    return new THREE.TubeGeometry(curve, 30, 0.038, 10, false);
  }, []);

  // Curved cargo bed side top rails
  const bedRailGeos = useMemo(() => {
    return [-0.85, 0.85].map((z) => {
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.3, 1.37, z),
        new THREE.Vector3(-0.3, 1.5, z),
        new THREE.Vector3(-0.42, 1.535, z),
        new THREE.Vector3(-2.05, 1.535, z),
        new THREE.Vector3(-2.16, 1.5, z),
        new THREE.Vector3(-2.16, 1.37, z),
      ]);
      return new THREE.TubeGeometry(curve, 22, 0.026, 8, false);
    });
  }, []);

  return (
    <group position={[0, 0, 0]}>
      {/* Twin steel ladder rails + axles + rear diff + mudflaps */}
      {[-0.48, 0.48].map((z) => (
        <RBox key={`rail-${z}`} args={[4.42, 0.14, 0.11]} radius={0.02} position={[0, 0.56, z]} castShadow>
          <meshStandardMaterial color={TRIM_MATTE} metalness={0.52} roughness={0.5} />
        </RBox>
      ))}
      <RBox args={[0.72, 0.24, 0.34]} radius={0.035} position={[-0.25, 0.52, -0.58]}>
        <meshStandardMaterial color="#30363F" bumpMap={tex.brushedMetalBump} bumpScale={0.005} metalness={0.58} roughness={0.42} />
      </RBox>
      {[1.45, -1.18].map((x) => (
        <mesh key={`ax-${x}`} position={[x, 0.46, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.065, 0.065, 1.66, 12]} />
          <meshStandardMaterial color="#323842" metalness={0.65} roughness={0.38} />
        </mesh>
      ))}
      <mesh position={[-1.18, 0.46, 0]}>
        <sphereGeometry args={[0.145, 14, 12]} />
        <meshStandardMaterial color="#3B424D" metalness={0.65} roughness={0.4} />
      </mesh>
      {/* Front steering tie rod */}
      <mesh position={[1.74, 0.52, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.032, 0.032, 1.42, 8]} />
        <meshStandardMaterial color="#5B6472" metalness={0.8} roughness={0.3} />
      </mesh>
      {/* Rear mudflaps */}
      {[-0.86, 0.86].map((z) => (
        <mesh key={`mf-${z}`} position={[-1.68, 0.44, z]}>
          <boxGeometry args={[0.03, 0.34, 0.32]} />
          <meshStandardMaterial color="#181B20" roughness={0.9} />
        </mesh>
      ))}

      {/* Engine Assembly */}
      <group
        position={[1.48, 0.9, 0]}
        {...makeInteraction({ partKey: 'engine', activePart, onHover, onSelect })}
      >
        <RBox args={[0.88, 0.48, 0.7]} radius={0.04} castShadow>
          <meshStandardMaterial
            color="#5C6470"
            metalness={0.72}
            roughness={0.34}
            emissive={engineHl.emissive}
            emissiveIntensity={engineHl.emissiveIntensity}
          />
        </RBox>
        <RBox args={[0.62, 0.09, 0.46]} radius={0.025} position={[0.04, 0.27, 0]}>
          <meshStandardMaterial color={ORANGE_ACCENT} metalness={0.42} roughness={0.36} />
        </RBox>
      </group>

      {/* Chrome-Framed Trapezoidal 4-Slat Bolero Grille + Honeycomb Mesh */}
      <group
        position={[2.17, 1.03, 0]}
        {...makeInteraction({ partKey: 'cooling', activePart, onHover, onSelect })}
      >
        <RBox args={[0.1, 0.46, 1.0]} radius={0.025} castShadow>
          <meshStandardMaterial
            map={tex.grilleColor}
            bumpMap={tex.grilleBump}
            bumpScale={0.022}
            metalness={0.58}
            roughness={0.44}
            emissive={coolingHl.emissive}
            emissiveIntensity={coolingHl.emissiveIntensity}
          />
        </RBox>
        {/* Polished chrome outer surround */}
        <RBox args={[0.052, 0.05, 1.08]} radius={0.02} position={[0.048, 0.23, 0]}>
          <meshStandardMaterial color={CHROME} metalness={0.94} roughness={0.14} />
        </RBox>
        <RBox args={[0.052, 0.05, 0.98]} radius={0.02} position={[0.048, -0.23, 0]}>
          <meshStandardMaterial color={CHROME} metalness={0.94} roughness={0.14} />
        </RBox>
        {[-0.51, 0.51].map((z) => (
          <RBox
            key={`gs-${z}`}
            args={[0.052, 0.5, 0.048]}
            radius={0.018}
            position={[0.048, 0, z > 0 ? 0.505 : -0.505]}
            rotation={[z > 0 ? -0.1 : 0.1, 0, 0]}
          >
            <meshStandardMaterial color={CHROME} metalness={0.94} roughness={0.14} />
          </RBox>
        ))}
        {/* 3 crisp brushed chrome horizontal slats */}
        {[-0.11, 0.0, 0.11].map((y, idx) => (
          <RBox
            key={`sl-${y}`}
            args={[0.044, 0.036, 0.98 - idx * 0.02]}
            radius={0.012}
            position={[0.058, y, 0]}
          >
            <meshStandardMaterial color="#D0D7E2" metalness={0.9} roughness={0.18} />
          </RBox>
        ))}
        {/* Central dark emblem shield */}
        <RBox args={[0.035, 0.14, 0.16]} radius={0.018} position={[0.068, 0.0, 0]}>
          <meshStandardMaterial color={PAINT_DARK} metalness={0.68} roughness={0.28} />
        </RBox>
      </group>

      {/* Sculpted Beveled Cabin, Tapered Hood, Arch Flares & Interior */}
      <group {...makeInteraction({ partKey: 'cabin', activePart, onHover, onSelect })}>
        {/* Engine bay & front fenders */}
        <RBox args={[1.28, 0.58, 1.68]} radius={0.08} smoothness={4} position={[1.5, 1.04, 0]} castShadow receiveShadow>
          <meshPhysicalMaterial
            color={PAINT_BODY}
            metalness={0.56}
            roughness={0.32}
            roughnessMap={tex.paintRoughness}
            clearcoat={0.86}
            clearcoatRoughness={0.19}
            emissive={cabinHl.emissive}
            emissiveIntensity={cabinHl.emissiveIntensity * 0.3}
          />
        </RBox>
        {/* Sculpted sloped hood with raised power bulge */}
        <RBox args={[1.32, 0.115, 1.62]} radius={0.05} position={[1.48, 1.33, 0]} rotation={[0, 0, -0.045]} castShadow receiveShadow>
          <meshPhysicalMaterial color={PAINT_BODY} metalness={0.58} roughness={0.26} clearcoat={0.9} clearcoatRoughness={0.16} />
        </RBox>
        <RBox args={[1.08, 0.055, 1.0]} radius={0.025} position={[1.43, 1.385, 0]} rotation={[0, 0, -0.045]}>
          <meshPhysicalMaterial color="#515965" metalness={0.58} roughness={0.24} clearcoat={0.9} clearcoatRoughness={0.16} />
        </RBox>

        {/* Curved wheel-well arch flares */}
        {[-0.86, 0.86].map((z) => (
          <group key={`arch-${z}`}>
            <FenderArch position={[1.45, 0.49, z]} radius={0.545} tubeRadius={0.058} />
            <FenderArch position={[-1.18, 0.49, z]} radius={0.54} tubeRadius={0.05} />
          </group>
        ))}

        {/* Rounded cab lower doors */}
        <RBox args={[1.18, 0.64, 1.72]} radius={0.07} smoothness={4} position={[0.42, 1.05, 0]} castShadow receiveShadow>
          <meshPhysicalMaterial
            color={PAINT_BODY}
            metalness={0.56}
            roughness={0.32}
            roughnessMap={tex.paintRoughness}
            clearcoat={0.86}
            clearcoatRoughness={0.19}
            emissive={cabinHl.emissive}
            emissiveIntensity={cabinHl.emissiveIntensity * 0.3}
          />
        </RBox>

        {/* Side trim, door panel seams, hinges, handle, repeater, vent & orange pinstripe */}
        {[-0.865, 0.865].map((z) => (
          <group key={`dt-${z}`}>
            {/* Crisp shoulder character line */}
            <RBox args={[2.12, 0.04, 0.028]} radius={0.012} position={[0.85, 1.19, z]}>
              <meshPhysicalMaterial color="#5B6472" metalness={0.62} roughness={0.24} clearcoat={0.82} />
            </RBox>
            {/* Thin vertical door shut-lines */}
            <mesh position={[-0.08, 1.04, z * 1.005]}>
              <boxGeometry args={[0.014, 0.6, 0.01]} />
              <meshStandardMaterial color="#16191F" />
            </mesh>
            <mesh position={[0.86, 1.04, z * 1.005]}>
              <boxGeometry args={[0.014, 0.6, 0.01]} />
              <meshStandardMaterial color="#16191F" />
            </mesh>
            {/* Warm orange lower body pinstripe */}
            <mesh position={[0.42, 0.79, z]}>
              <boxGeometry args={[1.12, 0.042, 0.022]} />
              <meshStandardMaterial color={ORANGE_ACCENT} emissive={ORANGE_ACCENT} emissiveIntensity={0.2} roughness={0.3} />
            </mesh>
            {/* Flush door handle + twin hinges + fender indicator */}
            <RBox args={[0.145, 0.048, 0.032]} radius={0.01} position={[0.14, 1.14, z * 1.01]}>
              <meshStandardMaterial color={TRIM_MATTE} roughness={0.42} metalness={0.44} />
            </RBox>
            {[0.92, 1.13].map((hy) => (
              <RBox key={hy} args={[0.062, 0.056, 0.036]} radius={0.01} position={[0.81, hy, z * 1.01]}>
                <meshStandardMaterial color="#353C46" metalness={0.58} roughness={0.36} />
              </RBox>
            ))}
            <mesh position={[1.05, 1.19, z * 1.015]}>
              <boxGeometry args={[0.075, 0.034, 0.02]} />
              <meshStandardMaterial color="#E5EAF2" emissive="#F8B17C" emissiveIntensity={0.5} />
            </mesh>
            {/* Heavy-duty boarding step bar */}
            <RBox args={[0.88, 0.048, 0.14]} radius={0.015} position={[0.42, 0.56, z * 0.96]}>
              <meshStandardMaterial color={TRIM_MATTE} metalness={0.56} roughness={0.44} />
            </RBox>
            {/* B-pillar louver air vent */}
            <mesh position={[-0.07, 1.66, z * 0.99]}>
              <boxGeometry args={[0.092, 0.4, 0.024]} />
              <meshStandardMaterial color="#2C323B" bumpMap={tex.ventLouverBump} bumpScale={0.035} roughness={0.62} />
            </mesh>
            {/* Rubber side window gasket frame */}
            <RBox args={[0.88, 0.032, 0.036]} radius={0.008} position={[0.42, 1.4, z * 0.99]}>
              <meshStandardMaterial color="#181C22" roughness={0.75} />
            </RBox>
          </group>
        ))}

        {/* Smooth beveled roof crown */}
        <RBox args={[1.1, 0.115, 1.66]} radius={0.055} smoothness={4} position={[0.36, 2.025, 0]} castShadow receiveShadow>
          <meshPhysicalMaterial color="#4D5560" metalness={0.58} roughness={0.26} clearcoat={0.88} clearcoatRoughness={0.18} />
        </RBox>
        {[-0.4, 0, 0.4].map((z) => (
          <RBox key={`rr-${z}`} args={[0.92, 0.028, 0.08]} radius={0.01} position={[0.36, 2.085, z]}>
            <meshPhysicalMaterial color="#404751" metalness={0.52} roughness={0.3} clearcoat={0.75} />
          </RBox>
        ))}
        {/* Cab back panel + rear window */}
        <RBox args={[0.09, 0.68, 1.68]} radius={0.03} position={[-0.14, 1.68, 0]} castShadow>
          <meshPhysicalMaterial color={PAINT_PANEL} metalness={0.52} roughness={0.32} clearcoat={0.7} />
        </RBox>
        <mesh position={[-0.19, 1.7, 0]}>
          <boxGeometry args={[0.025, 0.34, 0.94]} />
          <meshStandardMaterial color={GLASS_TINT} transparent opacity={0.44} metalness={0.55} roughness={0.1} />
        </mesh>
        {/* Pillars + dark windshield gasket surround */}
        {[-0.81, 0.81].map((z) => (
          <group key={`pil-${z}`}>
            <RBox args={[0.16, 0.68, 0.09]} radius={0.03} position={[-0.06, 1.68, z]}>
              <meshPhysicalMaterial color={PAINT_BODY} metalness={0.56} roughness={0.3} clearcoat={0.8} />
            </RBox>
            <RBox args={[0.095, 0.72, 0.085]} radius={0.03} position={[0.94, 1.68, z]} rotation={[0, 0, 0.25]}>
              <meshPhysicalMaterial color={PAINT_BODY} metalness={0.56} roughness={0.3} clearcoat={0.8} />
            </RBox>
          </group>
        ))}

        {/* Interior: dash, RHD steering wheel, mirror & leather-brown bucket seats */}
        <RBox args={[0.42, 0.24, 1.46]} radius={0.04} position={[0.7, 1.38, 0]}>
          <meshStandardMaterial color={DASH_DARK} roughness={0.78} metalness={0.08} />
        </RBox>
        <mesh position={[0.6, 1.51, 0.38]} rotation={[0, 0, 1.2]}>
          <torusGeometry args={[0.14, 0.022, 10, 18]} />
          <meshStandardMaterial color="#1A1D23" roughness={0.62} />
        </mesh>
        <mesh position={[0.78, 1.88, 0]}>
          <boxGeometry args={[0.06, 0.05, 0.18]} />
          <meshStandardMaterial color="#20242A" roughness={0.5} />
        </mesh>
        {[-0.36, 0.36].map((z) => (
          <group key={`bs-${z}`} position={[0.16, 1.4, z]}>
            <RBox args={[0.17, 0.44, 0.42]} radius={0.045} position={[0, 0.08, 0]} rotation={[0, 0, 0.14]}>
              <meshStandardMaterial color={SEAT_BROWN} roughness={0.84} />
            </RBox>
            <RBox args={[0.12, 0.17, 0.24]} radius={0.035} position={[-0.04, 0.39, 0]}>
              <meshStandardMaterial color={SEAT_BROWN} roughness={0.84} />
            </RBox>
          </group>
        ))}

        {/* Glass windshield + rubber bezel + dual wipers */}
        <mesh position={[0.96, 1.68, 0]} rotation={[0, 0, 0.25]}>
          <boxGeometry args={[0.036, 0.63, 1.54]} />
          <meshPhysicalMaterial color={GLASS_TINT} metalness={0.38} roughness={0.05} clearcoat={1} transparent opacity={0.44} />
        </mesh>
        <mesh position={[1.045, 1.96, 0]} rotation={[0, 0, 0.25]}>
          <boxGeometry args={[0.045, 0.04, 1.58]} />
          <meshStandardMaterial color="#181C22" roughness={0.7} />
        </mesh>
        {[-0.26, 0.3].map((z) => (
          <mesh key={`wp-${z}`} position={[1.055, 1.45, z]} rotation={[0.2, 0.14, 0]}>
            <boxGeometry args={[0.025, 0.022, 0.44]} />
            <meshStandardMaterial color="#181B20" roughness={0.55} />
          </mesh>
        ))}
        {[-0.84, 0.84].map((z) => (
          <mesh key={`sw-${z}`} position={[0.42, 1.68, z]}>
            <boxGeometry args={[0.84, 0.54, 0.024]} />
            <meshPhysicalMaterial color={GLASS_TINT} metalness={0.38} roughness={0.06} clearcoat={1} transparent opacity={0.38} />
          </mesh>
        ))}

        {/* Side wing mirrors */}
        {[-1.0, 1.0].map((z) => (
          <group key={`bm-${z}`}>
            <RBox args={[0.05, 0.04, 0.16]} radius={0.012} position={[0.76, 1.49, z * 0.92]}>
              <meshStandardMaterial color={TRIM_MATTE} roughness={0.55} />
            </RBox>
            <RBox args={[0.11, 0.29, 0.14]} radius={0.03} position={[0.76, 1.6, z]} castShadow>
              <meshStandardMaterial color={TRIM_MATTE} metalness={0.38} roughness={0.42} />
            </RBox>
          </group>
        ))}

        {/* Sculpted off-road front bumper, skid plate, tow D-rings & silver plate */}
        <RBox args={[0.3, 0.28, 1.86]} radius={0.06} position={[2.25, 0.68, 0]} castShadow>
          <meshPhysicalMaterial color="#303640" metalness={0.52} roughness={0.38} clearcoat={0.52} />
        </RBox>
        <RBox args={[0.3, 0.078, 1.16]} radius={0.02} position={[2.17, 0.54, 0]}>
          <meshStandardMaterial color="#242931" metalness={0.6} roughness={0.45} />
        </RBox>
        <RBox args={[0.026, 0.13, 0.56]} radius={0.008} position={[2.405, 0.69, 0]}>
          <meshStandardMaterial color="#CFD6E0" metalness={0.35} roughness={0.44} />
        </RBox>
        {[-0.44, 0.44].map((z) => (
          <mesh key={`dtow-${z}`} position={[2.41, 0.66, z]} rotation={[0, Math.PI / 2, 0]}>
            <torusGeometry args={[0.058, 0.019, 8, 16]} />
            <meshStandardMaterial color="#4D5562" metalness={0.8} roughness={0.3} />
          </mesh>
        ))}
      </group>

      {/* Bent Tubular Roll-Bar Hoop & Bed Side Rails */}
      <mesh geometry={rollBarGeo} castShadow>
        <meshStandardMaterial color="#454D58" metalness={0.72} roughness={0.28} />
      </mesh>
      {bedRailGeos.map((g, i) => (
        <mesh key={`br-${i}`} geometry={g} castShadow>
          <meshStandardMaterial color="#4C5460" metalness={0.72} roughness={0.28} />
        </mesh>
      ))}

      {/* Ribbed Open Cargo Goods Bed + Bottom Latch Hardware */}
      <group position={[-1.2, 0.96, 0]}>
        <RBox args={[2.02, 0.12, 1.76]} radius={0.025} position={[0, -0.2, 0]} castShadow receiveShadow>
          <meshStandardMaterial color={PAINT_DARK} metalness={0.46} roughness={0.46} />
        </RBox>
        {[-0.85, 0.85].map((z) => (
          <group key={`bw-${z}`}>
            <RBox args={[2.02, 0.56, 0.085]} radius={0.02} position={[0, 0.14, z]} castShadow receiveShadow>
              <meshPhysicalMaterial
                color={PAINT_PANEL}
                bumpMap={tex.corrugatedHorizBump}
                bumpScale={0.036}
                metalness={0.52}
                roughness={0.34}
                clearcoat={0.68}
              />
            </RBox>
            {[-0.7, 0, 0.7].map((x) => (
              <RBox key={`bsk-${x}`} args={[0.048, 0.58, 0.032]} radius={0.01} position={[x, 0.14, z > 0 ? z + 0.042 : z - 0.042]}>
                <meshStandardMaterial color="#383E48" metalness={0.58} roughness={0.36} />
              </RBox>
            ))}
            {/* Bottom toggle latch hooks along bed rail */}
            {[-0.82, -0.25, 0.25, 0.82].map((x) => (
              <mesh key={`lt-${x}`} position={[x, -0.15, z > 0 ? z + 0.048 : z - 0.048]}>
                <boxGeometry args={[0.045, 0.085, 0.028]} />
                <meshStandardMaterial color="#21252C" metalness={0.7} roughness={0.38} />
              </mesh>
            ))}
          </group>
        ))}
        <RBox args={[0.085, 0.56, 1.78]} radius={0.02} position={[-1.0, 0.14, 0]} castShadow>
          <meshPhysicalMaterial
            color={PAINT_PANEL}
            bumpMap={tex.corrugatedHorizBump}
            bumpScale={0.036}
            metalness={0.52}
            roughness={0.34}
            clearcoat={0.68}
          />
        </RBox>
        <RBox args={[0.07, 0.62, 1.76]} radius={0.02} position={[0.98, 0.16, 0]}>
          <meshStandardMaterial color={PAINT_DARK} metalness={0.48} roughness={0.38} />
        </RBox>
        <RBox args={[0.14, 0.1, 1.76]} radius={0.025} position={[-1.04, -0.24, 0]}>
          <meshStandardMaterial color={TRIM_MATTE} metalness={0.55} roughness={0.46} />
        </RBox>
      </group>

      {/* Leaf Spring Suspension Packs */}
      <group {...makeInteraction({ partKey: 'suspension', activePart, onHover, onSelect })}>
        {[-1.18, 1.45].map((x) =>
          [0.62, -0.62].map((z) => (
            <RBox key={`${x}-${z}`} args={[0.92, 0.08, 0.1]} radius={0.018} position={[x, 0.48, z]}>
              <meshStandardMaterial
                color="#5B6370"
                metalness={0.74}
                roughness={0.34}
                emissive={suspHl.emissive}
                emissiveIntensity={suspHl.emissiveIntensity}
              />
            </RBox>
          ))
        )}
      </group>

      {/* Crystal Reflector Headlamps, Fog Lights & Tail Lamps */}
      <group {...makeInteraction({ partKey: 'electrical', activePart, onHover, onSelect })}>
        {[-0.66, 0.66].map((z) => (
          <RBox key={`bhl-${z}`} args={[0.095, 0.22, 0.35]} radius={0.022} position={[2.175, 1.03, z]}>
            <meshStandardMaterial
              map={tex.headlampBolero}
              emissiveMap={tex.headlampBolero}
              emissive={activePart === 'electrical' ? '#F49B5A' : '#FFF1D4'}
              emissiveIntensity={activePart === 'electrical' ? 1.8 : 1.05}
              metalness={0.45}
              roughness={0.12}
            />
          </RBox>
        ))}
        {[-0.66, 0.66].map((z) => (
          <mesh key={`bfg-${z}`} position={[2.405, 0.68, z]}>
            <boxGeometry args={[0.03, 0.08, 0.12]} />
            <meshStandardMaterial color="#FFE3B3" emissive="#F8B17C" emissiveIntensity={1.0} />
          </mesh>
        ))}
        {[-0.72, 0.72].map((z) => (
          <RBox key={`btl-${z}`} args={[0.05, 0.19, 0.2]} radius={0.015} position={[-2.23, 0.88, z]}>
            <meshStandardMaterial color="#D6291D" emissive="#D6291D" emissiveIntensity={activePart === 'electrical' ? 2.2 : 1.1} />
          </RBox>
        ))}
      </group>

      <CommercialWheel position={[1.45, 0.465, 0.9]} radius={0.465} width={0.31} lowDetail={lowDetail} partKey="front-wheel" activePart={activePart} onHover={onHover} onSelect={onSelect} />
      <CommercialWheel position={[1.45, 0.465, -0.9]} radius={0.465} width={0.31} lowDetail={lowDetail} partKey="brakes" activePart={activePart} onHover={onHover} onSelect={onSelect} />
      <CommercialWheel position={[-1.18, 0.465, 0.9]} radius={0.465} width={0.31} lowDetail={lowDetail} partKey="suspension" activePart={activePart} onHover={onHover} onSelect={onSelect} />
      <CommercialWheel position={[-1.18, 0.465, -0.9]} radius={0.465} width={0.31} lowDetail={lowDetail} partKey="suspension" activePart={activePart} onHover={onHover} onSelect={onSelect} />
    </group>
  );
}

/** 2. Eicher Commercial Truck — Precision Match to Image 1 (High-Cube Corrugated Box + Sculpted Cab-Over!) */
export function EicherTruckModel({
  activePart,
  onHover,
  onSelect,
  lowDetail = false,
}: {
  activePart: string | null;
  onHover: (k: string | null) => void;
  onSelect: (k: string) => void;
  lowDetail?: boolean;
}) {
  const tex = useMemo(() => getVehicleTextures(), []);
  const cabinHl = useHighlightEmissive('cabin', activePart);
  const engineHl = useHighlightEmissive('engine', activePart);
  const gearboxHl = useHighlightEmissive('gearbox', activePart);
  const filterHl = useHighlightEmissive('filters', activePart);
  const steerHl = useHighlightEmissive('steering', activePart);
  const suspHl = useHighlightEmissive('suspension', activePart);

  // Smooth aerodynamic dome roof wind deflector (matches Image 1!)
  const fairingGeo = useMemo(() => {
    const shape = new THREE.Shape();
    shape.moveTo(-0.62, 0);
    shape.lineTo(0.65, 0);
    shape.quadraticCurveTo(0.45, 0.54, -0.58, 0.68);
    shape.lineTo(-0.62, 0.68);
    shape.closePath();
    const g = new THREE.ExtrudeGeometry(shape, {
      depth: 1.9,
      bevelEnabled: true,
      bevelSegments: 4,
      steps: 1,
      bevelSize: 0.045,
      bevelThickness: 0.045,
    });
    g.center();
    return g;
  }, []);

  // Real 3D vertical corrugation rib positions along both sides of container
  const containerRibs = useMemo(() => {
    const arr: number[] = [];
    for (let x = -1.78; x <= 1.78; x += 0.255) arr.push(Number(x.toFixed(3)));
    return arr;
  }, []);

  return (
    <group position={[0, 0, 0]}>
      {/* Steel Ladder Frame + Triple Side Underrun Guard Bars + Fuel Tank */}
      {[-0.56, 0.56].map((z) => (
        <RBox key={`er-${z}`} args={[5.45, 0.18, 0.12]} radius={0.02} position={[-0.15, 0.68, z]} castShadow>
          <meshStandardMaterial color={TRIM_MATTE} metalness={0.52} roughness={0.48} />
        </RBox>
      ))}
      {[-1.02, 1.02].map((z) => (
        <group key={`eug-${z}`}>
          {[0.72, 0.56].map((y) => (
            <RBox key={y} args={[2.12, 0.06, 0.042]} radius={0.012} position={[0.08, y, z]}>
              <meshStandardMaterial color="#48505C" metalness={0.64} roughness={0.34} />
            </RBox>
          ))}
          {/* Vertical support brackets */}
          {[-0.7, 0.08, 0.86].map((x) => (
            <mesh key={x} position={[x, 0.66, z * 0.96]}>
              <boxGeometry args={[0.05, 0.34, 0.08]} />
              <meshStandardMaterial color="#2C323B" />
            </mesh>
          ))}
        </group>
      ))}
      <RBox args={[1.05, 0.38, 0.44]} radius={0.05} position={[0.25, 0.66, -0.78]}>
        <meshStandardMaterial color="#4B5360" bumpMap={tex.brushedMetalBump} bumpScale={0.008} metalness={0.72} roughness={0.3} />
      </RBox>
      {/* Rear wheel mudguards */}
      {[-0.98, 0.98].map((z) => (
        <FenderArch key={`emg-${z}`} position={[-1.48, 0.54, z]} radius={0.59} tubeRadius={0.045} scaleZ={3.6} />
      ))}

      {/* Sculpted Rounded Cab-Over Cabin (matches Image 1 clean fascia!) */}
      <group {...makeInteraction({ partKey: 'cabin', activePart, onHover, onSelect })}>
        {/* Lower solid cab */}
        <RBox args={[1.64, 0.96, 2.04]} radius={0.085} smoothness={4} position={[1.95, 1.24, 0]} castShadow receiveShadow>
          <meshPhysicalMaterial
            color={PAINT_BODY}
            metalness={0.56}
            roughness={0.3}
            roughnessMap={tex.paintRoughness}
            clearcoat={0.86}
            clearcoatRoughness={0.18}
            emissive={cabinHl.emissive}
            emissiveIntensity={cabinHl.emissiveIntensity * 0.3}
          />
        </RBox>
        {/* Cab roof */}
        <RBox args={[1.6, 0.16, 2.0]} radius={0.065} position={[1.92, 2.58, 0]} castShadow>
          <meshPhysicalMaterial color="#4E5662" metalness={0.56} roughness={0.26} clearcoat={0.88} />
        </RBox>
        {/* Rear solid wall */}
        <RBox args={[0.12, 0.9, 2.02]} radius={0.04} position={[1.18, 2.1, 0]} castShadow>
          <meshPhysicalMaterial color={PAINT_PANEL} metalness={0.52} roughness={0.32} clearcoat={0.74} />
        </RBox>
        {/* Front curved arch fenders */}
        {[-0.96, 0.96].map((z) => (
          <group key={`ep-${z}`}>
            <FenderArch position={[1.92, 0.54, z]} radius={0.57} tubeRadius={0.048} scaleZ={1.25} />
            <RBox args={[0.12, 0.92, 0.12]} radius={0.032} position={[2.68, 2.1, z]}>
              <meshPhysicalMaterial color={PAINT_BODY} metalness={0.56} roughness={0.3} clearcoat={0.84} />
            </RBox>
            <RBox args={[0.18, 0.92, 0.12]} radius={0.032} position={[1.28, 2.1, z]}>
              <meshPhysicalMaterial color={PAINT_BODY} metalness={0.56} roughness={0.3} clearcoat={0.84} />
            </RBox>
            {/* Boarding steps */}
            <RBox args={[0.38, 0.04, 0.12]} radius={0.01} position={[2.22, 0.62, z * 1.03]}>
              <meshStandardMaterial color={TRIM_MATTE} metalness={0.55} />
            </RBox>
            {/* Twin-head commercial wing mirror booms */}
            <RBox args={[0.12, 0.28, 0.15]} radius={0.03} position={[2.73, 2.24, z > 0 ? 1.15 : -1.15]} castShadow>
              <meshStandardMaterial color={TRIM_MATTE} metalness={0.44} roughness={0.42} />
            </RBox>
            <RBox args={[0.11, 0.18, 0.14]} radius={0.03} position={[2.73, 1.94, z > 0 ? 1.15 : -1.15]} castShadow>
              <meshStandardMaterial color={TRIM_MATTE} metalness={0.44} roughness={0.42} />
            </RBox>
            <mesh position={[2.68, 2.32, z > 0 ? 1.06 : -1.06]}>
              <boxGeometry args={[0.04, 0.036, 0.2]} />
              <meshStandardMaterial color={TRIM_MATTE} />
            </mesh>
          </group>
        ))}

        {/* Interior dash, steering & seats */}
        <RBox args={[0.42, 0.24, 1.74]} radius={0.04} position={[2.46, 1.72, 0]}>
          <meshStandardMaterial color={DASH_DARK} roughness={0.8} />
        </RBox>
        {[-0.48, 0.48].map((z) => (
          <RBox key={`es-${z}`} args={[0.2, 0.62, 0.46]} radius={0.045} position={[1.76, 1.88, z]}>
            <meshStandardMaterial color={SEAT_BROWN} roughness={0.85} />
          </RBox>
        ))}

        {/* Panoramic semi-transparent glass + dual wipers */}
        <mesh position={[2.74, 2.1, 0]}>
          <boxGeometry args={[0.036, 0.84, 1.82]} />
          <meshPhysicalMaterial color={GLASS_TINT} metalness={0.38} roughness={0.05} clearcoat={1} transparent opacity={0.42} />
        </mesh>
        {[-0.36, 0.36].map((z) => (
          <mesh key={`ewp-${z}`} position={[2.78, 1.76, z]} rotation={[0.16, 0, 0]}>
            <boxGeometry args={[0.025, 0.022, 0.56]} />
            <meshStandardMaterial color="#181B20" roughness={0.55} />
          </mesh>
        ))}
        {[-1.02, 1.02].map((z) => (
          <mesh key={`esw-${z}`} position={[1.98, 2.08, z]}>
            <boxGeometry args={[1.24, 0.72, 0.024]} />
            <meshPhysicalMaterial color={GLASS_TINT} metalness={0.38} roughness={0.06} clearcoat={1} transparent opacity={0.36} />
          </mesh>
        ))}

        {/* Swept curved aerodynamic roof wind deflector (Image 1!) */}
        <mesh geometry={fairingGeo} position={[1.79, 2.94, 0]} castShadow receiveShadow>
          <meshPhysicalMaterial color={PAINT_DARK} metalness={0.56} roughness={0.26} clearcoat={0.88} clearcoatRoughness={0.18} />
        </mesh>
        {[-0.985, 0.985].map((z) => (
          <mesh key={`efo-${z}`} position={[1.78, 2.75, z]} rotation={[0, 0, -0.22]}>
            <boxGeometry args={[0.92, 0.036, 0.02]} />
            <meshStandardMaterial color={ORANGE_ACCENT} emissive={ORANGE_ACCENT} emissiveIntensity={0.25} />
          </mesh>
        ))}

        {/* Clean dark-sculpted upper cab fascia panel with twin recessed V-creases (exact Image 1!) */}
        <RBox args={[0.06, 0.34, 1.38]} radius={0.02} position={[2.785, 1.38, 0]}>
          <meshPhysicalMaterial color="#383F48" metalness={0.52} roughness={0.32} clearcoat={0.78} />
        </RBox>
        {[-0.45, 0.45].map((z) => (
          <mesh key={`vf-${z}`} position={[2.82, 1.48, z]} rotation={[z > 0 ? -0.18 : 0.18, 0, 0]}>
            <boxGeometry args={[0.025, 0.045, 0.46]} />
            <meshStandardMaterial color="#1B1F26" roughness={0.6} />
          </mesh>
        ))}

        {/* Deep lower honeycomb intake grille */}
        <RBox args={[0.07, 0.24, 1.24]} radius={0.02} position={[2.79, 0.99, 0]}>
          <meshStandardMaterial map={tex.grilleColor} bumpMap={tex.grilleBump} bumpScale={0.024} metalness={0.56} roughness={0.44} />
        </RBox>

        {/* Stepped Heavy Bumper with bright continuous orange horizontal bar & fog pods */}
        <RBox args={[0.28, 0.32, 2.1]} radius={0.055} position={[2.76, 0.72, 0]} castShadow>
          <meshPhysicalMaterial color="#2D333C" metalness={0.54} roughness={0.36} clearcoat={0.58} />
        </RBox>
        <mesh position={[2.91, 0.82, 0]}>
          <boxGeometry args={[0.025, 0.052, 2.02]} />
          <meshStandardMaterial color={ORANGE_ACCENT} emissive={ORANGE_GLOW} emissiveIntensity={0.42} />
        </mesh>
        {[-0.84, 0.84].map((z) => (
          <mesh key={`efg-${z}`} position={[2.905, 0.68, z]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.042, 0.042, 0.03, 12]} />
            <meshStandardMaterial color="#FFF3D9" emissive="#FFE3B3" emissiveIntensity={1.1} />
          </mesh>
        ))}

        {/* Signature Angled LED DRL Headlamps */}
        {[-0.78, 0.78].map((z) => (
          <RBox key={`ehl-${z}`} args={[0.075, 0.23, 0.36]} radius={0.024} position={[2.825, 1.0, z]}>
            <meshStandardMaterial
              map={tex.headlampLED}
              emissiveMap={tex.headlampLED}
              emissive="#EAF1FF"
              emissiveIntensity={1.3}
              metalness={0.4}
              roughness={0.12}
            />
          </RBox>
        ))}
      </group>

      {/* Under-Cab Mechanical Assemblies */}
      <group {...makeInteraction({ partKey: 'engine', activePart, onHover, onSelect })}>
        <RBox args={[1.1, 0.56, 0.9]} radius={0.04} position={[1.72, 0.86, 0]}>
          <meshStandardMaterial color="#5A6370" metalness={0.72} roughness={0.32} emissive={engineHl.emissive} emissiveIntensity={engineHl.emissiveIntensity} />
        </RBox>
      </group>
      <mesh position={[0.68, 0.76, 0]} rotation={[0, 0, Math.PI / 2]} {...makeInteraction({ partKey: 'gearbox', activePart, onHover, onSelect })}>
        <cylinderGeometry args={[0.26, 0.32, 0.96, 16]} />
        <meshStandardMaterial color="#6A7382" metalness={0.76} roughness={0.28} emissive={gearboxHl.emissive} emissiveIntensity={gearboxHl.emissiveIntensity} />
      </mesh>
      <mesh position={[-0.25, 0.88, 0.88]} rotation={[0, 0, Math.PI / 2]} {...makeInteraction({ partKey: 'filters', activePart, onHover, onSelect })}>
        <cylinderGeometry args={[0.22, 0.22, 0.62, 18]} />
        <meshStandardMaterial color="#464E5A" metalness={0.58} roughness={0.38} emissive={filterHl.emissive} emissiveIntensity={filterHl.emissiveIntensity} />
      </mesh>
      <group {...makeInteraction({ partKey: 'steering', activePart, onHover, onSelect })}>
        <RBox args={[0.92, 0.12, 0.14]} radius={0.02} position={[1.55, 0.72, -0.78]}>
          <meshStandardMaterial color="#7D8694" metalness={0.78} roughness={0.26} emissive={steerHl.emissive} emissiveIntensity={steerHl.emissiveIntensity} />
        </RBox>
      </group>

      {/* High-Cube Corrugated Freight Container — REAL 3D VERTICAL STEEL RIBS (Image 1 signature!) */}
      <group position={[-1.08, 2.02, 0]}>
        <RBox args={[3.95, 2.28, 2.1]} radius={0.04} castShadow receiveShadow>
          <meshPhysicalMaterial
            color={PAINT_VALLEY}
            metalness={0.54}
            roughness={0.38}
            clearcoat={0.55}
            clearcoatRoughness={0.28}
          />
        </RBox>
        {/* 15 deep 3D stamped vertical ribs on BOTH sides catching dramatic rim light! */}
        {containerRibs.map((x) => (
          <group key={`vr-${x}`}>
            <mesh position={[x, 0, 1.07]} castShadow>
              <boxGeometry args={[0.115, 2.18, 0.055]} />
              <meshPhysicalMaterial color={PAINT_PANEL} metalness={0.56} roughness={0.3} clearcoat={0.68} />
            </mesh>
            <mesh position={[x, 0, -1.07]} castShadow>
              <boxGeometry args={[0.115, 2.18, 0.055]} />
              <meshPhysicalMaterial color={PAINT_PANEL} metalness={0.56} roughness={0.3} clearcoat={0.68} />
            </mesh>
          </group>
        ))}
        {/* Heavy corner posts & corner casting blocks */}
        {[-1.96, 1.96].map((x) =>
          [-1.06, 1.06].map((z) => (
            <group key={`cp-${x}-${z}`}>
              <RBox args={[0.13, 2.34, 0.13]} radius={0.02} position={[x, 0, z]}>
                <meshStandardMaterial color="#303640" metalness={0.68} roughness={0.3} />
              </RBox>
              <mesh position={[x, 1.12, z]}>
                <boxGeometry args={[0.15, 0.14, 0.15]} />
                <meshStandardMaterial color="#404752" metalness={0.75} roughness={0.28} />
              </mesh>
            </group>
          ))
        )}
        {/* Bright continuous orange safety stripe along both bottom rails */}
        {[-1.105, 1.105].map((z) => (
          <mesh key={`or-${z}`} position={[0, -1.09, z]}>
            <boxGeometry args={[3.94, 0.072, 0.022]} />
            <meshStandardMaterial color={ORANGE_ACCENT} emissive={ORANGE_GLOW} emissiveIntensity={0.38} />
          </mesh>
        ))}
        {/* Chrome rear container lock bars */}
        {[-0.22, 0.22].map((z) => (
          <mesh key={`bar-${z}`} position={[-2.01, 0, z]}>
            <cylinderGeometry args={[0.026, 0.026, 2.14, 10]} />
            <meshStandardMaterial color={CHROME} metalness={0.9} roughness={0.18} />
          </mesh>
        ))}
        {[-0.82, 0.82].map((z) => (
          <RBox key={`etl-${z}`} args={[0.045, 0.16, 0.28]} radius={0.015} position={[-2.0, -1.02, z]}>
            <meshStandardMaterial color="#D6291D" emissive="#D6291D" emissiveIntensity={1.1} />
          </RBox>
        ))}
      </group>

      {/* Rear Suspension Pack */}
      <group {...makeInteraction({ partKey: 'suspension', activePart, onHover, onSelect })}>
        {[0.76, -0.76].map((z) => (
          <RBox key={z} args={[1.25, 0.12, 0.14]} radius={0.02} position={[-1.48, 0.56, z]}>
            <meshStandardMaterial color="#5B6370" metalness={0.74} roughness={0.34} emissive={suspHl.emissive} emissiveIntensity={suspHl.emissiveIntensity} />
          </RBox>
        ))}
      </group>

      <CommercialWheel position={[1.92, 0.52, 0.96]} radius={0.5} width={0.3} lowDetail={lowDetail} partKey="front-wheel" activePart={activePart} onHover={onHover} onSelect={onSelect} />
      <CommercialWheel position={[1.92, 0.52, -0.96]} radius={0.5} width={0.3} lowDetail={lowDetail} partKey="steering" activePart={activePart} onHover={onHover} onSelect={onSelect} />
      <CommercialWheel position={[-1.48, 0.52, 0.96]} radius={0.5} width={0.28} dual lowDetail={lowDetail} partKey="suspension" activePart={activePart} onHover={onHover} onSelect={onSelect} />
      <CommercialWheel position={[-1.48, 0.52, -0.96]} radius={0.5} width={0.28} dual lowDetail={lowDetail} partKey="suspension" activePart={activePart} onHover={onHover} onSelect={onSelect} />
    </group>
  );
}

/** 3. Heavy Duty Multi-Axle Commercial Lorry — Precision Match to Image 3 */
export function HeavyLorryModel({
  activePart,
  onHover,
  onSelect,
  lowDetail = false,
}: {
  activePart: string | null;
  onHover: (k: string | null) => void;
  onSelect: (k: string) => void;
  lowDetail?: boolean;
}) {
  const tex = useMemo(() => getVehicleTextures(), []);
  const engineHl = useHighlightEmissive('engine', activePart);
  const coolingHl = useHighlightEmissive('cooling', activePart);
  const suspHl = useHighlightEmissive('suspension', activePart);
  const gearboxHl = useHighlightEmissive('gearbox', activePart);
  const elecHl = useHighlightEmissive('electrical', activePart);

  // Swept dual chrome exhaust stacks rising tall behind cab
  const exhaustGeos = useMemo(() => {
    return [-0.98, 0.98].map((z) => {
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(1.36, 0.92, z),
        new THREE.Vector3(1.36, 2.95, z),
        new THREE.Vector3(1.33, 3.28, z),
        new THREE.Vector3(1.18, 3.46, z),
      ]);
      return new THREE.TubeGeometry(curve, 24, 0.068, 12, false);
    });
  }, []);

  // Domed twin stainless fuel tank
  const tankGeo = useMemo(() => {
    const pts = [
      new THREE.Vector2(0.01, -0.78),
      new THREE.Vector2(0.18, -0.74),
      new THREE.Vector2(0.27, -0.63),
      new THREE.Vector2(0.27, 0.63),
      new THREE.Vector2(0.18, 0.74),
      new THREE.Vector2(0.01, 0.78),
    ];
    const g = new THREE.LatheGeometry(pts, 22);
    g.rotateZ(Math.PI / 2);
    return g;
  }, []);

  // Buttress rib X positions across tipper dump body
  const dumpRibs = [-1.76, -1.24, -0.72, -0.2, 0.32, 0.84, 1.36, 1.84];

  return (
    <group position={[0, 0, 0]}>
      {/* Twin heavy steel rails */}
      {[-0.62, 0.62].map((z) => (
        <RBox key={`lr-${z}`} args={[6.58, 0.22, 0.14]} radius={0.025} position={[0, 0.72, z]} castShadow>
          <meshStandardMaterial color={TRIM_MATTE} metalness={0.52} roughness={0.46} />
        </RBox>
      ))}

      {/* Twin Domed Brushed-Stainless Fuel Tanks + Mounting Straps + Orange Side Guards */}
      {[-0.92, 0.92].map((z) => (
        <group key={`ft-${z}`}>
          <mesh geometry={tankGeo} position={[0.42, 0.76, z]} castShadow>
            <meshPhysicalMaterial
              color="#CBD2DC"
              bumpMap={tex.brushedMetalBump}
              bumpScale={0.008}
              metalness={0.9}
              roughness={0.19}
              clearcoat={0.58}
            />
          </mesh>
          {[-0.4, 0, 0.4].map((xo) => (
            <mesh key={xo} position={[0.42 + xo, 0.76, z]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.278, 0.278, 0.05, 22]} />
              <meshStandardMaterial color="#1B1F25" roughness={0.55} />
            </mesh>
          ))}
        </group>
      ))}
      {[-1.18, 1.18].map((z) => (
        <group key={`lg-${z}`}>
          <RBox args={[1.68, 0.055, 0.036]} radius={0.01} position={[0.42, 0.9, z]}>
            <meshStandardMaterial color={ORANGE_ACCENT} emissive={ORANGE_GLOW} emissiveIntensity={0.34} />
          </RBox>
          <RBox args={[1.68, 0.055, 0.036]} radius={0.01} position={[0.42, 0.62, z]}>
            <meshStandardMaterial color={ORANGE_ACCENT} emissive={ORANGE_GLOW} emissiveIntensity={0.34} />
          </RBox>
        </group>
      ))}

      {/* Tall Dual Vertical Chrome Exhaust Stacks + Perforated Heat Shields */}
      {exhaustGeos.map((g, i) => (
        <group key={`lex-${i}`}>
          <mesh geometry={g} castShadow>
            <meshStandardMaterial color={CHROME} metalness={0.96} roughness={0.12} />
          </mesh>
          <mesh position={[1.36, 1.78, i === 0 ? -0.98 : 0.98]}>
            <cylinderGeometry args={[0.098, 0.098, 1.12, 16]} />
            <meshStandardMaterial
              color="#CED5DF"
              bumpMap={tex.exhaustPerforatedBump}
              bumpScale={0.03}
              metalness={0.88}
              roughness={0.24}
            />
          </mesh>
        </group>
      ))}

      {/* Commanding Tall Heavy-Duty Cab */}
      <group {...makeInteraction({ partKey: 'cabin', activePart, onHover, onSelect })}>
        <RBox args={[1.76, 1.14, 2.22]} radius={0.088} smoothness={4} position={[2.32, 1.38, 0]} castShadow receiveShadow>
          <meshPhysicalMaterial
            color={PAINT_BODY}
            metalness={0.56}
            roughness={0.3}
            roughnessMap={tex.paintRoughness}
            clearcoat={0.86}
            clearcoatRoughness={0.18}
          />
        </RBox>
        <RBox args={[1.72, 0.18, 2.18]} radius={0.075} position={[2.28, 2.88, 0]} castShadow>
          <meshPhysicalMaterial color="#4E5662" metalness={0.56} roughness={0.26} clearcoat={0.88} />
        </RBox>
        <RBox args={[0.14, 1.0, 2.2]} radius={0.04} position={[1.48, 2.34, 0]} castShadow>
          <meshPhysicalMaterial color={PAINT_PANEL} metalness={0.52} roughness={0.32} clearcoat={0.74} />
        </RBox>
        {/* Glossy smoked exterior sun-visor brow + corner amber strips */}
        <RBox args={[0.26, 0.11, 2.12]} radius={0.035} position={[3.16, 2.75, 0]} rotation={[0, 0, -0.22]}>
          <meshPhysicalMaterial color="#232830" metalness={0.62} roughness={0.22} clearcoat={0.92} />
        </RBox>
        {[-0.84, 0.84].map((z) => (
          <mesh key={`vs-${z}`} position={[3.28, 2.75, z]}>
            <boxGeometry args={[0.03, 0.045, 0.24]} />
            <meshStandardMaterial color="#FFAE4A" emissive="#F58D38" emissiveIntensity={1.9} />
          </mesh>
        ))}

        {/* Boarding steps, fender arches & side wing mirrors */}
        {[-1.06, 1.06].map((z) => (
          <group key={`lp-${z}`}>
            <FenderArch position={[2.35, 0.56, z]} radius={0.61} tubeRadius={0.052} scaleZ={1.25} />
            <RBox args={[0.12, 0.98, 0.12]} radius={0.03} position={[3.1, 2.34, z]}>
              <meshPhysicalMaterial color={PAINT_BODY} metalness={0.56} roughness={0.3} clearcoat={0.84} />
            </RBox>
            <RBox args={[0.18, 0.98, 0.12]} radius={0.03} position={[1.56, 2.34, z]}>
              <meshPhysicalMaterial color={PAINT_BODY} metalness={0.56} roughness={0.3} clearcoat={0.84} />
            </RBox>
            <RBox args={[0.12, 0.46, 0.16]} radius={0.03} position={[3.04, 2.32, z > 0 ? 1.24 : -1.24]}>
              <meshStandardMaterial color={TRIM_MATTE} metalness={0.44} roughness={0.42} />
            </RBox>
            {/* Boarding step ladder */}
            {[0.66, 0.92].map((sy) => (
              <RBox key={sy} args={[0.38, 0.04, 0.14]} radius={0.01} position={[2.92, sy, z * 1.02]}>
                <meshStandardMaterial color="#252A32" metalness={0.62} />
              </RBox>
            ))}
            {/* Amber fender side indicator */}
            <mesh position={[1.56, 1.15, z * 1.06]}>
              <boxGeometry args={[0.1, 0.055, 0.03]} />
              <meshStandardMaterial color="#FFB04D" emissive="#F48E3C" emissiveIntensity={1.5} />
            </mesh>
          </group>
        ))}

        {/* Interior dash & twin seats */}
        <RBox args={[0.42, 0.24, 1.9]} radius={0.04} position={[2.86, 1.9, 0]}>
          <meshStandardMaterial color={DASH_DARK} roughness={0.8} />
        </RBox>
        {[-0.52, 0.52].map((z) => (
          <RBox key={`ls-${z}`} args={[0.2, 0.66, 0.48]} radius={0.045} position={[2.12, 2.08, z]}>
            <meshStandardMaterial color={SEAT_BROWN} roughness={0.85} />
          </RBox>
        ))}

        <mesh position={[3.14, 2.34, 0]}>
          <boxGeometry args={[0.036, 0.88, 1.98]} />
          <meshPhysicalMaterial color={GLASS_TINT} metalness={0.38} roughness={0.05} clearcoat={1} transparent opacity={0.42} />
        </mesh>
        {[-1.11, 1.11].map((z) => (
          <mesh key={`lsw-${z}`} position={[2.32, 2.32, z]}>
            <boxGeometry args={[1.34, 0.78, 0.024]} />
            <meshPhysicalMaterial color={GLASS_TINT} metalness={0.38} roughness={0.06} clearcoat={1} transparent opacity={0.36} />
          </mesh>
        ))}

        {/* Heavy Stepped Front Bumper with Orange L-Corner Tabs */}
        <RBox args={[0.3, 0.36, 2.28]} radius={0.058} position={[3.18, 0.76, 0]} castShadow>
          <meshPhysicalMaterial color="#2E343D" metalness={0.54} roughness={0.36} clearcoat={0.58} />
        </RBox>
        {[-0.96, 0.96].map((z) => (
          <mesh key={`bc-${z}`} position={[3.335, 0.63, z]}>
            <boxGeometry args={[0.028, 0.06, 0.3]} />
            <meshStandardMaterial color={ORANGE_ACCENT} emissive={ORANGE_GLOW} emissiveIntensity={0.45} />
          </mesh>
        ))}
      </group>

      {/* Aggressive V-Chevron Multi-Tier Grille + Diagonal Orange Cheek Accents (Image 3!) */}
      <group
        position={[3.22, 1.38, 0]}
        {...makeInteraction({ partKey: 'cooling', activePart, onHover, onSelect })}
      >
        <RBox args={[0.08, 0.78, 1.58]} radius={0.028}>
          <meshStandardMaterial
            map={tex.grilleColor}
            bumpMap={tex.grilleBump}
            bumpScale={0.025}
            metalness={0.58}
            roughness={0.4}
            emissive={coolingHl.emissive}
            emissiveIntensity={coolingHl.emissiveIntensity}
          />
        </RBox>
        {/* Solid aggressive matte upper brow */}
        <RBox args={[0.06, 0.16, 1.48]} radius={0.02} position={[0.04, 0.3, 0]}>
          <meshPhysicalMaterial color={PAINT_DARK} metalness={0.56} roughness={0.3} clearcoat={0.78} />
        </RBox>
        {/* 2 angled V-chevron crossbars */}
        {[0.08, -0.14].map((y, idx) => (
          <group key={`vbar-${y}`} position={[0.048, y, 0]}>
            <RBox args={[0.04, 0.065, 0.72 - idx * 0.08]} radius={0.015} position={[0, 0.03, 0.33]} rotation={[-0.14, 0, 0]}>
              <meshPhysicalMaterial color="#434B56" metalness={0.72} roughness={0.26} clearcoat={0.6} />
            </RBox>
            <RBox args={[0.04, 0.065, 0.72 - idx * 0.08]} radius={0.015} position={[0, 0.03, -0.33]} rotation={[0.14, 0, 0]}>
              <meshPhysicalMaterial color="#434B56" metalness={0.72} roughness={0.26} clearcoat={0.6} />
            </RBox>
          </group>
        ))}
        {/* Signature Diagonal Warm-Orange Cheek Blades */}
        {[-0.78, 0.78].map((z) => (
          <RBox
            key={`lck-${z}`}
            args={[0.045, 0.7, 0.056]}
            radius={0.012}
            position={[0.048, 0, z > 0 ? 0.76 : -0.76]}
            rotation={[z > 0 ? 0.12 : -0.12, 0, 0]}
          >
            <meshStandardMaterial color={ORANGE_ACCENT} emissive={ORANGE_GLOW} emissiveIntensity={0.5} />
          </RBox>
        ))}
      </group>

      {/* Engine & Gearbox */}
      <group {...makeInteraction({ partKey: 'engine', activePart, onHover, onSelect })}>
        <RBox args={[1.22, 0.62, 0.98]} radius={0.045} position={[2.0, 0.94, 0]}>
          <meshStandardMaterial color="#5A6370" metalness={0.72} roughness={0.32} emissive={engineHl.emissive} emissiveIntensity={engineHl.emissiveIntensity} />
        </RBox>
      </group>
      <mesh position={[0.75, 0.82, 0]} rotation={[0, 0, Math.PI / 2]} {...makeInteraction({ partKey: 'gearbox', activePart, onHover, onSelect })}>
        <cylinderGeometry args={[0.28, 0.34, 1.05, 16]} />
        <meshStandardMaterial color="#6A7382" metalness={0.76} roughness={0.28} emissive={gearboxHl.emissive} emissiveIntensity={gearboxHl.emissiveIntensity} />
      </mesh>

      {/* Heavy-Duty Ribbed Tipper Dump Body (8 Buttress Ribs + Recessed Beltline!) */}
      <group position={[-1.08, 1.94, 0]}>
        <RBox args={[4.28, 1.66, 2.24]} radius={0.045} castShadow receiveShadow>
          <meshPhysicalMaterial color={PAINT_VALLEY} metalness={0.5} roughness={0.38} clearcoat={0.58} clearcoatRoughness={0.26} />
        </RBox>
        {/* Top rim rail + horizontal mid stiffener belt */}
        {[-1.14, 1.14].map((z) => (
          <group key={`dr-${z}`}>
            <RBox args={[4.3, 0.12, 0.08]} radius={0.02} position={[0, 0.78, z]}>
              <meshPhysicalMaterial color={PAINT_PANEL} metalness={0.54} roughness={0.32} clearcoat={0.68} />
            </RBox>
            <RBox args={[4.28, 0.12, 0.075]} radius={0.015} position={[0, -0.02, z]}>
              <meshPhysicalMaterial color={PAINT_PANEL} metalness={0.54} roughness={0.32} clearcoat={0.68} />
            </RBox>
            <RBox args={[4.3, 0.14, 0.08]} radius={0.02} position={[0, -0.78, z]}>
              <meshPhysicalMaterial color={PAINT_PANEL} metalness={0.54} roughness={0.32} clearcoat={0.68} />
            </RBox>
          </group>
        ))}
        {/* Tall angled front headboard canopy shield */}
        <RBox args={[0.24, 0.62, 2.28]} radius={0.035} position={[2.06, 0.98, 0]} rotation={[0, 0, -0.1]} castShadow>
          <meshPhysicalMaterial color={PAINT_DARK} metalness={0.52} roughness={0.34} clearcoat={0.65} />
        </RBox>
        {/* 8 deep exterior vertical buttress ribs on both sides */}
        {dumpRibs.map((x) => (
          <group key={`lrib-${x}`}>
            <RBox args={[0.12, 1.62, 0.08]} radius={0.015} position={[x, 0, 1.14]} castShadow>
              <meshPhysicalMaterial color="#4D5662" metalness={0.54} roughness={0.3} clearcoat={0.68} />
            </RBox>
            <RBox args={[0.12, 1.62, 0.08]} radius={0.015} position={[x, 0, -1.14]} castShadow>
              <meshPhysicalMaterial color="#4D5662" metalness={0.54} roughness={0.3} clearcoat={0.68} />
            </RBox>
          </group>
        ))}
        {/* 3 glowing amber side-marker pods tucked under tipper body */}
        {[-1.55, 0.0, 1.55].map((x) =>
          [-1.16, 1.16].map((z) => (
            <mesh key={`sm-${x}-${z}`} position={[x, -0.92, z]}>
              <boxGeometry args={[0.11, 0.055, 0.035]} />
              <meshStandardMaterial color="#FFB04D" emissive="#F48E3C" emissiveIntensity={1.65} />
            </mesh>
          ))
        )}
      </group>

      {/* Tandem Bogie Suspension */}
      <group {...makeInteraction({ partKey: 'suspension', activePart, onHover, onSelect })}>
        {[-1.25, -2.5].map((x) =>
          [0.86, -0.86].map((z) => (
            <RBox key={`${x}-${z}`} args={[1.05, 0.14, 0.14]} radius={0.02} position={[x, 0.62, z]}>
              <meshStandardMaterial color="#5B6370" metalness={0.74} roughness={0.34} emissive={suspHl.emissive} emissiveIntensity={suspHl.emissiveIntensity} />
            </RBox>
          ))
        )}
      </group>

      {/* 24V Electrical: 4 Amber Roof Marker Pods, Crisp U-LED Headlamps & Rear Lamps */}
      <group {...makeInteraction({ partKey: 'electrical', activePart, onHover, onSelect })}>
        {[-0.66, -0.22, 0.22, 0.66].map((z) => (
          <RBox key={`rm-${z}`} args={[0.1, 0.075, 0.13]} radius={0.022} position={[3.04, 3.0, z]}>
            <meshStandardMaterial
              color="#FFB85C"
              emissive="#F49B5A"
              emissiveIntensity={activePart === 'electrical' ? 2.6 : 1.9}
            />
          </RBox>
        ))}
        {[-0.86, 0.86].map((z) => (
          <RBox key={`lhl-${z}`} args={[0.075, 0.2, 0.36]} radius={0.022} position={[3.24, 1.0, z]}>
            <meshStandardMaterial
              map={tex.headlampLED}
              emissiveMap={tex.headlampLED}
              emissive="#EAF2FF"
              emissiveIntensity={activePart === 'electrical' ? 2.1 : 1.3}
              metalness={0.4}
              roughness={0.12}
            />
          </RBox>
        ))}
        {[-0.88, 0.88].map((z) => (
          <RBox key={`ltl-${z}`} args={[0.05, 0.18, 0.3]} radius={0.015} position={[-3.22, 0.96, z]}>
            <meshStandardMaterial color="#D6291D" emissive="#D6291D" emissiveIntensity={elecHl.emissiveIntensity > 0 ? 2.2 : 1.1} />
          </RBox>
        ))}
      </group>

      {/* Heavy 10-stud copper-lug front steer wheels + tandem dual rear wheels */}
      <CommercialWheel position={[2.35, 0.56, 1.06]} radius={0.54} width={0.32} heavyStuds lowDetail={lowDetail} partKey="front-wheel" activePart={activePart} onHover={onHover} onSelect={onSelect} />
      <CommercialWheel position={[2.35, 0.56, -1.06]} radius={0.54} width={0.32} heavyStuds lowDetail={lowDetail} partKey="front-wheel" activePart={activePart} onHover={onHover} onSelect={onSelect} />
      <CommercialWheel position={[-1.25, 0.56, 1.06]} radius={0.54} width={0.3} dual heavyStuds lowDetail={lowDetail} partKey="brakes" activePart={activePart} onHover={onHover} onSelect={onSelect} />
      <CommercialWheel position={[-1.25, 0.56, -1.06]} radius={0.54} width={0.3} dual heavyStuds lowDetail={lowDetail} partKey="brakes" activePart={activePart} onHover={onHover} onSelect={onSelect} />
      <CommercialWheel position={[-2.5, 0.56, 1.06]} radius={0.54} width={0.3} dual heavyStuds lowDetail={lowDetail} partKey="suspension" activePart={activePart} onHover={onHover} onSelect={onSelect} />
      <CommercialWheel position={[-2.5, 0.56, -1.06]} radius={0.54} width={0.3} dual heavyStuds lowDetail={lowDetail} partKey="suspension" activePart={activePart} onHover={onHover} onSelect={onSelect} />
    </group>
  );
}
