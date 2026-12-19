import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { ContactShadows, Grid, Line, OrbitControls, useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import { FACILITY_MODELS, type AssetDTO } from '@twinops/shared';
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
import { computeFacilityEdgeHighlights } from '../digital-twin/dependencyRoutes.js';
import { EquipmentInstance, FacilityStructure } from '../digital-twin/FacilityScene.js';

export type SimulationViewMode = 'equipment' | 'facility';

interface CameraFitBounds {
  center: THREE.Vector3;
  size: THREE.Vector3;
  fillHeightRatio: number;
  fillWidthRatio: number;
  minDistance: number;
  maxDistance: number;
}

function getEquipmentModelPath(asset: AssetDTO): string {
  if (asset.type === 'SERVER') return FACILITY_MODELS.equipment.server;
  if (asset.type === 'COOLING') return FACILITY_MODELS.equipment.cooling;
  if (asset.type === 'UPS') return FACILITY_MODELS.equipment.ups;
  return FACILITY_MODELS.equipment.network;
}

interface InspectionModelProps {
  asset: AssetDTO;
  isAtRisk: boolean;
  simulationRunning: boolean;
  reducedMotion: boolean;
  onBoundsReady: (bounds: CameraFitBounds) => void;
}

function InspectionModel({
  asset,
  isAtRisk,
  simulationRunning,
  reducedMotion,
  onBoundsReady,
}: InspectionModelProps) {
  const modelPath = getEquipmentModelPath(asset);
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

  const { cloned, bounds, clonedMaterials, maxY } = useMemo(() => {
    const copy = scene.clone(true);
    const foundFans: THREE.Object3D[] = [];
    const ownedMaterials: THREE.Material[] = [];

    copy.traverse((child) => {
      if (child.name.includes('Fan_01') || child.name.includes('Fan_02')) {
        foundFans.push(child);
      }
      if ((child as THREE.Mesh).isMesh) {
        const mesh = child as THREE.Mesh;
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        if (Array.isArray(mesh.material)) {
          const next = mesh.material.map((m) => m.clone());
          mesh.material = next;
          ownedMaterials.push(...next);
        } else if (mesh.material) {
          const next = mesh.material.clone();
          mesh.material = next;
          ownedMaterials.push(next);
        }
      }
    });

    // Center X/Z and place base cleanly on y = 0 inside the inspection chamber
    const rawBox = new THREE.Box3().setFromObject(copy);
    const rawCenter = new THREE.Vector3();
    rawBox.getCenter(rawCenter);
    copy.position.set(-rawCenter.x, -rawBox.min.y, -rawCenter.z);

    const fittedBox = new THREE.Box3().setFromObject(copy);
    const size = new THREE.Vector3();
    fittedBox.getSize(size);
    const topY = Math.max(1.1, fittedBox.max.y);
    const totalHeightWithBeacon = topY + 0.34;
    const center = new THREE.Vector3(0, totalHeightWithBeacon * 0.48, 0);

    fanRefs.current = foundFans;
    applyCategoryMaterialAccents(copy, asset.type);
    indicatorMaterialsRef.current = collectStatusIndicatorMaterials(copy);
    bodyMaterialsRef.current = collectBodyMaterials(copy);

    return {
      cloned: copy,
      maxY: topY,
      clonedMaterials: ownedMaterials,
      bounds: {
        center,
        size: new THREE.Vector3(
          Math.max(1.2, size.x),
          totalHeightWithBeacon,
          Math.max(1.2, size.z),
        ),
        fillHeightRatio: 0.64,
        fillWidthRatio: 0.68,
        minDistance: 2.2,
        maxDistance: 12,
      },
    };
  }, [scene, asset.type]);

  // Dispose only cloned per-instance materials (never shared GLTF geometries/textures)
  useEffect(() => {
    return () => {
      for (const mat of clonedMaterials) {
        mat.dispose();
      }
    };
  }, [clonedMaterials]);

  useEffect(() => {
    onBoundsReady(bounds);
  }, [bounds, onBoundsReady]);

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
    0,
    breathingPaused,
  );

  useEffect(() => {
    const tintColor = new THREE.Color(V5_STATUS_COLORS[visualState] ?? V5_STATUS_COLORS.NO_DATA);
    const tintStrength =
      visualState === 'CRITICAL'
        ? 0.28
        : visualState === 'WARNING' || visualState === 'AT_RISK'
          ? 0.16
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
      wave = 0.5 - 0.5 * Math.cos((pulseClockRef.current * Math.PI * 2) / cfg.periodSec);
    }

    if (beaconMatRef.current) {
      beaconMatRef.current.opacity = cfg.glow ? 0.8 + 0.2 * wave : 0.65;
    }
    if (haloMatRef.current) {
      haloMatRef.current.opacity = cfg.glow ? 0.14 + 0.16 * wave : 0;
    }
    if (footprintMatRef.current) {
      const baseMin =
        visualState === 'CRITICAL'
          ? 0.52
          : visualState === 'WARNING' || visualState === 'AT_RISK'
            ? 0.4
            : visualState === 'NORMAL'
              ? 0.26
              : 0.28;
      const baseSpan =
        visualState === 'CRITICAL'
          ? 0.36
          : visualState === 'WARNING' || visualState === 'AT_RISK'
            ? 0.32
            : visualState === 'NORMAL'
              ? 0.24
              : 0;
      footprintMatRef.current.opacity = baseMin + baseSpan * wave;
    }

    if (visualState === 'CRITICAL' && criticalRingRef.current && criticalRingMatRef.current) {
      if (breathingPaused || reducedMotion) {
        criticalRingRef.current.scale.set(1.05, 1.05, 1);
        criticalRingMatRef.current.opacity = 0.45;
      } else {
        const ringPhase = (pulseClockRef.current % 2.6) / 2.6;
        const scale = 0.9 + ringPhase * 0.5;
        criticalRingRef.current.scale.set(scale, scale, 1);
        criticalRingMatRef.current.opacity = Math.max(0, 0.7 * (1 - ringPhase));
      }
    }
  });

  const haloColor = V5_STATUS_COLORS[visualState] ?? V5_STATUS_COLORS.NO_DATA;
  const hasHalo =
    visualState === 'NORMAL' ||
    visualState === 'WARNING' ||
    visualState === 'AT_RISK' ||
    visualState === 'CRITICAL';
  const beaconY = maxY + 0.14;

  return (
    <group>
      <primitive object={cloned} />

      <group position={[0, beaconY, 0]}>
        <mesh>
          <sphereGeometry args={[0.065, 16, 16]} />
          <meshBasicMaterial
            ref={beaconMatRef}
            color={haloColor}
            toneMapped={false}
            transparent
            opacity={0.9}
          />
        </mesh>
        {hasHalo && (
          <mesh>
            <sphereGeometry args={[0.135, 16, 16]} />
            <meshBasicMaterial
              ref={haloMatRef}
              color={haloColor}
              toneMapped={false}
              transparent
              depthWrite={false}
              opacity={0.22}
            />
          </mesh>
        )}
      </group>

      {hasHalo && (
        <pointLight
          position={[0, beaconY, 0]}
          color={haloColor}
          intensity={visualState === 'CRITICAL' ? 1.5 : visualState === 'WARNING' ? 0.95 : 0.6}
          distance={2.8}
          decay={2}
        />
      )}

      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.015, 0]}>
        <ringGeometry args={[0.5, 0.61, 40]} />
        <meshBasicMaterial
          ref={footprintMatRef}
          color={haloColor}
          toneMapped={false}
          transparent
          opacity={0.42}
          side={THREE.DoubleSide}
        />
      </mesh>

      {visualState === 'CRITICAL' && (
        <mesh ref={criticalRingRef} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
          <ringGeometry args={[0.63, 0.72, 40]} />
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
    </group>
  );
}

interface FullFacilityContentProps {
  assets: AssetDTO[];
  selectedAssetId: string | null;
  atRiskAssetIds: Set<string>;
  simulationRunning: boolean;
  reducedMotion: boolean;
  onSelectAsset: (assetId: string) => void;
  onBoundsReady: (bounds: CameraFitBounds) => void;
}

const FACILITY_BOUNDS: CameraFitBounds = {
  center: new THREE.Vector3(0, 2.7, -1.5),
  size: new THREE.Vector3(16.0, 9.6, 16.0),
  fillHeightRatio: 0.62,
  fillWidthRatio: 0.62,
  minDistance: 12,
  maxDistance: 52,
};

function FullFacilityContent({
  assets,
  selectedAssetId,
  atRiskAssetIds,
  simulationRunning,
  reducedMotion,
  onSelectAsset,
  onBoundsReady,
}: FullFacilityContentProps) {
  const assetById = useMemo(() => new Map(assets.map((a) => [a.id, a])), [assets]);
  const selectedAsset = selectedAssetId ? assetById.get(selectedAssetId) ?? null : null;

  useEffect(() => {
    onBoundsReady(FACILITY_BOUNDS);
  }, [onBoundsReady]);

  const { liveEdgeKeys, highlightedEdges, dynamicFallbackLines } = useMemo(
    () => computeFacilityEdgeHighlights(assets, selectedAsset, atRiskAssetIds, true),
    [assets, selectedAsset, atRiskAssetIds],
  );

  return (
    <group>
      <FacilityStructure
        liveEdgeKeys={liveEdgeKeys}
        highlightedEdges={highlightedEdges}
        reducedMotion={reducedMotion}
      />

      {assets.map((asset, index) => (
        <EquipmentInstance
          key={asset.id}
          asset={asset}
          isSelected={asset.id === selectedAssetId}
          isAtRisk={atRiskAssetIds.has(asset.id)}
          dimmed={false}
          hiddenByIsolation={false}
          simulationRunning={simulationRunning}
          reducedMotion={reducedMotion}
          phaseOffset={index * 0.35}
          onSelect={(id) => onSelectAsset(id)}
        />
      ))}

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
    </group>
  );
}

function ChamberLoadingFallback() {
  return (
    <mesh position={[0, 0.9, 0]}>
      <boxGeometry args={[0.85, 1.8, 0.85]} />
      <meshBasicMaterial color="#68735B" wireframe transparent opacity={0.45} />
    </mesh>
  );
}

function ChamberCameraRig({
  bounds,
  reducedMotion,
  zoomSignal,
  resetSignal,
}: {
  bounds: CameraFitBounds;
  reducedMotion: boolean;
  zoomSignal: { seq: number; factor: number };
  resetSignal: number;
}) {
  const controlsRef = useRef<OrbitControlsImpl | null>(null);
  const { camera, size } = useThree();
  const targetGoal = useRef(new THREE.Vector3(0, 1.0, 0));
  const posGoal = useRef(new THREE.Vector3(4.5, 2.8, 4.5));
  const animatingRef = useRef(false);
  const lastZoomSeqRef = useRef(zoomSignal.seq);

  useEffect(() => {
    const persp = camera as THREE.PerspectiveCamera;
    const vFovRad = THREE.MathUtils.degToRad(persp.fov || 38);
    const aspect = Math.max(0.55, size.width / Math.max(1, size.height));
    const hFovRad = 2 * Math.atan(Math.tan(vFovRad / 2) * aspect);

    const distForHeight =
      bounds.size.y / Math.max(0.2, bounds.fillHeightRatio) / (2 * Math.tan(vFovRad / 2));
    const horizSpan = Math.max(bounds.size.x, bounds.size.z) * 1.25;
    const distForWidth =
      horizSpan / Math.max(0.2, bounds.fillWidthRatio) / (2 * Math.tan(hFovRad / 2));

    const dist = Math.min(
      bounds.maxDistance,
      Math.max(bounds.minDistance, distForHeight, distForWidth),
    );

    targetGoal.current.copy(bounds.center);
    // Isometric-style elevated 3/4 view
    posGoal.current.set(
      bounds.center.x + dist * 0.65,
      bounds.center.y + dist * 0.36,
      bounds.center.z + dist * 0.65,
    );

    if (reducedMotion && controlsRef.current) {
      camera.position.copy(posGoal.current);
      controlsRef.current.target.copy(targetGoal.current);
      controlsRef.current.update();
      animatingRef.current = false;
    } else {
      animatingRef.current = true;
    }
  }, [bounds, camera, size.width, size.height, reducedMotion, resetSignal]);

  useEffect(() => {
    if (zoomSignal.seq === lastZoomSeqRef.current) return;
    lastZoomSeqRef.current = zoomSignal.seq;
    const controls = controlsRef.current;
    if (!controls) return;

    const offset = camera.position.clone().sub(controls.target);
    const currentDist = offset.length();
    const nextDist = THREE.MathUtils.clamp(
      currentDist * zoomSignal.factor,
      bounds.minDistance,
      bounds.maxDistance,
    );
    offset.setLength(nextDist);
    posGoal.current.copy(controls.target).add(offset);
    targetGoal.current.copy(controls.target);

    if (reducedMotion) {
      camera.position.copy(posGoal.current);
      controls.update();
      animatingRef.current = false;
    } else {
      animatingRef.current = true;
    }
  }, [zoomSignal, camera, bounds.minDistance, bounds.maxDistance, reducedMotion]);

  useFrame(() => {
    if (!animatingRef.current || !controlsRef.current) return;
    camera.position.lerp(posGoal.current, 0.14);
    controlsRef.current.target.lerp(targetGoal.current, 0.14);
    controlsRef.current.update();
    if (
      camera.position.distanceTo(posGoal.current) < 0.03 &&
      controlsRef.current.target.distanceTo(targetGoal.current) < 0.03
    ) {
      animatingRef.current = false;
    }
  });

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enableDamping
      dampingFactor={0.08}
      minDistance={bounds.minDistance}
      maxDistance={bounds.maxDistance}
      maxPolarAngle={Math.PI / 2 - 0.05}
      minPolarAngle={0.18}
      onStart={() => {
        animatingRef.current = false;
      }}
    />
  );
}

export interface EquipmentInspectionSceneProps {
  viewMode: SimulationViewMode;
  assets: AssetDTO[];
  selectedAsset: AssetDTO | null;
  atRiskAssetIds: Set<string>;
  simulationRunning: boolean;
  reducedMotion: boolean;
  zoomSignal: { seq: number; factor: number };
  resetSignal: number;
  onSelectAsset?: (assetId: string) => void;
}

const DEFAULT_BOUNDS: CameraFitBounds = {
  center: new THREE.Vector3(0, 1.0, 0),
  size: new THREE.Vector3(1.5, 2.3, 1.5),
  fillHeightRatio: 0.64,
  fillWidthRatio: 0.68,
  minDistance: 2.2,
  maxDistance: 12,
};

export function EquipmentInspectionScene({
  viewMode,
  assets,
  selectedAsset,
  atRiskAssetIds,
  simulationRunning,
  reducedMotion,
  zoomSignal,
  resetSignal,
  onSelectAsset,
}: EquipmentInspectionSceneProps) {
  const [bounds, setBounds] = useState<CameraFitBounds>(DEFAULT_BOUNDS);

  const handleBoundsReady = useCallback((next: CameraFitBounds) => {
    setBounds(next);
  }, []);

  const stageBg = viewMode === 'facility' ? '#e7dfd1' : '#262626';

  return (
    <Canvas
      shadows={{ type: THREE.PCFShadowMap }}
      dpr={[1, 1.5]}
      camera={{ position: [4.5, 2.8, 4.5], fov: 38, near: 0.1, far: 120 }}
      style={{ width: '100%', height: '100%', background: stageBg }}
    >
      <color attach="background" args={[stageBg]} />
      <ambientLight intensity={0.9} />
      <directionalLight
        position={[8, 14, 10]}
        intensity={1.25}
        castShadow
        shadow-bias={-0.0004}
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
      />
      <directionalLight position={[-6, 6, -6]} intensity={0.5} color="#E7DFD1" />

      <Grid
        position={[0, -0.01, 0]}
        args={viewMode === 'facility' ? [32, 32] : [12, 12]}
        cellSize={viewMode === 'facility' ? 1 : 0.5}
        cellThickness={0.5}
        cellColor={viewMode === 'facility' ? '#cec5b7' : '#3b403c'}
        sectionSize={viewMode === 'facility' ? 4 : 2}
        sectionThickness={0.85}
        sectionColor={viewMode === 'facility' ? '#a8a097' : '#68735B'}
        fadeDistance={viewMode === 'facility' ? 28 : 11}
        infiniteGrid
      />

      {/* Suspense lives INSIDE the single persistent Canvas */}
      <Suspense fallback={<ChamberLoadingFallback />}>
        {viewMode === 'facility' ? (
          <FullFacilityContent
            assets={assets}
            selectedAssetId={selectedAsset?.id ?? null}
            atRiskAssetIds={atRiskAssetIds}
            simulationRunning={simulationRunning}
            reducedMotion={reducedMotion}
            onSelectAsset={(id) => onSelectAsset?.(id)}
            onBoundsReady={handleBoundsReady}
          />
        ) : selectedAsset ? (
          <InspectionModel
            asset={selectedAsset}
            isAtRisk={atRiskAssetIds.has(selectedAsset.id)}
            simulationRunning={simulationRunning}
            reducedMotion={reducedMotion}
            onBoundsReady={handleBoundsReady}
          />
        ) : (
          <ChamberLoadingFallback />
        )}
      </Suspense>

      <ContactShadows
        position={[0, 0.002, 0]}
        opacity={viewMode === 'facility' ? 0.24 : 0.45}
        scale={viewMode === 'facility' ? 22 : 6}
        blur={2.0}
        far={5}
      />
      <ChamberCameraRig
        bounds={bounds}
        reducedMotion={reducedMotion}
        zoomSignal={zoomSignal}
        resetSignal={resetSignal}
      />
    </Canvas>
  );
}

useGLTF.preload(FACILITY_MODELS.facility);
useGLTF.preload(FACILITY_MODELS.equipment.server);
useGLTF.preload(FACILITY_MODELS.equipment.cooling);
useGLTF.preload(FACILITY_MODELS.equipment.ups);
useGLTF.preload(FACILITY_MODELS.equipment.network);
