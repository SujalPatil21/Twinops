import * as THREE from 'three';
import type { AssetDTO } from '@twinops/shared';

export interface FacilityEdgeHighlights {
  liveEdgeKeys: Set<string>;
  highlightedEdges: Map<string, 'CRITICAL' | 'AT_RISK' | 'GUIDE'>;
  dynamicFallbackLines: Array<{ id: string; points: [number, number, number][]; color: string }>;
}

export function computeFacilityEdgeHighlights(
  assets: AssetDTO[],
  selectedAsset: AssetDTO | null,
  atRiskAssetIds: Set<string>,
  showDependencies: boolean,
): FacilityEdgeHighlights {
  const assetById = new Map(assets.map((a) => [a.id, a]));
  const liveKeys = new Set<string>();
  const highlights = new Map<string, 'CRITICAL' | 'AT_RISK' | 'GUIDE'>();
  const fallbackLines: Array<{ id: string; points: [number, number, number][]; color: string }> =
    [];

  for (const dependent of assets) {
    for (const providerId of dependent.dependencyIds) {
      const provider = assetById.get(providerId);
      if (!provider) continue;
      liveKeys.add(`${provider.code}->${dependent.code}`);
    }
  }

  if (showDependencies) {
    if (selectedAsset) {
      for (const dependent of assets) {
        if (!atRiskAssetIds.has(dependent.id) && dependent.id !== selectedAsset.id) continue;
        for (const providerId of dependent.dependencyIds) {
          const provider = assetById.get(providerId);
          if (!provider) continue;
          if (provider.id === selectedAsset.id || atRiskAssetIds.has(provider.id)) {
            const key = `${provider.code}->${dependent.code}`;
            const edgeState =
              selectedAsset.status === 'CRITICAL'
                ? provider.id === selectedAsset.id
                  ? 'CRITICAL'
                  : 'AT_RISK'
                : selectedAsset.status === 'WARNING'
                  ? 'AT_RISK'
                  : 'GUIDE';
            highlights.set(key, edgeState);
          }
        }
      }
    }

    for (const criticalOrigin of assets) {
      if (criticalOrigin.status !== 'CRITICAL') continue;
      const visited = new Set<string>([criticalOrigin.id]);
      const queue: string[] = [criticalOrigin.id];
      while (queue.length > 0) {
        const currentId = queue.shift()!;
        const currentAsset = assetById.get(currentId);
        if (!currentAsset) continue;
        for (const dependent of assets) {
          if (!dependent.dependencyIds.includes(currentId)) continue;
          const key = `${currentAsset.code}->${dependent.code}`;
          if (currentId === criticalOrigin.id) {
            highlights.set(key, 'CRITICAL');
          } else if (!highlights.has(key)) {
            highlights.set(key, 'AT_RISK');
          }
          if (!visited.has(dependent.id)) {
            visited.add(dependent.id);
            queue.push(dependent.id);
          }
        }
      }
    }

    if (selectedAsset) {
      for (const targetId of atRiskAssetIds) {
        const target = assetById.get(targetId);
        if (!target) continue;
        if (target.dependencyIds.includes(selectedAsset.id)) {
          fallbackLines.push({
            id: `dyn-${selectedAsset.id}-${target.id}`,
            color: selectedAsset.status === 'CRITICAL' ? '#FF1515' : '#FFB000',
            points: [
              [selectedAsset.position.x, selectedAsset.position.y + 0.4, selectedAsset.position.z],
              [target.position.x, target.position.y + 0.4, target.position.z],
            ],
          });
        }
      }
    }
  }

  return {
    liveEdgeKeys: liveKeys,
    highlightedEdges: highlights,
    dynamicFallbackLines: fallbackLines,
  };
}

export interface BakedRouteRecord {
  mesh: THREE.Mesh;
  sourceCode: string;
  targetCode: string;
  material: THREE.MeshStandardMaterial;
  originalColor: THREE.Color;
  originalEmissive: THREE.Color;
  originalEmissiveIntensity: number;
}

export function extractBakedRoutes(root: THREE.Object3D): BakedRouteRecord[] {
  const routes: BakedRouteRecord[] = [];

  root.traverse((child) => {
    if (!(child as THREE.Mesh).isMesh) return;
    if (!child.name.startsWith('DependencyRoute__')) return;

    const mesh = child as THREE.Mesh;
    const parts = child.name.split('__');
    const extras = child.userData as { sourceCode?: string; targetCode?: string };
    const sourceCode = extras?.sourceCode ?? parts[1] ?? '';
    const targetCode = extras?.targetCode ?? parts[2] ?? '';
    if (!sourceCode || !targetCode) return;

    const baseMat = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
    if (!(baseMat instanceof THREE.MeshStandardMaterial)) return;

    const clonedMat = baseMat.clone();
    mesh.material = clonedMat;

    routes.push({
      mesh,
      sourceCode,
      targetCode,
      material: clonedMat,
      originalColor: clonedMat.color.clone(),
      originalEmissive: clonedMat.emissive.clone(),
      originalEmissiveIntensity: clonedMat.emissiveIntensity,
    });
  });

  return routes;
}

export function applyRouteHighlighting(
  routes: BakedRouteRecord[],
  liveEdgeKeys: Set<string>,
  highlightedEdges: Map<string, 'CRITICAL' | 'AT_RISK' | 'GUIDE'>,
  elapsedTime: number,
  reducedMotion: boolean,
): void {
  const redColor = new THREE.Color('#FF1515');
  const amberColor = new THREE.Color('#FFB000');
  const guideColor = new THREE.Color('#DCE1D3');

  for (const route of routes) {
    const key = `${route.sourceCode}->${route.targetCode}`;
    const isLive = liveEdgeKeys.has(key);
    route.mesh.visible = isLive;
    if (!isLive) continue;

    const state = highlightedEdges.get(key);
    if (state === 'CRITICAL') {
      route.material.toneMapped = false;
      route.material.color.copy(redColor);
      route.material.emissive.copy(redColor);
      const pulse = reducedMotion ? 1.0 : 0.85 + Math.sin(elapsedTime * 3.0) * 0.2;
      route.material.emissiveIntensity = pulse;
    } else if (state === 'AT_RISK') {
      route.material.toneMapped = false;
      route.material.color.copy(amberColor);
      route.material.emissive.copy(amberColor);
      const pulse = reducedMotion ? 0.8 : 0.65 + Math.sin(elapsedTime * 2.2) * 0.18;
      route.material.emissiveIntensity = pulse;
    } else if (state === 'GUIDE') {
      route.material.toneMapped = false;
      route.material.color.copy(guideColor);
      route.material.emissive.copy(guideColor);
      route.material.emissiveIntensity = 0.55;
    } else {
      route.material.toneMapped = true;
      route.material.color.copy(route.originalColor);
      route.material.emissive.copy(route.originalEmissive);
      route.material.emissiveIntensity = route.originalEmissiveIntensity;
    }
  }
}
