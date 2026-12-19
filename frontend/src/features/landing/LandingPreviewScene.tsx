import { Suspense, useEffect, useMemo, useRef, type MutableRefObject } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { ContactShadows, OrbitControls, useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import { FACILITY_MODELS, getFloorLevelFromY, type AssetType, type FloorLevel } from '@twinops/shared';
import {
  V5_STATUS_COLORS,
  type BreathingVisualState,
} from '../../hooks/useStatusBreathing.js';
import {
  applyRouteHighlighting,
  extractBakedRoutes,
  type BakedRouteRecord,
} from '../digital-twin/dependencyRoutes.js';

export type LandingSceneId = 'hero' | 'trench' | 'level1' | 'level2' | 'level3' | 'failure';
export type Net01DemoPhase =
  | 'healthy'
  | 'net01_critical'
  | 'lower_and_net03_risk'
  | 'upper_racks_risk'
  | 'recovered';

interface LandingPreviewProps {
  sceneId: LandingSceneId;
  scrollProgressRef: MutableRefObject<number>;
  selectedCategory: AssetType | 'ALL';
  explodedView: boolean;
  net01Phase: Net01DemoPhase;
  reducedMotion: boolean;
}

interface PreviewEquipmentRecord {
  obj: THREE.Object3D;
  code: string;
  category: AssetType;
  floor: FloorLevel;
  baseY: number;
  indicators: THREE.MeshStandardMaterial[];
}

const PREVIEW_GLB_URL = `${FACILITY_MODELS.assembledPreview}?v=51`;

const SCENE_TO_FLOOR: Partial<Record<LandingSceneId, FloorLevel | 0>> = {
  trench: 0,
  level1: 1,
  level2: 2,
  level3: 3,
};

function PreviewFacilityContent({
  sceneId,
  scrollProgressRef,
  selectedCategory,
  explodedView,
  net01Phase,
  reducedMotion,
}: LandingPreviewProps) {
  const { scene } = useGLTF(PREVIEW_GLB_URL);
  const groupRef = useRef<THREE.Group | null>(null);
  const fanNodesRef = useRef<THREE.Object3D[]>([]);
  const equipmentRef = useRef<PreviewEquipmentRecord[]>([]);
  const routesRef = useRef<BakedRouteRecord[]>([]);
  const entryTimeRef = useRef(0);

  const cloned = useMemo(() => {
    const copy = scene.clone(true);
    const fans: THREE.Object3D[] = [];
    const equip: PreviewEquipmentRecord[] = [];
    const seenCodes = new Set<string>();

    copy.traverse((child) => {
      if (child.name.includes('Fan_01') || child.name.includes('Fan_02')) {
        fans.push(child);
      }

      const extras = child.userData as { assetCode?: string; category?: AssetType };
      if (extras?.assetCode && extras?.category && !seenCodes.has(extras.assetCode)) {
        seenCodes.add(extras.assetCode);
        const indicators: THREE.MeshStandardMaterial[] = [];

        child.traverse((sub) => {
          if ((sub as THREE.Mesh).isMesh) {
            const mesh = sub as THREE.Mesh;
            mesh.castShadow = true;
            mesh.receiveShadow = true;
            if (Array.isArray(mesh.material)) {
              mesh.material = mesh.material.map((m) => m.clone());
            } else if (mesh.material) {
              mesh.material = mesh.material.clone();
            }
            if (sub.name.includes('StatusIndicator')) {
              const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
              for (const m of mats) {
                if (m instanceof THREE.MeshStandardMaterial) {
                  m.toneMapped = false;
                  indicators.push(m);
                }
              }
            }
          }
        });

        equip.push({
          obj: child,
          code: extras.assetCode,
          category: extras.category,
          floor: getFloorLevelFromY(child.position.y),
          baseY: child.position.y,
          indicators,
        });
      }
    });

    routesRef.current = extractBakedRoutes(copy);
    fanNodesRef.current = fans;
    equipmentRef.current = equip;
    return copy;
  }, [scene]);

  const { liveEdgeKeys, highlightedEdges } = useMemo(() => {
    const allLive = new Set<string>(
      routesRef.current.map((r) => `${r.sourceCode}->${r.targetCode}`),
    );
    const highlights = new Map<string, 'CRITICAL' | 'AT_RISK' | 'GUIDE'>();

    const targetFloor = SCENE_TO_FLOOR[sceneId];
    if (targetFloor === 0) {
      for (const r of routesRef.current) {
        if (r.sourceCode.startsWith('UPS') || r.sourceCode.startsWith('NET')) {
          highlights.set(`${r.sourceCode}->${r.targetCode}`, 'GUIDE');
        }
      }
    } else if (targetFloor !== undefined) {
      for (const r of routesRef.current) {
        const targetItem = equipmentRef.current.find((e) => e.code === r.targetCode);
        if (targetItem?.floor === targetFloor) {
          highlights.set(`${r.sourceCode}->${r.targetCode}`, 'GUIDE');
        }
      }
    } else if (sceneId === 'failure') {
      if (net01Phase === 'lower_and_net03_risk' || net01Phase === 'upper_racks_risk') {
        for (const target of ['RACK-01', 'RACK-02', 'RACK-03', 'RACK-04', 'NET-03']) {
          highlights.set(`NET-01->${target}`, 'CRITICAL');
        }
      }
      if (net01Phase === 'upper_racks_risk') {
        highlights.set('NET-03->RACK-09', 'AT_RISK');
        highlights.set('NET-03->RACK-10', 'AT_RISK');
      }
    }

    return { liveEdgeKeys: allLive, highlightedEdges: highlights };
  }, [sceneId, net01Phase]);

  useFrame((_state, delta) => {
    entryTimeRef.current += delta;
    const t = entryTimeRef.current;
    const p = scrollProgressRef.current;

    if (groupRef.current && !reducedMotion) {
      const targetRotY = p * 0.22;
      groupRef.current.rotation.y = THREE.MathUtils.lerp(
        groupRef.current.rotation.y,
        targetRotY,
        0.1,
      );
    }

    if (!reducedMotion) {
      for (const fan of fanNodesRef.current) {
        fan.rotation.z += delta * 4.5;
      }
    }

    equipmentRef.current.forEach((item, idx) => {
      let visualState: BreathingVisualState = 'NORMAL';

      if (sceneId === 'failure') {
        const isNet01 = item.code === 'NET-01';
        const isLowerRack = ['RACK-01', 'RACK-02', 'RACK-03', 'RACK-04'].includes(item.code);
        const isNet03 = item.code === 'NET-03';
        const isUpperRack = ['RACK-09', 'RACK-10'].includes(item.code);

        if (isNet01 && net01Phase !== 'healthy' && net01Phase !== 'recovered') {
          visualState = 'CRITICAL';
        } else if (
          (isLowerRack || isNet03) &&
          (net01Phase === 'lower_and_net03_risk' || net01Phase === 'upper_racks_risk')
        ) {
          visualState = 'AT_RISK';
        } else if (isUpperRack && net01Phase === 'upper_racks_risk') {
          visualState = 'AT_RISK';
        }
      }

      const hex = V5_STATUS_COLORS[visualState];
      const period = visualState === 'CRITICAL' ? 2.6 : visualState === 'AT_RISK' ? 3.2 : 4.0;
      const minI = visualState === 'CRITICAL' ? 0.65 : visualState === 'AT_RISK' ? 0.45 : 0.35;
      const maxI = visualState === 'CRITICAL' ? 1.25 : visualState === 'AT_RISK' ? 1.05 : 0.9;
      const wave = reducedMotion
        ? 0.6
        : 0.5 - 0.5 * Math.cos(((t + idx * 0.22) * Math.PI * 2) / period);
      const targetIntensity = minI + (maxI - minI) * wave;

      for (const mat of item.indicators) {
        mat.toneMapped = false;
        mat.color.set(hex);
        mat.emissive.set(hex);
        mat.emissiveIntensity = THREE.MathUtils.lerp(mat.emissiveIntensity, targetIntensity, 0.22);
      }

      let targetY = item.baseY;
      if (!reducedMotion && sceneId === 'hero' && entryTimeRef.current < 1.35) {
        const progress = Math.max(0, Math.min(1, (entryTimeRef.current - idx * 0.03) / 0.45));
        const eased = 1 - Math.pow(1 - progress, 3);
        targetY = item.baseY + (1 - eased) * 0.85;
      } else if (
        sceneId === 'hero' &&
        selectedCategory !== 'ALL' &&
        item.category === selectedCategory
      ) {
        targetY = item.baseY + 0.32;
      } else if (
        !reducedMotion &&
        explodedView &&
        (sceneId === 'level1' || sceneId === 'level2' || sceneId === 'level3')
      ) {
        targetY = item.baseY + (item.floor - 1) * 0.35;
      }
      item.obj.position.y = THREE.MathUtils.lerp(item.obj.position.y, targetY, 0.14);
    });

    applyRouteHighlighting(routesRef.current, liveEdgeKeys, highlightedEdges, t, reducedMotion);
  });

  useEffect(() => {
    const targetFloor = SCENE_TO_FLOOR[sceneId];

    for (const item of equipmentRef.current) {
      let dimmed = false;
      if (sceneId === 'hero' && selectedCategory !== 'ALL') {
        dimmed = item.category !== selectedCategory;
      } else if (targetFloor !== undefined) {
        dimmed = targetFloor === 0 ? item.floor > 1 : item.floor !== targetFloor;
      }

      item.obj.traverse((child) => {
        if ((child as THREE.Mesh).isMesh && !child.name.includes('StatusIndicator')) {
          const mesh = child as THREE.Mesh;
          const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
          for (const mat of mats) {
            if (!mat) continue;
            mat.transparent = dimmed;
            mat.opacity = dimmed ? 0.24 : 1;
          }
        }
      });
    }
  }, [sceneId, selectedCategory]);

  return (
    <group ref={groupRef}>
      <primitive object={cloned} />
    </group>
  );
}

function ScrollLinkedCameraRig({
  sceneId,
  scrollProgressRef,
  reducedMotion,
}: {
  sceneId: LandingSceneId;
  scrollProgressRef: MutableRefObject<number>;
  reducedMotion: boolean;
}) {
  const { camera, size } = useThree();
  const controlsRef = useRef<{ target: THREE.Vector3; update: () => void } | null>(null);
  const posGoal = useRef(new THREE.Vector3(14.5, 11.0, 14.5));
  const targetGoal = useRef(new THREE.Vector3(0, 2.2, -1.5));

  useFrame(() => {
    const isDesktop = size.width >= 1024;
    // Frame entire 3-level facility (~15.5m span, ~11.8m vertical) with generous top/bottom padding
    const baseZoom = Math.max(
      22,
      Math.min(64, Math.min((size.width * 0.56) / 16.5, (size.height * 0.74) / 12.6)),
    );

    const p = Math.max(0, Math.min(1, scrollProgressRef.current));
    const xShiftMax = isDesktop ? -3.4 : 0;
    const rightBlend = sceneId === 'hero' ? 0 : Math.max(0, Math.min(1, (p - 0.04) / 0.14));
    const xShift = xShiftMax * rightBlend;

    const presets: Record<
      LandingSceneId,
      { pos: [number, number, number]; target: [number, number, number]; zoomMul: number }
    > = {
      hero: { pos: [14.5, 11.0, 14.5], target: [0, 2.3, -1.5], zoomMul: 1.0 },
      trench: { pos: [12.5 + xShift, 5.2, 13.5], target: [xShift, 1.4, -1.5], zoomMul: 0.98 },
      level1: { pos: [13.2 + xShift, 7.2, 13.2], target: [xShift, 1.9, -1.6], zoomMul: 1.0 },
      level2: { pos: [12.8 + xShift, 9.4, 12.4], target: [xShift, 2.4, -2.0], zoomMul: 1.0 },
      level3: { pos: [12.4 + xShift, 11.4, 11.8], target: [xShift, 2.8, -2.4], zoomMul: 0.98 },
      failure: {
        pos: [14.0 + xShift, 10.6, 14.0],
        target: [xShift - 0.2, 2.5, -2.3],
        zoomMul: 0.96,
      },
    };

    const preset = presets[sceneId];
    posGoal.current.set(...preset.pos);
    targetGoal.current.set(...preset.target);
    const camZoom = baseZoom * preset.zoomMul;

    const alpha = reducedMotion ? 1 : 0.1;
    camera.position.lerp(posGoal.current, alpha);
    camera.zoom = THREE.MathUtils.lerp(camera.zoom, camZoom, alpha);
    camera.updateProjectionMatrix();

    if (controlsRef.current) {
      controlsRef.current.target.lerp(targetGoal.current, alpha);
      controlsRef.current.update();
    }
  });

  return (
    <OrbitControls
      ref={(inst) => {
        controlsRef.current = inst;
      }}
      enabled={sceneId === 'hero'}
      enableZoom={false}
      enablePan={false}
      autoRotate={!reducedMotion && sceneId === 'hero'}
      autoRotateSpeed={0.28}
      maxPolarAngle={Math.PI / 2 - 0.08}
      minPolarAngle={0.25}
    />
  );
}

export function LandingPreviewScene(props: LandingPreviewProps) {
  return (
    <Canvas
      orthographic
      shadows={{ type: THREE.PCFShadowMap }}
      dpr={[1, 1.5]}
      gl={{ alpha: true, antialias: true }}
      camera={{ position: [14.5, 11.0, 14.5], zoom: 48, near: -50, far: 120 }}
      style={{ background: 'transparent' }}
    >
      <ambientLight intensity={props.sceneId === 'failure' ? 1.05 : 0.9} />
      <directionalLight
        position={[11, 18, 13]}
        intensity={props.sceneId === 'failure' ? 1.25 : 1.15}
        castShadow
        shadow-bias={-0.0004}
      />
      <directionalLight position={[-10, 9, -8]} intensity={0.55} />
      <Suspense fallback={null}>
        <PreviewFacilityContent {...props} />
      </Suspense>
      <ContactShadows position={[0, -0.02, 0]} opacity={0.24} scale={22} blur={2.2} far={6} />
      <ScrollLinkedCameraRig
        sceneId={props.sceneId}
        scrollProgressRef={props.scrollProgressRef}
        reducedMotion={props.reducedMotion}
      />
    </Canvas>
  );
}

useGLTF.preload(PREVIEW_GLB_URL);
