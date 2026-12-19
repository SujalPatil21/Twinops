import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { ContactShadows, Grid, Html, Line, OrbitControls, useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import {
  FACILITY_MODELS,
  getFloorLevelFromY,
  type AssetDTO,
  type AssetType,
  type FloorLevel,
} from '@twinops/shared';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import {
  applyCategoryMaterialAccents,
  BREATHING_CONFIG,
  collectBodyMaterials,
  collectStatusIndicatorMaterials,
  useStatusBreathing,
  V5_STATUS_COLORS,
  type BodyMaterialRecord,
  type BreathingVisualState,
} from '../../hooks/useStatusBreathing.js';
import {
  applyRouteHighlighting,
  computeFacilityEdgeHighlights,
  extractBakedRoutes,
  type BakedRouteRecord,
} from './dependencyRoutes.js';

function getModelPath(modelKey: string): string {
  if (modelKey === 'server' || modelKey === 'server-rack') return FACILITY_MODELS.equipment.server;
  if (modelKey === 'cooling' || modelKey === 'cooling-unit')
    return FACILITY_MODELS.equipment.cooling;
  if (modelKey === 'ups' || modelKey === 'ups-unit') return FACILITY_MODELS.equipment.ups;
  return FACILITY_MODELS.equipment.network;
}

interface FacilityStructureProps {
  liveEdgeKeys: Set<string>;
  highlightedEdges: Map<string, 'CRITICAL' | 'AT_RISK' | 'GUIDE'>;
  reducedMotion: boolean;
}

export function FacilityStructure({
  liveEdgeKeys,
  highlightedEdges,
  reducedMotion,
}: FacilityStructureProps) {
  const { scene } = useGLTF(FACILITY_MODELS.facility);
  const routesRef = useRef<BakedRouteRecord[]>([]);
  const elapsedRef = useRef(0);

  const cloned = useMemo(() => {
    const copy = scene.clone(true);
    copy.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        const mesh = child as THREE.Mesh;
        mesh.receiveShadow = true;
        // Architecture and conduits are non-interactive
        mesh.raycast = () => undefined;
      }
    });
    routesRef.current = extractBakedRoutes(copy);
    return copy;
  }, [scene]);

  useFrame((_state, delta) => {
    elapsedRef.current += delta;
    applyRouteHighlighting(
      routesRef.current,
      liveEdgeKeys,
      highlightedEdges,
      elapsedRef.current,
      reducedMotion,
    );
  });

  return <primitive object={cloned} />;
}

interface EquipmentInstanceProps {
  asset: AssetDTO;
  isSelected: boolean;
  isAtRisk: boolean;
  dimmed: boolean;
  hiddenByIsolation: boolean;
  simulationRunning: boolean;
  reducedMotion: boolean;
  phaseOffset: number;
  onSelect: (assetId: string) => void;
}

export function EquipmentInstance({
  asset,
  isSelected,
  isAtRisk,
  dimmed,
  hiddenByIsolation,
  simulationRunning,
  reducedMotion,
  phaseOffset,
  onSelect,
}: EquipmentInstanceProps) {
  const modelPath = getModelPath(asset.modelKey);
  const { scene } = useGLTF(modelPath);
  const fanRefs = useRef<THREE.Object3D[]>([]);
  const indicatorMaterialsRef = useRef<THREE.MeshStandardMaterial[]>([]);
  const bodyMaterialsRef = useRef<BodyMaterialRecord[]>([]);
  const beaconMatRef = useRef<THREE.MeshBasicMaterial | null>(null);
  const haloMatRef = useRef<THREE.MeshBasicMaterial | null>(null);
  const footprintMatRef = useRef<THREE.MeshBasicMaterial | null>(null);
  const criticalRingRef = useRef<THREE.Mesh | null>(null);
  const criticalRingMatRef = useRef<THREE.MeshBasicMaterial | null>(null);
  const pulseClockRef = useRef(0);
  const [hovered, setHovered] = useState(false);

  const cloned = useMemo(() => {
    const copy = scene.clone(true);
    const foundFans: THREE.Object3D[] = [];

    copy.traverse((child) => {
      if (child.name.includes('Fan_01') || child.name.includes('Fan_02')) {
        foundFans.push(child);
      }
      if ((child as THREE.Mesh).isMesh) {
        const mesh = child as THREE.Mesh;
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        if (Array.isArray(mesh.material)) {
          mesh.material = mesh.material.map((m) => m.clone());
        } else if (mesh.material) {
          mesh.material = mesh.material.clone();
        }
      }
    });

    fanRefs.current = foundFans;
    applyCategoryMaterialAccents(copy, asset.type);
    indicatorMaterialsRef.current = collectStatusIndicatorMaterials(copy);
    bodyMaterialsRef.current = collectBodyMaterials(copy);
    return copy;
  }, [scene]);

  // Genuine backend status takes precedence over derived downstream risk
  const visualState: BreathingVisualState =
    asset.status === 'WARNING' || asset.status === 'CRITICAL'
      ? asset.status
      : isAtRisk && asset.status === 'NORMAL'
        ? 'AT_RISK'
        : asset.status;

  const breathingPaused = !simulationRunning;

  useStatusBreathing(
    indicatorMaterialsRef.current,
    visualState,
    reducedMotion,
    phaseOffset,
    breathingPaused,
  );

  // Subtle per-equipment body-panel tint (isolated cloned materials only)
  useEffect(() => {
    const tintColor = new THREE.Color(V5_STATUS_COLORS[visualState] ?? V5_STATUS_COLORS.NO_DATA);
    const tintStrength =
      visualState === 'CRITICAL'
        ? 0.26
        : visualState === 'WARNING' || visualState === 'AT_RISK'
          ? 0.15
          : visualState === 'NORMAL'
            ? 0.06
            : 0;

    for (const rec of bodyMaterialsRef.current) {
      if (tintStrength > 0) {
        rec.material.emissive.copy(tintColor);
        rec.material.emissiveIntensity = tintStrength;
      } else {
        rec.material.emissive.copy(rec.originalEmissive);
        rec.material.emissiveIntensity = rec.originalEmissiveIntensity;
      }
    }
  }, [visualState]);

  useEffect(() => {
    document.body.style.cursor = hovered && !hiddenByIsolation ? 'pointer' : 'auto';
    return () => {
      document.body.style.cursor = 'auto';
    };
  }, [hovered, hiddenByIsolation]);

  useEffect(() => {
    cloned.traverse((child) => {
      if ((child as THREE.Mesh).isMesh && !child.name.includes('StatusIndicator')) {
        const mesh = child as THREE.Mesh;
        const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        for (const mat of materials) {
          if (!mat) continue;
          mat.transparent = dimmed;
          mat.opacity = dimmed ? 0.24 : 1;
        }
      }
    });
  }, [cloned, dimmed]);

  useFrame((_state, delta) => {
    if (
      !reducedMotion &&
      simulationRunning &&
      asset.type === 'COOLING' &&
      (asset.status === 'NORMAL' || asset.status === 'WARNING')
    ) {
      const speed = asset.status === 'WARNING' ? 2.4 : 5.2;
      for (const fan of fanRefs.current) {
        fan.rotation.z += delta * speed;
      }
    }

    const cfg = BREATHING_CONFIG[visualState];
    let wave = 0.55;
    if (cfg.glow && !breathingPaused && !reducedMotion && cfg.periodSec > 0) {
      pulseClockRef.current += delta;
      wave =
        0.5 - 0.5 * Math.cos(((pulseClockRef.current + phaseOffset) * Math.PI * 2) / cfg.periodSec);
    }

    if (beaconMatRef.current) {
      beaconMatRef.current.opacity = cfg.glow ? 0.78 + 0.22 * wave : 0.65;
    }
    if (haloMatRef.current) {
      haloMatRef.current.opacity = cfg.glow ? 0.18 + 0.28 * wave : 0;
    }
    if (footprintMatRef.current) {
      const baseMin =
        visualState === 'CRITICAL'
          ? 0.5
          : visualState === 'WARNING' || visualState === 'AT_RISK'
            ? 0.38
            : visualState === 'NORMAL'
              ? 0.24
              : 0.28;
      const baseSpan =
        visualState === 'CRITICAL'
          ? 0.38
          : visualState === 'WARNING' || visualState === 'AT_RISK'
            ? 0.34
            : visualState === 'NORMAL'
              ? 0.26
              : 0;
      footprintMatRef.current.opacity = baseMin + baseSpan * wave;
    }

    if (
      visualState === 'CRITICAL' &&
      criticalRingRef.current &&
      criticalRingMatRef.current
    ) {
      if (breathingPaused || reducedMotion) {
        criticalRingRef.current.scale.set(1.05, 1.05, 1);
        criticalRingMatRef.current.opacity = 0.45;
      } else {
        const ringPhase = ((pulseClockRef.current + phaseOffset) % 2.6) / 2.6;
        const scale = 0.9 + ringPhase * 0.55;
        criticalRingRef.current.scale.set(scale, scale, 1);
        criticalRingMatRef.current.opacity = Math.max(0, 0.72 * (1 - ringPhase));
      }
    }
  });

  if (hiddenByIsolation) {
    return null;
  }

  const haloColor = V5_STATUS_COLORS[visualState] ?? V5_STATUS_COLORS.NO_DATA;
  const hasHalo =
    visualState === 'NORMAL' ||
    visualState === 'WARNING' ||
    visualState === 'AT_RISK' ||
    visualState === 'CRITICAL';
  const beaconHeight =
    asset.type === 'SERVER' ? 2.25 : asset.type === 'COOLING' ? 2.15 : asset.type === 'UPS' ? 1.85 : 1.55;

  return (
    <group
      position={[asset.position.x, asset.position.y, asset.position.z]}
      rotation={[0, asset.rotationY, 0]}
      onPointerOver={(e) => {
        e.stopPropagation();
        setHovered(true);
      }}
      onPointerOut={() => setHovered(false)}
      onClick={(e) => {
        e.stopPropagation();
        onSelect(asset.id);
      }}
    >
      <primitive object={cloned} />

      {/* Visible Top Status Beacon + Soft Halo */}
      <group position={[0, beaconHeight, 0]}>
        <mesh>
          <sphereGeometry args={[visualState === 'CRITICAL' ? 0.095 : 0.075, 16, 16]} />
          <meshBasicMaterial ref={beaconMatRef} color={haloColor} toneMapped={false} transparent opacity={0.9} />
        </mesh>
        {hasHalo && (
          <mesh>
            <sphereGeometry args={[visualState === 'CRITICAL' ? 0.18 : 0.15, 16, 16]} />
            <meshBasicMaterial
              ref={haloMatRef}
              color={haloColor}
              toneMapped={false}
              transparent
              depthWrite={false}
              opacity={0.24}
            />
          </mesh>
        )}
      </group>

      {/* Soft status point light */}
      {hasHalo && (
        <pointLight
          position={[0, beaconHeight, 0]}
          color={haloColor}
          intensity={visualState === 'CRITICAL' ? 1.6 : visualState === 'WARNING' ? 0.9 : 0.65}
          distance={2.8}
          decay={2}
        />
      )}

      {/* Illuminated Equipment Footprint */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
        <ringGeometry args={[0.42, 0.54, 32]} />
        <meshBasicMaterial
          ref={footprintMatRef}
          color={haloColor}
          toneMapped={false}
          transparent
          opacity={0.42}
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* Subtle Expanding Floor Ring for Critical Equipment */}
      {visualState === 'CRITICAL' && (
        <mesh ref={criticalRingRef} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.024, 0]}>
          <ringGeometry args={[0.56, 0.65, 36]} />
          <meshBasicMaterial
            ref={criticalRingMatRef}
            color="#FF1515"
            toneMapped={false}
            transparent
            opacity={0.55}
            side={THREE.DoubleSide}
          />
        </mesh>
      )}

      {/* Distinct "At risk" label for downstream dependency risk */}
      {isAtRisk && asset.status !== 'CRITICAL' && (
        <Html position={[0, beaconHeight + 0.34, 0]} center>
          <span className="pointer-events-none whitespace-nowrap rounded-full bg-[#262626] px-2 py-0.5 text-[10px] font-semibold text-[#FFB000] border border-[#FFB000] shadow-sm">
            At risk
          </span>
        </Html>
      )}

      {/* Hover highlight ring (Charcoal) */}
      {hovered && !isSelected && (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.028, 0]}>
          <ringGeometry args={[0.64, 0.71, 32]} />
          <meshBasicMaterial color="#262626" side={THREE.DoubleSide} />
        </mesh>
      )}

      {/* Selection ring (Vermilion — distinct from status beacons) */}
      {isSelected && (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.036, 0]}>
          <ringGeometry args={[0.68, 0.8, 36]} />
          <meshBasicMaterial color="#E54830" side={THREE.DoubleSide} />
        </mesh>
      )}

      {/* Derived dependency risk ring (Dashed Amber) */}
      {isAtRisk && (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.03, 0]}>
          <ringGeometry args={[0.56, 0.63, 18]} />
          <meshBasicMaterial color="#FFB000" wireframe side={THREE.DoubleSide} />
        </mesh>
      )}
    </group>
  );
}

function MultiLevelCameraController({
  resetSignal,
  selectedAsset,
  levelFilter,
}: {
  resetSignal: number;
  selectedAsset: AssetDTO | null;
  levelFilter: FloorLevel | 'ALL';
}) {
  const controlsRef = useRef<OrbitControlsImpl | null>(null);
  const { camera, size } = useThree();
  const targetGoalRef = useRef(new THREE.Vector3(0, 2.2, -1.6));
  const posGoalRef = useRef(new THREE.Vector3(14.5, 11.8, 14.5));
  const animatingRef = useRef(false);

  useEffect(() => {
    // Fit all 3 vertical levels (~8.2m height, ~13m span) into ~76% of usable canvas width
    const zoomFromWidth = (size.width * 0.74) / 16.5;
    const zoomFromHeight = (size.height * 0.76) / 12.5;
    const baseZoom = Math.max(28, Math.min(92, Math.min(zoomFromWidth, zoomFromHeight)));

    if (selectedAsset) {
      targetGoalRef.current.set(
        selectedAsset.position.x,
        selectedAsset.position.y + 0.9,
        selectedAsset.position.z,
      );
      posGoalRef.current.set(
        selectedAsset.position.x + 10.5,
        selectedAsset.position.y + 8.5,
        selectedAsset.position.z + 10.5,
      );
      animatingRef.current = true;
      return;
    }

    const levelY = levelFilter === 3 ? 5.9 : levelFilter === 2 ? 3.2 : levelFilter === 1 ? 0.6 : 2.3;
    targetGoalRef.current.set(0, levelY, levelFilter === 3 ? -4.5 : -1.5);
    posGoalRef.current.set(14.5, levelY + 9.4, 14.5);
    camera.zoom = levelFilter === 'ALL' ? baseZoom : Math.min(98, baseZoom * 1.18);
    camera.updateProjectionMatrix();
    animatingRef.current = true;
  }, [camera, size.width, size.height, resetSignal, selectedAsset, levelFilter]);

  useFrame(() => {
    if (!animatingRef.current || !controlsRef.current) return;
    camera.position.lerp(posGoalRef.current, 0.12);
    controlsRef.current.target.lerp(targetGoalRef.current, 0.12);
    controlsRef.current.update();
    if (
      camera.position.distanceTo(posGoalRef.current) < 0.05 &&
      controlsRef.current.target.distanceTo(targetGoalRef.current) < 0.05
    ) {
      animatingRef.current = false;
    }
  });

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      target={[0, 2.3, -1.5]}
      enableDamping
      dampingFactor={0.08}
      maxPolarAngle={Math.PI / 2 - 0.06}
      minPolarAngle={0.18}
      minZoom={24}
      maxZoom={150}
    />
  );
}

export interface FacilitySceneProps {
  assets: AssetDTO[];
  selectedAssetId: string | null;
  atRiskAssetIds: Set<string>;
  levelFilter: FloorLevel | 'ALL';
  isolateLevel: boolean;
  categoryFilter: AssetType | 'ALL';
  showDependencies: boolean;
  simulationRunning: boolean;
  reducedMotion: boolean;
  resetSignal: number;
  onSelectAsset: (assetId: string | null) => void;
  stageBackground?: string;
}

export function FacilityScene({
  assets,
  selectedAssetId,
  atRiskAssetIds,
  levelFilter,
  isolateLevel,
  categoryFilter,
  showDependencies,
  simulationRunning,
  reducedMotion,
  resetSignal,
  onSelectAsset,
  stageBackground = '#e7dfd1',
}: FacilitySceneProps) {
  const selectedAsset = assets.find((a) => a.id === selectedAssetId) ?? null;
  // Authoritative backend edge set + active incident/selection highlight edges
  const { liveEdgeKeys, highlightedEdges, dynamicFallbackLines } = useMemo(
    () => computeFacilityEdgeHighlights(assets, selectedAsset, atRiskAssetIds, showDependencies),
    [assets, selectedAsset, atRiskAssetIds, showDependencies],
  );

  return (
    <Canvas
      orthographic
      shadows={{ type: THREE.PCFShadowMap }}
      dpr={[1, 1.5]}
      camera={{ position: [14.5, 11.8, 14.5], zoom: 50, near: -50, far: 120 }}
      onPointerMissed={() => onSelectAsset(null)}
      style={{ background: stageBackground }}
    >
      <ambientLight intensity={0.85} />
      <directionalLight
        position={[11, 18, 13]}
        intensity={1.15}
        castShadow
        shadow-bias={-0.0004}
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
      />
      <directionalLight position={[-10, 9, -8]} intensity={0.45} />

      <Grid
        position={[0, -0.02, 0]}
        args={[32, 32]}
        cellSize={1}
        cellThickness={0.5}
        cellColor="#cec5b7"
        sectionSize={4}
        sectionThickness={0.8}
        sectionColor="#a8a097"
        fadeDistance={28}
        infiniteGrid
      />

      <Suspense fallback={null}>
        <FacilityStructure
          liveEdgeKeys={liveEdgeKeys}
          highlightedEdges={highlightedEdges}
          reducedMotion={reducedMotion}
        />

        {assets.map((asset, index) => {
          const floor = getFloorLevelFromY(asset.position.y);
          const levelMismatch = levelFilter !== 'ALL' && floor !== levelFilter;
          const categoryMismatch = categoryFilter !== 'ALL' && asset.type !== categoryFilter;

          return (
            <EquipmentInstance
              key={asset.id}
              asset={asset}
              isSelected={asset.id === selectedAssetId}
              isAtRisk={atRiskAssetIds.has(asset.id)}
              dimmed={levelMismatch || categoryMismatch}
              hiddenByIsolation={isolateLevel && levelMismatch}
              simulationRunning={simulationRunning}
              reducedMotion={reducedMotion}
              phaseOffset={index * 0.35}
              onSelect={(id) => onSelectAsset(id)}
            />
          );
        })}
      </Suspense>

      {dynamicFallbackLines.map((line) => (
        <Line
          key={line.id}
          points={line.points}
          color={line.color}
          lineWidth={2}
          dashed
          dashSize={0.28}
          gapSize={0.14}
        />
      ))}

      <ContactShadows position={[0, -0.01, 0]} opacity={0.22} scale={22} blur={2.2} far={6} />
      <MultiLevelCameraController
        resetSignal={resetSignal}
        selectedAsset={selectedAsset}
        levelFilter={levelFilter}
      />
    </Canvas>
  );
}

useGLTF.preload(FACILITY_MODELS.facility);
useGLTF.preload(FACILITY_MODELS.equipment.server);
useGLTF.preload(FACILITY_MODELS.equipment.cooling);
useGLTF.preload(FACILITY_MODELS.equipment.ups);
useGLTF.preload(FACILITY_MODELS.equipment.network);
