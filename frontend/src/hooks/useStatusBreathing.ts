import { useEffect, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { AssetStatus, AssetType } from '@twinops/shared';

export type BreathingVisualState = AssetStatus | 'AT_RISK';

export const CATEGORY_ACCENT_COLORS: Record<AssetType, string> = {
  SERVER: '#3D454B',
  COOLING: '#5A9B91',
  UPS: '#C49A50',
  NETWORK: '#A3694F',
};

export function applyCategoryMaterialAccents(root: THREE.Object3D, assetType: AssetType): void {
  const accent = new THREE.Color(CATEGORY_ACCENT_COLORS[assetType]);
  root.traverse((child) => {
    if ((child as THREE.Mesh).isMesh && !child.name.includes('StatusIndicator')) {
      const mesh = child as THREE.Mesh;
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      const lowerName = child.name.toLowerCase();
      const isAccentMesh =
        lowerName.includes('pipe') ||
        lowerName.includes('conduit') ||
        lowerName.includes('cable') ||
        lowerName.includes('trim') ||
        lowerName.includes('accent') ||
        lowerName.includes('door') ||
        lowerName.includes('vent');
      const blend = isAccentMesh ? 0.55 : 0.28;

      for (const m of mats) {
        if (m instanceof THREE.MeshStandardMaterial) {
          m.color.lerp(accent, blend);
        }
      }
    }
  });
}

export const V5_STATUS_COLORS: Record<BreathingVisualState, string> = {
  NORMAL: '#00F04C',
  WARNING: '#FFB000',
  AT_RISK: '#FFB000',
  CRITICAL: '#FF1515',
  OFFLINE: '#848A8A',
  PAUSED: '#848A8A',
  NO_DATA: '#848A8A',
};

export const BREATHING_CONFIG: Record<
  BreathingVisualState,
  { periodSec: number; minIntensity: number; maxIntensity: number; glow: boolean }
> = {
  NORMAL: { periodSec: 4.0, minIntensity: 0.85, maxIntensity: 1.75, glow: true },
  WARNING: { periodSec: 3.2, minIntensity: 1.0, maxIntensity: 2.05, glow: true },
  AT_RISK: { periodSec: 3.2, minIntensity: 0.9, maxIntensity: 1.85, glow: true },
  CRITICAL: { periodSec: 2.6, minIntensity: 1.25, maxIntensity: 2.55, glow: true },
  OFFLINE: { periodSec: 0, minIntensity: 0, maxIntensity: 0, glow: false },
  PAUSED: { periodSec: 0, minIntensity: 0, maxIntensity: 0, glow: false },
  NO_DATA: { periodSec: 0, minIntensity: 0, maxIntensity: 0, glow: false },
};

export function collectStatusIndicatorMaterials(root: THREE.Object3D): THREE.MeshStandardMaterial[] {
  const materials: THREE.MeshStandardMaterial[] = [];
  root.traverse((child) => {
    if ((child as THREE.Mesh).isMesh && child.name.includes('StatusIndicator')) {
      const mesh = child as THREE.Mesh;
      if (Array.isArray(mesh.material)) {
        for (const m of mesh.material) {
          if (m instanceof THREE.MeshStandardMaterial) {
            materials.push(m);
          }
        }
      } else if (mesh.material instanceof THREE.MeshStandardMaterial) {
        materials.push(mesh.material);
      }
    }
  });
  return materials;
}

export interface BodyMaterialRecord {
  material: THREE.MeshStandardMaterial;
  originalEmissive: THREE.Color;
  originalEmissiveIntensity: number;
}

export function collectBodyMaterials(root: THREE.Object3D): BodyMaterialRecord[] {
  const records: BodyMaterialRecord[] = [];
  root.traverse((child) => {
    if ((child as THREE.Mesh).isMesh && !child.name.includes('StatusIndicator')) {
      const mesh = child as THREE.Mesh;
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const m of mats) {
        if (m instanceof THREE.MeshStandardMaterial) {
          records.push({
            material: m,
            originalEmissive: m.emissive.clone(),
            originalEmissiveIntensity: m.emissiveIntensity,
          });
        }
      }
    }
  });
  return records;
}

export function useStatusBreathing(
  indicatorMaterials: THREE.MeshStandardMaterial[],
  visualState: BreathingVisualState,
  reducedMotion: boolean,
  phaseOffset = 0,
  paused = false,
): void {
  const colorRef = useRef(new THREE.Color(V5_STATUS_COLORS[visualState]));
  const elapsedRef = useRef(0);

  useEffect(() => {
    const hex = V5_STATUS_COLORS[visualState] ?? V5_STATUS_COLORS.NO_DATA;
    colorRef.current.set(hex);

    const cfg = BREATHING_CONFIG[visualState];
    for (const mat of indicatorMaterials) {
      mat.toneMapped = !cfg.glow;
      mat.color.copy(colorRef.current);
      if (cfg.glow) {
        mat.emissive.copy(colorRef.current);
        mat.emissiveIntensity =
          paused || reducedMotion
            ? (cfg.minIntensity + cfg.maxIntensity) * 0.52
            : cfg.minIntensity;
      } else {
        mat.emissive.set('#000000');
        mat.emissiveIntensity = 0;
      }
    }
  }, [indicatorMaterials, visualState, paused, reducedMotion]);

  useFrame((_state, delta) => {
    if (indicatorMaterials.length === 0) return;
    const cfg = BREATHING_CONFIG[visualState];
    if (!cfg.glow) return;

    if (paused || reducedMotion || cfg.periodSec <= 0) {
      const steady = (cfg.minIntensity + cfg.maxIntensity) * 0.52;
      for (const mat of indicatorMaterials) {
        mat.emissiveIntensity = THREE.MathUtils.lerp(mat.emissiveIntensity, steady, 0.18);
      }
      return;
    }

    elapsedRef.current += delta;
    const wave =
      0.5 - 0.5 * Math.cos(((elapsedRef.current + phaseOffset) * Math.PI * 2) / cfg.periodSec);
    const targetIntensity = cfg.minIntensity + (cfg.maxIntensity - cfg.minIntensity) * wave;

    for (const mat of indicatorMaterials) {
      mat.emissiveIntensity = THREE.MathUtils.lerp(mat.emissiveIntensity, targetIntensity, 0.22);
    }
  });
}
