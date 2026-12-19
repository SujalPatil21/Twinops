export interface GraphNode {
  id: string;
  dependencyIds: string[];
}

/**
 * Checks whether assigning `candidateDependencyIds` to `targetAssetId`
 * would introduce a self-dependency or a directed cycle.
 */
export function hasDependencyCycle(
  targetAssetId: string,
  candidateDependencyIds: string[],
  nodes: GraphNode[],
): boolean {
  if (candidateDependencyIds.includes(targetAssetId)) {
    return true;
  }

  // Build adjacency map: assetId -> upstream dependencyIds
  const adj = new Map<string, string[]>();
  for (const node of nodes) {
    adj.set(node.id, node.dependencyIds);
  }
  adj.set(targetAssetId, candidateDependencyIds);

  // If targetAssetId is reachable from any of its candidate dependencies, a cycle exists.
  const visited = new Set<string>();
  const stack = [...candidateDependencyIds];

  while (stack.length > 0) {
    const current = stack.pop()!;
    if (current === targetAssetId) {
      return true;
    }
    if (visited.has(current)) {
      continue;
    }
    visited.add(current);
    const nextDeps = adj.get(current) ?? [];
    for (const depId of nextDeps) {
      if (!visited.has(depId)) {
        stack.push(depId);
      }
    }
  }

  return false;
}

/**
 * Computes downstream assets potentially impacted by `originAssetId` failing.
 * Uses cycle-safe BFS over reverse adjacency (provider -> dependents).
 */
export function computeDownstreamImpact(
  originAssetId: string,
  nodes: GraphNode[],
): Array<{ assetId: string; depth: number }> {
  const dependentsMap = new Map<string, string[]>();
  for (const node of nodes) {
    for (const providerId of node.dependencyIds) {
      const list = dependentsMap.get(providerId) ?? [];
      list.push(node.id);
      dependentsMap.set(providerId, list);
    }
  }

  const visited = new Set<string>([originAssetId]);
  const queue: Array<{ assetId: string; depth: number }> = [];
  const impacted: Array<{ assetId: string; depth: number }> = [];

  for (const directId of dependentsMap.get(originAssetId) ?? []) {
    if (!visited.has(directId)) {
      visited.add(directId);
      queue.push({ assetId: directId, depth: 1 });
    }
  }

  while (queue.length > 0) {
    const current = queue.shift()!;
    impacted.push(current);
    for (const nextId of dependentsMap.get(current.assetId) ?? []) {
      if (!visited.has(nextId)) {
        visited.add(nextId);
        queue.push({ assetId: nextId, depth: current.depth + 1 });
      }
    }
  }

  return impacted;
}
